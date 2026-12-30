import test from "node:test";
import assert from "node:assert/strict";
import { Gestionale, AppError } from "../src/core.js";
import { MemDb } from "../src/db.js";
import { voucherKey } from "../src/core.js";
import { MemCloud } from "../src/cloud.js";
import { SyncEngine } from "../src/sync.js";
import { dalGiornoDopo } from "../src/link.js";

const T0 = 1_700_000_000_000, GG = 86400000;
async function setup() {
  const db = new MemDb(); let t = T0; const g = new Gestionale(db, () => t); g.tick = (ms) => { t += ms; };
  await g.init(); await g.createFirstAdmin("Riki", "1234"); await g.login(g.data.users[0].id, "1234");
  const c = await g.addCustomer({ nome: "Marco" }); const r = await g.addRiquadro({ customerId: c, punti: 5000 });
  const vid = await g.issueVoucher(r); const key = await voucherKey(g.data.vouchers.find((v) => v.id === vid).codice);
  await g.linkMember({ uid: "u1", nome: "Marco", email: "m@example.it", consensoOfferte: true, voucherKey: key });
  const cp = { id: "cp1", titolo: "Giro alla ruota gratis", testo: "Un giro gratuito alla ruota", da: T0 - GG, a: T0 + GG, attivo: true };
  await g.setCoupons([cp]); return { g, db, c, cp };
}
const rejects = (p, re) => assert.rejects(p, (e) => e instanceof AppError && (!re || re.test(e.message)));

test("coupon valido: dati del coupon e nome del cliente", async () => {
  const { g } = await setup(); const r = g.checkCoupon("cp1", "u1");
  assert.equal(r.ok, true); assert.equal(r.coupon.titolo, "Giro alla ruota gratis"); assert.equal(r.cliente, "Marco");
});

test("rifiuti con motivo chiaro: sconosciuto, non iscritto, senza consenso, scaduto, non ancora, disattivato", async () => {
  const { g, cp } = await setup();
  assert.match(g.checkCoupon("zzz", "u1").motivo, /non riconosciuto/i);
  assert.match(g.checkCoupon("cp1", "uX").motivo, /non (è )?iscritto|iscritto/i);
  g.data.customers[0].consensoOfferte = false; assert.match(g.checkCoupon("cp1", "u1").motivo, /offerte/i); g.data.customers[0].consensoOfferte = true;
  g.tick(3 * GG); assert.match(g.checkCoupon("cp1", "u1").motivo, /scaduto/i); g.tick(-3 * GG);
  await g.setCoupons([{ ...cp, da: T0 + GG, a: T0 + 2 * GG }]); assert.match(g.checkCoupon("cp1", "u1").motivo, /non è ancora valido/i);
  await g.setCoupons([{ ...cp, attivo: false }]); assert.match(g.checkCoupon("cp1", "u1").motivo, /disattivato|non attivo/i);
});

test("uso: una sola volta per cliente, con storico", async () => {
  const { g } = await setup(); const r = await g.redeemCoupon("cp1", "u1"); assert.equal(r.cliente, "Marco");
  await rejects(g.redeemCoupon("cp1", "u1"), /già usato/i); assert.match(g.checkCoupon("cp1", "u1").motivo, /già usato/i);
  assert.ok(g.data.ledger.some((e) => e.type === "coupon_usato" && e.delta === 0));
});

test("due finestre sullo stesso coupon: un solo uso", async () => {
  const { g, db } = await setup(); const g2 = new Gestionale(db, () => T0); await g2.init(); await g2.login(g2.data.users[0].id, "1234");
  const res = await Promise.allSettled([g.redeemCoupon("cp1", "u1"), g2.redeemCoupon("cp1", "u1")]);
  assert.equal(res.filter((x) => x.status === "fulfilled").length, 1);
});

test("usi in sospeso per l'invio online e conferma", async () => {
  const { g } = await setup(); await g.redeemCoupon("cp1", "u1");
  assert.deepEqual(g.pendingCouponUses().map((u) => [u.couponId, u.uid]), [["cp1", "u1"]]);
  await g.ackCouponUse("cp1", "u1"); assert.deepEqual(g.pendingCouponUses(), []); assert.match(g.checkCoupon("cp1", "u1").motivo, /già usato/i);
});

