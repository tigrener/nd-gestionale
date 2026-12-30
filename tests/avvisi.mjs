// Avvisi dal vivo nel browser: pagina di gestione + pagina cliente con lo stesso finto servizio. Nessuna email e nessuna notifica vera.
import { createRequire } from "node:module";
import assert from "node:assert/strict"; import crypto from "node:crypto";
const req = createRequire(import.meta.url), _pw = req("playwright"), webkit = process.env.BROWSER === "webkit", engine = webkit ? _pw.webkit : _pw.chromium;
const axePath = req.resolve("axe-core/axe.min.js"), BASE = "http://localhost:8765/", ok = (m) => console.log("✔", m), FOTO = process.env.FOTO;
const V = (v) => (typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : { integerValue: String(v) }), F = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, V(v)])) });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS" };
const now = Date.now(), prof = (nome, email, off) => F({ nome, email, consensoConto: true, consensoOfferte: off, ts: now - 1000 });
const docs = new Map([["membri/u1", { fields: { nome: V("Marco"), punti: V(100), buoni: { arrayValue: {} }, aggiornato: V(now) } }], ["profili/u1", prof("Marco", "io@example.it", false)], ["profili/u2", prof("Anna", "anna@example.it", true)], ["profili/u3", prof("Ugo", "ugo@example.it", true)], ["catalogo/p1", F({ nome: "Peluche", punti: 5000, disp: "disponibile" })]]);
const inviati = { email: [], push: [] }; let quota = 100, fermati = {}, cade = 0;
const servizio = async (route) => {
  const q = route.request(), u = new URL(q.url()), m = q.method(), j = (o, s = 200) => route.fulfill({ status: s, contentType: "application/json", headers: CORS, body: JSON.stringify(o) });
  if (m === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
  if (u.host === "script.google.com") { const b = JSON.parse(q.postData()); if (b.idToken !== "T") return j({ ok: false, error: "permesso" });
    if (b.action === "stato") return j({ ok: true, restano: quota, fermati }); if (b.action === "push") { inviati.push.push(...b.lista); return j({ ok: true, esiti: b.lista.map((x) => ({ id: x.id, stato: 201 })) }); }
    if (cade) { cade--; return route.abort(); } const fatti = []; for (const x of b.lista) { if (!quota) return j({ ok: true, fatti, errori: [], finiti: true, restano: 0 }); quota--; inviati.email.push({ ...x, titolo: b.titolo }); fatti.push(x.uid); } return j({ ok: true, fatti, errori: [], restano: quota }); }
  if (u.host.startsWith("identitytoolkit")) return j({ idToken: "T", expiresIn: "3600", localId: "u1", refreshToken: "R", email: "io@example.it" });
  if (u.host.startsWith("securetoken")) return j({ id_token: "T", refresh_token: "R", expires_in: "3600" });
  const p = decodeURIComponent(u.pathname.split("/documents/")[1] || "");
  if (m === "GET") { if (p.includes("/")) return docs.has(p) ? j({ name: "x/" + p, ...docs.get(p) }) : j({}, 404); return j({ documents: [...docs].filter(([k]) => k.startsWith(p + "/")).map(([k, d]) => ({ name: "x/" + k, ...d })) }); }
  if (m === "PATCH") { docs.set(p, JSON.parse(q.postData())); return j({}); } if (m === "DELETE") { docs.delete(p); return j({}); } return j({}, 400);
};
const b = await engine.launch(), errs = [], pagine = {};
const tel = crypto.createECDH("prime256v1"); tel.generateKeys();
async function apri(nome, extra = {}, init) { const c = await b.newContext({ viewport: { width: 360, height: 800 }, ...extra }); await c.addInitScript(() => { window.__ND_CFG = { projectId: "p", apiKey: "K" }; }); if (init) await c.addInitScript(init, { p256dh: tel.getPublicKey("base64url"), auth: crypto.randomBytes(16).toString("base64url") }); await c.route(/googleapis\.com|script\.google\.com/, servizio); const p = await c.newPage(); p.on("pageerror", (e) => errs.push(nome + ": " + e.message)); p.on("console", (m) => { if (/Content.Security.Policy/i.test(m.text())) errs.push(nome + " CSP: " + m.text()); }); return (pagine[nome] = p); }
const testo = (p) => p.locator("main").innerText(), foto = async (p, n) => { if (FOTO) await p.screenshot({ path: `${FOTO}/${n}.png`, fullPage: true }); };
const accessibile = async (p, n) => { assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "scorrimento orizzontale: " + n); const src = (await import("node:fs")).readFileSync(axePath, "utf8"); await p.evaluate(src); const r = await p.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } })); assert.deepEqual(r.violations.filter((v) => ["critical", "serious"].includes(v.impact)).map((v) => v.id), [], "accessibilità " + n); };
const sessione = () => localStorage.setItem("nd_c_sess", JSON.stringify({ uid: "u1", email: "io@example.it", idToken: "T", refreshToken: "R", exp: Date.now() + 3600000 }));

