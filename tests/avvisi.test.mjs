// Avvisi: chi li riceve, script Google (eseguito qui con servizi finti: nessuna email vera) e consensi che arrivano all'iPad.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import vm from "node:vm"; import crypto from "node:crypto";
import { destinatari } from "../c/avvisi.js";
import { Gestionale } from "../src/core.js"; import { MemDb } from "../src/db.js"; import { MemCloud, CloudError } from "../src/cloud.js"; import { SyncEngine } from "../src/sync.js";

const P = (id, email, off, not, ts = 100) => ({ id, nome: id, email, consensoConto: true, consensoOfferte: off, ...(not == null ? {} : { consensoNotifiche: not }), ts });
const profili = [P("a", "a@example.it", true, true), P("b", "b@example.it", true), P("c", "c@example.it", false, true), P("d", "d@example.it", false)];
const telefoni = [{ id: "a_1", uid: "a" }, { id: "c_1", uid: "c" }, { id: "d_1", uid: "d" }, { id: "x_1", uid: "sparito" }], ids = (l) => l.map((x) => x.id);

test("destinatari: solo chi ha accettato, ognuno per il canale scelto", () => { const r = destinatari({ profili, telefoni }); assert.deepEqual(ids(r.email), ["a", "b"]); assert.deepEqual(ids(r.push), ["a_1", "c_1"]); });
test("destinatari: in prova solo l'email di prova; senza email di prova nessuno", () => {
  const r = destinatari({ profili, telefoni, prova: true, provaEmail: " a@example.IT " }); assert.deepEqual(ids(r.email), ["a"]); assert.deepEqual(ids(r.push), ["a_1"]);
  for (const provaEmail of ["", undefined]) { const v = destinatari({ profili: [...profili, P("z", "", true, true)], telefoni, prova: true, provaEmail }); assert.equal(v.email.length + v.push.length, 0); }
});
test("destinatari: mai due volte, mai a chi si è tolto (a meno che riaccetti dopo), mai due email allo stesso indirizzo", () => {
  assert.deepEqual(ids(destinatari({ profili, telefoni, fatte: ["a"], fattePush: ["c_1"] }).email), ["b"]); assert.deepEqual(ids(destinatari({ profili, telefoni, fattePush: ["c_1"] }).push), ["a_1"]);
  assert.deepEqual(ids(destinatari({ profili, telefoni, fermati: { a: 100, b: 99 } }).email), ["b"]);
  assert.deepEqual(ids(destinatari({ profili: [P("a", "x@example.it", true), P("b", "X@example.it", true)], telefoni: [] }).email), ["a"]);
});

function script({ quota = 100, operatore = true } = {}) {
  const st = { mail: [], push: [], props: {}, cache: {}, quota, rotto: null };
  const ctx = { JSON, String, Number, Object, Date, encodeURIComponent,
    MailApp: { getRemainingDailyQuota: () => st.quota, sendEmail: (m) => { if (m.to === st.rotto) throw new Error("indirizzo"); st.quota--; st.mail.push(m); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => st.props[k] ?? null, setProperty: (k, v) => { st.props[k] = v; }, getProperties: () => ({ ...st.props }) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => st.cache[k] ?? null, put: (k, v) => { st.cache[k] = v; } }) }, ScriptApp: { getService: () => ({ getUrl: () => "https://script.example/exec" }) },
    Utilities: { getUuid: () => crypto.randomUUID(), base64Decode: (s) => [...Buffer.from(s, "base64")], computeHmacSha256Signature: (v, k) => crypto.createHmac("sha256", k).update(v).digest(), base64EncodeWebSafe: (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_") },
    UrlFetchApp: { fetch: (u, o) => ({ getResponseCode: () => (operatore && u.includes("/privato") && o.headers.Authorization === "Bearer T" ? 200 : 403) }), fetchAll: (l) => { st.push.push(...l); return l.map((x) => ({ getResponseCode: () => (x.url.endsWith("morto") ? 410 : 201) })); } },
    ContentService: { MimeType: { JSON: "j" }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) }, HtmlService: { createHtmlOutput: (t) => ({ t, setTitle() { return this; }, addMetaTag() { return this; } }) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(new URL("../backend/avvisi.gs", import.meta.url), "utf8"), ctx);
  return { st, post: (b) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ idToken: "T", ...b }) } }).t), get: (parameter) => ctx.doGet({ parameter }).t };
}
const c = (uid, email = uid + "@example.it") => ({ uid, email, nome: "<b>" + uid, ts: 1 });