test("cliente cancellato: l'uso resta ma senza dati personali (il QR non vale più)", async () => {
  const { g, c } = await setup(); await g.redeemCoupon("cp1", "u1"); await g.forgetMember(c);
  assert.doesNotMatch(JSON.stringify(g.data.settings), /m@example\.it|Marco/); assert.match(g.checkCoupon("cp1", "u1").motivo, /iscritto/i);
});

test("setCoupons: sostituisce la copia; solo coupon ben formati", async () => {
  const { g } = await setup(); await g.setCoupons([]); assert.deepEqual(g.coupons, []);
  await g.setCoupons([{ id: "a", titolo: "T", testo: "x", da: 1, a: 2, attivo: true }, { id: "", titolo: "senza id" }, { titolo: "senza id 2" }]); assert.equal(g.coupons.length, 1);
});

test("setConsent: ritiro del consenso → i coupon non valgono più; storico senza toccare i punti", async () => {
  const { g, c } = await setup(); const prima = g.balance(c);
  await g.setConsent("u1", false); assert.match(g.checkCoupon("cp1", "u1").motivo, /offerte/i); assert.equal(g.balance(c), prima);
  await g.setConsent("u1", false); assert.equal(g.data.ledger.filter((e) => e.type === "consenso_cambiato").length, 1); // nessun doppione
  await g.setConsent("u1", true); assert.equal(g.checkCoupon("cp1", "u1").ok, true);
});