// ---------- gestione: preparazione ----------
const a = await apri("gestione"); await a.goto(`${BASE}c/admin.html`); await a.fill("#e", "op@example.it"); await a.fill("#p", "x"); await a.click("button[type=submit]"); await a.click("text=Avvisi ai clienti"); await a.waitForSelector("text=Prima di inviare completa le impostazioni");
assert.match(await testo(a), /Modalità prova: arrivano solo a te/); assert.ok(await a.locator("#ac").isChecked()); ok("primo ingresso: modalità prova già accesa");
await a.fill("#as", "https://cattivo.example/exec"); await a.click("text=Salva le impostazioni"); await a.waitForSelector("text=L'indirizzo deve iniziare"); await a.fill("#as", "https://script.google.com/macros/s/PROVA/exec"); await a.click("text=Salva le impostazioni"); await a.waitForSelector("text=Scrivi l'email per le prove");
await a.fill("#ae", "io@example.it"); await a.click("text=Salva le impostazioni"); await a.waitForSelector("text=Nuovo avviso");
const chiave = docs.get("impostazioni/avvisi").fields.chiave.stringValue; assert.equal(Buffer.from(chiave, "base64url").length, 65); assert.ok(!JSON.stringify(docs.get("impostazioni/avvisi")).includes(docs.get("privato/avvisi").fields.priv.stringValue)); ok("impostazioni salvate: la chiave privata non finisce in quella pubblica");
await a.click("text=Accendi il regalo"); await a.waitForSelector("text=Regalo attivo"); assert.equal(docs.get("coupon/benvenuto").fields.titolo.stringValue, "10 gettoni in regalo"); ok("regalo acceso: coupon 10 gettoni creato"); await accessibile(a, "gestione avvisi"); await foto(a, "gestione");

// ---------- cliente su Android ----------
const c = await apri("cliente", {}, ({ p256dh, auth }) => { // telefono finto: il vero servizio di notifiche non viene mai contattato
  let sub = null; const mk = () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/prova", toJSON() { return { endpoint: this.endpoint, keys: { p256dh, auth } }; }, unsubscribe: async () => { sub = null; return true; } });
  const pm = { getSubscription: async () => sub, subscribe: async (o) => { if (o.applicationServerKey.length !== 65 || !o.userVisibleOnly) throw new Error("chiave"); return (sub = mk()); } }, reg = { pushManager: pm };
  window.PushManager = function () {}; let perm = "default"; window.Notification = { get permission() { return perm; }, requestPermission: async () => (perm = "granted") };
  Object.defineProperty(navigator, "serviceWorker", { value: { register: async (u) => { window.__sw = u; return reg; }, ready: Promise.resolve(reg), getRegistration: async () => reg, addEventListener() {} } }); });
