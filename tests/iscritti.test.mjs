import test from "node:test";
import assert from "node:assert/strict";
import { Gestionale, AppError, StaleError, DEFAULT_SETTINGS } from "../src/core.js";
import { MemDb } from "../src/db.js";
import { voucherKey } from "../src/mirror.js";
import { checkInvariants } from "../scripts/invariants.mjs";

const controlla = (g) => checkInvariants(g.data);

async function setup() {
  const db = new MemDb(); const g = new Gestionale(db, () => 1_700_000_000_000);
  await g.init(); await g.createFirstAdmin("Riki", "1234"); await g.login(g.data.users[0].id, "1234");
  const c = await g.addCustomer({ nome: "Marco", telefono: "333" }); const r = await g.addRiquadro({ customerId: c, punti: 9000, fish: 3 });
  const vid = await g.issueVoucher(r); const v = g.data.vouchers.find((x) => x.id === vid);
  return { g, db, c, v, key: await voucherKey(v.codice) };
}
const dati = (key, uid = "u1") => ({ uid, nome: "Marco R.", email: "m@example.it", consensoOfferte: true, voucherKey: key });

test("linkMember: aggancia il cliente senza toccare i punti", async () => {
  const { g, c, key } = await setup(); const prima = g.balance(c);
  await g.linkMember(dati(key));
  const cust = g.data.customers.find((x) => x.id === c);
  assert.equal(cust.uid, "u1"); assert.equal(cust.email, "m@example.it"); assert.equal(cust.consensoOfferte, true);
  assert.equal(g.balance(c), prima); assert.ok(g.data.ledger.some((e) => e.type === "iscritto_collegato"));
});

test("linkMember: altro uid sullo stesso cliente → errore; stesso uid due volte → ok senza doppio log", async () => {
  const { g, key } = await setup();
  await g.linkMember(dati(key)); await g.linkMember(dati(key));
  assert.equal(g.data.ledger.filter((e) => e.type === "iscritto_collegato").length, 1);
  await assert.rejects(g.linkMember(dati(key, "u2")), (e) => e instanceof AppError && /già collegato/.test(e.message));
  await assert.rejects(g.linkMember(dati("0".repeat(64))), (e) => e instanceof AppError && /non trovato/i.test(e.message));
});

test("forgetMember: svuota i dati personali, lo storico resta anonimo, uid da cancellare online", async () => {
  const { g, c, key } = await setup(); await g.linkMember(dati(key)); await g.forgetMember(c);
  const cust = g.data.customers.find((x) => x.id === c);
  assert.ok(!cust.uid && !cust.email && !cust.consensoOfferte);
  assert.deepEqual(g.pendingForget(), ["u1"]);
  assert.ok(g.data.ledger.length > 0); assert.doesNotMatch(JSON.stringify(g.data.ledger), /m@example\.it/);
  await g.ackForget("u1"); assert.deepEqual(g.pendingForget(), []);
});

test("il backup non contiene mai credenziali cloud e le impostazioni hanno il testo di invito", async () => {
  const { g } = await setup();
  assert.match(DEFAULT_SETTINGS.testoInvito, /iscriviti/); assert.doesNotMatch(g.exportBackup(), /password|apiKey/i);
});

test("due aggancianti concorrenti (due finestre) non producono due uid diversi", async () => {
  const { g, db, key } = await setup();
  const g2 = new Gestionale(db, () => 1_700_000_000_000); await g2.init(); await g2.login(g2.data.users[0].id, "1234");
  const res = await Promise.allSettled([g.linkMember(dati(key, "uA")), g2.linkMember(dati(key, "uB"))]);
  assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
  await g.refresh(); const uids = g.data.customers.map((c) => c.uid).filter(Boolean); assert.equal(uids.length, 1);
  void StaleError;
});

// ---- buoni dei clienti occasionali (il buono stampato invita TUTTI a iscriversi) ----
async function occasionale(g, punti = 500) { const r = await g.addRiquadro({ punti, fish: 2 }), vid = await g.issueVoucher(r), v = g.data.vouchers.find((x) => x.id === vid); return { r, vid, cod: v.codice, key: await voucherKey(v.codice) }; }
const totale = (g) => g.data.vouchers.reduce((n, v) => n + v.punti, 0) + g.data.riquadri.reduce((n, r) => n + r.residuo, 0);