test("script: chi non è operatore non può inviare nulla", () => { const s = script({ operatore: false }); assert.deepEqual(s.post({ action: "email", invio: "i", titolo: "t", testo: "x", lista: [c("a")] }), { ok: false, error: "permesso" }); assert.equal(s.st.mail.length, 0); assert.equal(script().post({ action: "stato", idToken: "" }).ok, false); });
test("script: email personale, testi protetti, link per togliersi; ripetere lo stesso invio non la rimanda", () => {
  const s = script(), b = { action: "email", invio: "i1", titolo: "Gettoni & <doppi>", testo: "riga1\nriga2", lista: [c("a"), c("b")] }; assert.deepEqual(s.post(b).fatti, ["a", "b"]);
  const m = s.st.mail[0]; assert.match(m.htmlBody, /Gettoni &amp; &lt;doppi&gt;/); assert.match(m.htmlBody, /riga1<br>riga2/); assert.doesNotMatch(m.htmlBody, /<b>a/); assert.match(m.body, /script\.example\/exec\?u=a&f=/); assert.equal(m.name, "Night and Day Claudi"); assert.equal(m.to, "a@example.it");
  assert.deepEqual(s.post(b).fatti, ["a", "b"]); assert.equal(s.st.mail.length, 2); s.post({ ...b, invio: "i2" }); assert.equal(s.st.mail.length, 4);
});
test("script: limite giornaliero → si ferma e lo dice; un indirizzo sbagliato non blocca gli altri", () => {
  const s = script({ quota: 2 }), r = s.post({ action: "email", invio: "i", titolo: "t", testo: "x", lista: [c("a"), c("b"), c("d")] }); assert.deepEqual(r.fatti, ["a", "b"]); assert.equal(r.finiti, true);
  const k = script(); k.st.rotto = "b@example.it"; const q = k.post({ action: "email", invio: "i", titolo: "t", testo: "x", lista: [c("a"), c("b"), c("d")] }); assert.deepEqual(q.fatti, ["a", "d"]); assert.deepEqual(q.errori, ["b"]);
});
test("script: 'non voglio più' chiede conferma, vale solo col link giusto e ferma le email", () => {
  const s = script(), b = { action: "email", invio: "i", titolo: "t", testo: "x", lista: [c("a")] }; s.post(b); const f = s.st.mail[0].body.match(/&f=(\S+)/)[1];
  s.get({ u: "a", f: "falso", ok: "1" }); s.get({ u: "a", f }); assert.deepEqual(s.post({ action: "stato" }).fermati, {}); assert.match(s.get({ u: "a", f, ok: "1" }), /Fatto/); assert.ok(s.post({ action: "stato" }).fermati.a > 0);
  assert.deepEqual(s.post({ ...b, invio: "i2" }).errori, ["a"]); assert.equal(s.st.mail.length, 1);
});
test("script: notifiche solo verso i servizi veri; il telefono sparito viene segnalato", () => {
  const s = script(), x = (id, endpoint) => ({ id, endpoint, firma: "vapid t=1, k=2", corpo: "AQID" });
  const r = s.post({ action: "push", lista: [x("1", "https://fcm.googleapis.com/fcm/send/x"), x("2", "https://cattivo.example/push.apple.com/"), x("3", "https://web.push.apple.com/morto")] });
  assert.deepEqual(r.esiti, [{ id: "1", stato: 201 }, { id: "3", stato: 410 }]); assert.deepEqual([...s.st.push[0].payload], [1, 2, 3]); assert.equal(s.st.push[0].headers["Content-Encoding"], "aes128gcm");
});