await c.goto(`${BASE}c/`); await c.evaluate(sessione); await c.goto(`${BASE}c/`); await c.waitForSelector(".dono"); await foto(c, "cliente-premi"); await c.click(".dono"); await c.waitForSelector("text=Offerte non attive");
assert.equal(await c.locator("text=10 gettoni in regalo se attivi le notifiche").count(), 1); assert.doesNotMatch(await testo(c), /I tuoi coupon|fish|euro|€/i); await accessibile(c, "invito"); await foto(c, "cliente-invito"); ok("prima di accettare: vede l'invito con il regalo, non il coupon");
await c.click("text=Attiva le offerte via email"); await c.waitForSelector("text=Al momento non ci sono coupon attivi"); assert.equal(await c.locator(".qrc").count(), 0); assert.equal(await c.locator("text=10 gettoni in regalo se attivi le notifiche").count(), 1); ok("solo email accettate: nessun regalo, resta l'invito alle notifiche");
await c.click("text=Non voglio più ricevere offerte"); await c.waitForSelector("text=Offerte non attive");
await c.click(".card button:has-text('Attiva le notifiche')"); await c.waitForSelector("text=Attive su questo telefono"); await c.waitForSelector(".qrc svg"); assert.match(await testo(c), /10 gettoni in regalo/);
const idTel = [...docs.keys()].find((k) => k.startsWith("dispositivi/")); assert.match(idTel, /^dispositivi\/u1_[a-f0-9]{16}$/); assert.equal(docs.get("profili/u1").fields.consensoNotifiche.booleanValue, true); assert.equal(docs.get("profili/u1").fields.consensoOfferte.booleanValue, false); assert.equal(docs.get("consensi/u1").fields.on.booleanValue, true); ok("solo notifiche accettate: telefono registrato, regalo subito visibile, email ancora spente");
await c.click("text=Mandatemi le offerte anche via email"); await c.waitForTimeout(300); await c.waitForSelector("text=Attive su questo telefono"); assert.equal(docs.get("profili/u1").fields.consensoOfferte.booleanValue, true); assert.equal(docs.get("profili/u1").fields.consensoNotifiche.booleanValue, true); ok("aggiunte anche le email, le notifiche restano"); await accessibile(c, "attivo"); await foto(c, "cliente-attivo");

// ---------- invio di prova ----------
const scrivi = async (t, x) => { await a.fill("#at", t); await a.fill("#ax", x); await a.click("text=Vedi l'anteprima"); };
await a.click("text=Torna ai coupon"); await a.waitForSelector("text=si gestisce da"); await a.click("text=📣 Avvisi ai clienti"); await a.waitForSelector("text=Nuovo avviso");
await scrivi("Sconto", "Solo 5 euro"); await a.waitForSelector("text=Niente prezzi o euro"); await scrivi("Sabato gettoni doppi", "Vieni a trovarci!\nTi aspettiamo"); await a.waitForSelector("text=arriva solo a io@example.it"); assert.match(await testo(a), /Email: 1 · Notifiche: 1/); await foto(a, "anteprima");
await a.click("text=Invia la prova"); await a.waitForSelector("text=Inviato! Email partite: 1. Notifiche partite: 1."); assert.deepEqual(inviati.email.map((x) => x.email), ["io@example.it"]); assert.equal(inviati.push.length, 1); ok("modalità prova: un solo Invia, email + notifica solo a me (gli altri 2 iscritti non ricevono niente)");
const pac = Buffer.from(inviati.push[0].corpo, "base64"); assert.ok(pac.length > 100 && !pac.includes("gettoni")); assert.match(inviati.push[0].firma, /^vapid t=.+, k=/); ok("la notifica parte cifrata");

// ---------- invio vero, con limite giornaliero e guasti ----------
await a.uncheck("#ac"); await a.click("text=Salva le impostazioni"); await a.waitForSelector("text=Attivi per tutti i clienti"); inviati.email = []; inviati.push = []; quota = 2;
await scrivi("Festa in piazza", "Ci vediamo stasera"); await a.click("text=Invia a 3 clienti"); await a.waitForSelector("text=Limite di email di oggi raggiunto"); assert.equal(inviati.email.length, 2); quota = 100; await a.click("button:has-text('Continua')"); await a.waitForSelector("text=Email partite: 3. Notifiche partite: 1."); assert.deepEqual(inviati.email.map((x) => x.uid).sort(), ["u1", "u2", "u3"]); assert.equal(inviati.push.length, 1); ok("limite raggiunto: si riprende e nessuno riceve due volte");
inviati.email = []; inviati.push = []; cade = 1; await scrivi("Altro avviso", "Testo"); await a.click("text=Invia a 3 clienti"); await a.waitForSelector("text=Invio interrotto"); assert.equal(inviati.push.length, 1); await a.click("button:has-text('Continua')"); await a.waitForSelector("text=Email partite: 3. Notifiche partite: 1."); assert.equal(inviati.push.length, 1); ok("email bloccate: le notifiche sono partite lo stesso e poi si riprende");
fermati = { u2: Date.now() + 1000 }; await a.click("text=Torna ai coupon"); await a.click("text=📣 Avvisi ai clienti"); await a.waitForSelector("text=Nuovo avviso"); assert.equal(docs.get("profili/u2").fields.consensoOfferte.booleanValue, false); assert.match(await testo(a), /Accettano le email: 2/); ok("chi si toglie dal link nell'email non viene più contato");