// ---- iscritti dal QR generico, senza buono: il regalo vale dal giorno dopo ----
const alle = (g, h, m = 0) => new Date(2026, 11, g, h, m).getTime();
const regalo = { id: "benvenuto", titolo: "10 gettoni in regalo", testo: "x", da: 1, a: alle(31, 23) + 900 * GG, attivo: true };
async function serata(quando) {
  let t = quando; const g = new Gestionale(new MemDb(), () => t); await g.init(); await g.createFirstAdmin("Riki", "1234"); await g.login(g.data.users[0].id, "1234"); await g.setCoupons([regalo]);
  const cloud = new MemCloud(), s = new SyncEngine({ g, cloud, now: () => t }); await cloud.set("coupon/benvenuto", (({ id, ...x }) => (void id, x))(regalo)); const vai = (x) => { t = x; };
  const iscrivi = (uid, extra = {}) => cloud.set(`profili/${uid}`, { nome: "Luca", email: uid + "@example.it", consensoConto: true, consensoOfferte: false, consensoNotifiche: true, ts: t, ...extra });
  const emetti = async (customerId = null) => { const id = await g.issueVoucher(await g.addRiquadro({ customerId, punti: 100, fish: 0 })); return voucherKey(g.data.vouchers.find((v) => v.id === id).codice); };
  return { g, cloud, s, vai, iscrivi, emetti };
}
test("QR generico: il regalo vale dalle 6 del giorno dopo, anche se la serata passa mezzanotte", async () => {
  assert.equal(dalGiornoDopo(alle(30, 21)), alle(31, 6)); assert.equal(dalGiornoDopo(alle(31, 0, 40)), alle(31, 6)); assert.equal(dalGiornoDopo(alle(30, 6)), alle(31, 6));
  const { g, s, vai, iscrivi } = await serata(alle(30, 21)); await iscrivi("g1"); assert.match(g.checkCoupon("benvenuto", "g1").motivo, /non iscritto/);
  assert.equal(await s.conosci("g1"), true); const c = g.data.customers.find((x) => x.uid === "g1"); assert.equal(c.nome, "Luca"); assert.equal(c.consensoNotifiche, true);
  let r = g.checkCoupon("benvenuto", "g1"); assert.equal(r.ok, false); assert.match(r.motivo, /senza un buono.*31\/12\/2026/); await rejects(g.redeemCoupon("benvenuto", "g1"), /senza un buono/);
  vai(alle(31, 5, 59)); assert.equal(g.checkCoupon("benvenuto", "g1").ok, false); vai(alle(31, 17)); assert.equal(g.checkCoupon("benvenuto", "g1").ok, true);
  await g.redeemCoupon("benvenuto", "g1"); await rejects(g.redeemCoupon("benvenuto", "g1"), /già usato/); assert.equal(g.data.customers.filter((x) => x.uid === "g1").length, 1);
});
test("QR generico: appena collega un buono il regalo vale subito, e la scheda resta una sola", async () => {
  const { g, cloud, s, iscrivi, emetti } = await serata(alle(30, 21)); await iscrivi("g1"); await s.conosci("g1"); assert.equal(g.checkCoupon("benvenuto", "g1").ok, false);
  await cloud.set(`richieste/${await emetti()}`, { uid: "g1", nome: "Luca", email: "g1@example.it", consensoOfferte: false, ts: 1 }); s.forza(); await s.run();
  assert.equal(g.checkCoupon("benvenuto", "g1").ok, true); assert.equal(g.data.customers.filter((x) => x.uid === "g1").length, 1);
});
test("QR generico: vale la data del servizio online, non quella scritta dal telefono", async () => {
  const { g, cloud, s, iscrivi } = await serata(alle(30, 21)); await iscrivi("g1", { ts: alle(20, 10) }); const leggi = cloud.leggi.bind(cloud); cloud.leggi = async (p) => ({ ...(await leggi(p)), creatoOnline: alle(30, 20) });
  await s.conosci("g1"); assert.equal(g.checkCoupon("benvenuto", "g1").ok, false);
});
test("QR generico: senza notifiche niente regalo; stessa email una volta sola; conto inventato o cancellato rifiutato", async () => {
  const { g, cloud, s, vai, iscrivi } = await serata(alle(30, 21)); await iscrivi("g1", { consensoNotifiche: false }); await iscrivi("g2", { email: "x@example.it" }); await iscrivi("g3", { email: "X@example.it" });
  for (const u of ["g1", "g2", "g3"]) await s.conosci(u); assert.equal(await s.conosci("nessuno"), false); assert.equal(await s.conosci("../usi/x"), false); vai(alle(31, 20));
  assert.match(g.checkCoupon("benvenuto", "g1").motivo, /attivato le notifiche/); await g.redeemCoupon("benvenuto", "g2"); assert.match(g.checkCoupon("benvenuto", "g3").motivo, /già ritirato con questa email/);
  await g.forgetMember(g.data.customers.find((x) => x.uid === "g1").id); assert.ok(await cloud.leggi("profili/g1")); assert.equal(await s.conosci("g1"), false);
});
test("QR generico: buono intestato a un cliente già in elenco → il conto passa a lui, la scheda vuota si archivia", async () => {
  const { g, s, iscrivi, emetti } = await serata(alle(30, 21)); await iscrivi("g1"); await s.conosci("g1"); const luca = await g.addCustomer({ nome: "Luca Rossi" });
  await g.linkMember({ uid: "g1", nome: "Luca", email: "g1@example.it", consensoOfferte: false, voucherKey: await emetti(luca) });
  const suoi = g.data.customers.filter((x) => x.uid === "g1"); assert.deepEqual(suoi.map((x) => x.id), [luca]); assert.equal(g.checkCoupon("benvenuto", "g1").ok, true);
  const vecchia = g.data.customers.find((x) => x.nome === "Scheda unita"); assert.equal(vecchia.attivo, false); assert.equal(vecchia.email, undefined);
  const altro = await g.addCustomer({ nome: "Anna" }); await rejects(g.linkMember({ uid: "g1", nome: "L", email: "g1@example.it", consensoOfferte: false, voucherKey: await emetti(altro) }), /già collegato a un altro cliente/);
});
test("addMember: scheda creata una volta sola, senza uid errore, data d'iscrizione mai nel futuro", async () => {
  const { g } = await serata(alle(30, 21)); const a = await g.addMember({ uid: "g9", nome: " Eva ", email: "e@example.it", consensoNotifiche: true, quando: alle(31, 23) }), b = await g.addMember({ uid: "g9", nome: "Altra" });
  assert.equal(a, b); const c = g.data.customers.find((x) => x.id === a); assert.equal(c.nome, "Eva"); assert.equal(c.iscritto, alle(30, 21)); await rejects(g.addMember({ uid: "" }), /non valido/);
});