async function ipad() {
  const g = new Gestionale(new MemDb(), () => 1_700_000_000_000); await g.init(); await g.createFirstAdmin("Riki", "1234"); await g.login(g.data.users[0].id, "1234");
  const cl = await g.addCustomer({ nome: "Marco" }), vid = await g.issueVoucher(await g.addRiquadro({ customerId: cl, punti: 900, fish: 0 })), { voucherKey } = await import("../src/mirror.js");
  await g.linkMember({ uid: "u1", nome: "M", email: "m@example.it", consensoOfferte: false, voucherKey: await voucherKey(g.data.vouchers.find((x) => x.id === vid).codice) });
  const cloud = new MemCloud(); await cloud.set("coupon/benvenuto", { titolo: "10 gettoni in regalo", testo: "x", da: 1, a: 9_999_999_999_999, attivo: true }); const s = new SyncEngine({ g, cloud, now: () => 1_700_000_000_000 }); await s.run(); return { g, cl, cloud, s };
}
test("regalo: vale sull'iPad al primo giro dopo che il cliente ha accettato, e una volta sola", async () => {
  const { g, cloud, s } = await ipad(); assert.equal(g.checkCoupon("benvenuto", "u1").ok, false);
  await cloud.set("consensi/u1", { on: true, notifiche: false, ts: 4 }); await s.run(); assert.match(g.checkCoupon("benvenuto", "u1").motivo, /solo per chi ha attivato le notifiche/); await assert.rejects(g.redeemCoupon("benvenuto", "u1")); // solo email: niente regalo
  await cloud.set("consensi/u1", { on: true, notifiche: true, ts: 5 }); await s.run(); assert.equal(g.checkCoupon("benvenuto", "u1").ok, true); assert.ok(!cloud.docs.has("consensi/u1"));
  await g.redeemCoupon("benvenuto", "u1"); await cloud.set("consensi/u1", { on: false, notifiche: false, ts: 6 }); await s.run(); await cloud.set("consensi/u1", { on: true, notifiche: true, ts: 7 }); await s.run(); assert.match(g.checkCoupon("benvenuto", "u1").motivo, /già usato/i); // togliersi e riaccettare non dà un secondo regalo
});
test("regalo subito: l'attivazione delle notifiche si vede in pochi secondi, senza aspettare il giro lungo", async () => {
  const { cloud, s } = await ipad(); assert.equal(await s.novita(), false); await cloud.set("consensi/sconosciuto", { on: true, notifiche: true, ts: 1 }); assert.equal(await s.novita(), false);
  await cloud.set("consensi/u1", { on: true, notifiche: true, ts: 5 }); assert.equal(await s.novita(), true); await s.run(); assert.equal(await s.novita(), false);
});
test("regalo: uno per email, anche rifacendo il conto con un altro buono", async () => {
  const { g, s } = await ipad(), { voucherKey } = await import("../src/mirror.js"); await s.run(); await g.setConsent("u1", true, true); await g.redeemCoupon("benvenuto", "u1");
  const lega = async (uid, email) => { const vid = await g.issueVoucher(await g.addRiquadro({ customerId: null, punti: 100, fish: 0 })); await g.linkMember({ uid, nome: "X", email, consensoOfferte: false, voucherKey: await voucherKey(g.data.vouchers.find((x) => x.id === vid).codice) }); await g.setConsent(uid, true, true); };
  await lega("u2", " M@Example.it "); assert.match(g.checkCoupon("benvenuto", "u2").motivo, /già ritirato con questa email/); await assert.rejects(g.redeemCoupon("benvenuto", "u2"));
  await lega("u3", "altra@example.it"); assert.equal(g.checkCoupon("benvenuto", "u3").ok, true); await lega("u4", ""); await lega("u5", ""); await g.redeemCoupon("benvenuto", "u4"); assert.equal(g.checkCoupon("benvenuto", "u5").ok, true); // senza email non si confronta
});
test("sync: solo notifiche accettate = offerte accettate (rilettura dei profili)", async () => { const { g, cloud, s } = await ipad(); await cloud.set("profili/u1", P("u1", "m@example.it", false, true)); s.forza(); await s.run(); assert.equal(g.checkCoupon("benvenuto", "u1").ok, true); });
test("sync: regole online non ancora aggiornate → il resto continua a funzionare", async () => { const { cloud, s } = await ipad(), l = cloud.list.bind(cloud); cloud.list = async (col) => { if (col === "consensi" || col === "dispositivi") throw new CloudError("permesso"); return l(col); }; assert.equal((await s.run()).errore, null); });
test("cancellazione del conto: spariscono anche i telefoni di quel cliente", async () => { const { g, cl, cloud, s } = await ipad(); await cloud.set("dispositivi/u1_1", { uid: "u1" }); await cloud.set("dispositivi/u2_1", { uid: "u2" }); await g.forgetMember(cl); await s.run(); assert.ok(!cloud.docs.has("dispositivi/u1_1")); assert.ok(cloud.docs.has("dispositivi/u2_1")); });