// ---------- il cliente ci ripensa ----------
await c.click("text=Non voglio più ricevere offerte"); await c.waitForSelector("text=Offerte non attive"); assert.ok(!docs.has(idTel)); assert.equal(docs.get("profili/u1").fields.consensoNotifiche.booleanValue, false); assert.equal(docs.get("consensi/u1").fields.on.booleanValue, false); ok("il cliente ci ripensa: email e notifiche spente, telefono cancellato");

// ---------- iPhone ----------
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const i = await apri("iphone", { userAgent: UA }, () => { delete window.PushManager; delete window.Notification; }); await i.goto(`${BASE}c/`); await i.evaluate(sessione); await i.goto(`${BASE}c/`); await i.click(".dono"); await i.waitForSelector("text=Aggiungi alla schermata Home"); await foto(i, "iphone-guida"); const bis = (await i.context().cookies()).find((x) => x.name === "nd_passa"); assert.ok(bis && bis.path === "/c/" && bis.sameSite === "Strict"); ok("iPhone: guida in tre passi");
assert.match(await i.locator("main").innerText(), /tre puntini/); const cr = await apri("iphone-chrome", { userAgent: UA.replace("Version/18.0", "CriOS/140.0") }, () => { delete window.PushManager; delete window.Notification; }); await cr.goto(`${BASE}c/`); await cr.evaluate(sessione); await cr.goto(`${BASE}c/`); await cr.click(".dono"); await cr.waitForSelector("text=Condividi di Chrome"); ok("iPhone con Chrome: istruzioni per Chrome"); await cr.context().close();
const h = await apri("icona", { userAgent: UA }, () => { Object.defineProperty(navigator, "standalone", { value: true }); }); await h.context().addCookies([bis]); await h.goto(`${BASE}c/`); await h.waitForSelector("section:not([hidden]) >> text=Ciao Marco"); assert.match(await testo(h), /I tuoi buoni/); assert.equal((await h.context().cookies()).filter((x) => x.name === "nd_passa").length, 0); ok("iPhone: l'icona sulla Home si apre già con il conto, e il passaggio si cancella");
await h.evaluate(() => localStorage.clear()); await h.goto(`${BASE}c/`); await h.fill("#e", "io@example.it"); await h.evaluate(() => localStorage.setItem("nd_c_email", "io@example.it")); await h.fill("#l", "ciao"); await h.click("text=Entra con il link"); await h.waitForSelector("text=non sembra il link"); await h.fill("#l", "https://x.example/__/auth/action?mode=signIn&oobCode=OOB"); await h.click("text=Entra con il link"); await h.waitForSelector("text=Ciao Marco"); ok("iPhone: in alternativa si incolla il link dell'email");

// ---------- service worker vero ----------
if (!webkit) { const s = await b.newContext(), p = await s.newPage(); await p.goto(`${BASE}c/privacy.html`); const amb = await p.evaluate(async () => { await navigator.serviceWorker.register("sw.js", { scope: "./" }); return (await navigator.serviceWorker.ready).scope; }); assert.equal(amb, `${BASE}c/`); ok("programma delle notifiche: si installa e resta nella cartella dei clienti"); }
assert.deepEqual(errs, []); await b.close(); console.log("\nAVVISI OK");