test("occasionale: alla prima iscrizione nasce la scheda con il buono dentro; punti, stato e codice non cambiano", async () => {
  const { g } = await setup(), o = await occasionale(g), prima = totale(g), n = g.data.customers.length, v0 = { ...g.data.vouchers.find((x) => x.id === o.vid) };
  const id = await g.linkMember(dati(o.key, "u9")); await g.linkMember(dati(o.key, "u9")); // la seconda volta non fa nulla
  const c = g.data.customers.find((x) => x.id === id), v = g.data.vouchers.find((x) => x.id === o.vid);
  assert.equal(g.data.customers.length, n + 1); assert.equal(c.nome, "Marco R."); assert.equal(c.uid, "u9"); assert.equal(c.consensoOfferte, true);
  assert.deepEqual(v, { ...v0, customerId: id }); assert.equal(g.data.riquadri.find((x) => x.id === o.r).customerId, id); assert.equal(totale(g), prima);
  assert.deepEqual(controlla(g), []); assert.equal(g.data.ledger.filter((e) => e.type === "buono_collegato").length, 1);
  await g.redeemVoucher(o.cod); await assert.rejects(g.redeemVoucher(o.cod), /GIÀ UTILIZZATO/); assert.deepEqual(controlla(g), []);
});

test("occasionale: chi è già iscritto aggiunge i buoni alla SUA scheda, senza doppioni", async () => {
  const { g, c, key } = await setup(); await g.linkMember(dati(key)); const n = g.data.customers.length;
  for (let i = 0; i < 3; i++) await g.linkMember(dati((await occasionale(g)).key));
  assert.equal(g.data.customers.length, n); assert.equal(g.customerVouchers(c).length, 4); assert.deepEqual(controlla(g), []);
});

test("occasionale: un buono già preso da un conto non passa a un altro", async () => {
  const { g } = await setup(), o = await occasionale(g); await g.linkMember(dati(o.key, "uA")); const n = g.data.customers.length;
  await assert.rejects(g.linkMember(dati(o.key, "uB")), (e) => e instanceof AppError && /già collegato/.test(e.message)); assert.equal(g.data.customers.length, n);
});

test("occasionale: due finestre insieme, due conti diversi → ne vince uno solo", async () => {
  const { g, db } = await setup(), o = await occasionale(g);
  const g2 = new Gestionale(db, () => 1_700_000_000_000); await g2.init(); await g2.login(g2.data.users[0].id, "1234");
  const res = await Promise.allSettled([g.linkMember(dati(o.key, "uA")), g2.linkMember(dati(o.key, "uB"))]);
  assert.equal(res.filter((r) => r.status === "fulfilled").length, 1); await g.refresh(); assert.equal(g.data.customers.filter((x) => x.uid).length, 1); assert.deepEqual(controlla(g), []);
});

test("occasionale: con un buono ANNULLATO non si portano via i punti tornati in giostra", async () => {
  const { g } = await setup(), o = await occasionale(g), occ = g.balance(null); await g.cancelVoucher(o.vid, "errore"); assert.equal(g.balance(null), occ + 500);
  const id = await g.linkMember(dati(o.key, "u9")); assert.equal(g.balance(id), 0); assert.equal(g.balance(null), occ + 500); assert.deepEqual(controlla(g), []);
});

test("occasionale: se cancella il conto sparisce anche il nome che aveva scritto (il nome messo in giostra resta)", async () => {
  const { g, c, key } = await setup(), o = await occasionale(g), id = await g.linkMember({ ...dati(o.key, "u9"), nome: "Zaccaria Prova" }); await g.linkMember(dati(key));
  await g.forgetMember(id); await g.forgetMember(c);
  assert.equal(g.data.customers.find((x) => x.id === id).nome, "Cliente cancellato"); assert.equal(g.data.customers.find((x) => x.id === c).nome, "Marco"); assert.doesNotMatch(JSON.stringify(g.data), /Zaccaria/); assert.equal(g.customerVouchers(id).length, 1);
});
