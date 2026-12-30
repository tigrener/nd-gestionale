// Iscrizione veloce del cliente (c/): dentro subito, email confermata dopo, passo delle notifiche. Finto servizio online.
import { createRequire } from "node:module";
import crypto from "node:crypto";
import assert from "node:assert/strict";
const req = createRequire(import.meta.url), _pw = req("playwright"), engine = process.env.BROWSER === "webkit" ? _pw.webkit : _pw.chromium;
const axePath = req.resolve("axe-core/axe.min.js"), BASE = "http://localhost:8765/", ok = (m) => console.log("✔", m);
const key = (c) => crypto.createHash("sha256").update(c.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");
const F = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map((x) => ({ mapValue: F(x) })) } } : { integerValue: String(v) }])) });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS" };
const b = await engine.launch();

const srvVeloce = { on: false, occupata: false, quota: false }; // on = accesso anonimo acceso in Firebase
function finto(seed = {}) {
  const docs = new Map(Object.entries(seed)), log = { mail: 0, scritture: [] }; let modo = "ok";
  const handler = async (route) => {
    const u = new URL(route.request().url()), m = route.request().method(), body = route.request().postData() || "";
    const j = (o, s = 200) => route.fulfill({ status: s, contentType: "application/json", headers: CORS, body: JSON.stringify(o) });
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (modo === "403" && !u.host.startsWith("identitytoolkit")) return j({ error: { status: "PERMISSION_DENIED" } }, 403);
    if (modo === "429") return j({ error: { status: "RESOURCE_EXHAUSTED" } }, 429);
    if (u.host.startsWith("identitytoolkit")) { if (u.pathname.includes("sendOobCode")) { if (srvVeloce.quota) return j({ error: { message: "QUOTA_EXCEEDED : Exceeded daily quota for email sign-in." } }, 400); log.mail++; log.ultima = JSON.parse(body); return j({ email: "x" }); } if (u.pathname.includes("accounts:signUp")) { if (!srvVeloce.on) return j({ error: { message: "ADMIN_ONLY_OPERATION" } }, 400); log.anonimi = (log.anonimi || 0) + 1; return j({ localId: "u1", idToken: "T", refreshToken: "R", expiresIn: "3600" }); }
      if (u.pathname.includes("signInWithEmailLink") && JSON.parse(body).idToken) { log.unito = JSON.parse(body); if (srvVeloce.occupata) return j({ error: { message: "EMAIL_EXISTS" } }, 400); }
      if (u.pathname.includes("accounts:delete")) { log.eliminato = (log.eliminato || 0) + 1; return j({}); } return j({ localId: "u1", idToken: "T", refreshToken: "R", expiresIn: "3600", email: JSON.parse(body).email }); }
    const p = decodeURIComponent(u.pathname.split("/documents/")[1] || "");
    if (m === "GET") { if (docs.has(p)) return j({ name: "x/" + p, ...docs.get(p) }); const col = [...docs].filter(([k]) => k.startsWith(p + "/")); if (col.length || p === "catalogo") return j({ documents: col.map(([k, d]) => ({ name: "x/" + k, ...d })) }); return j({}, 404); }
    if (m === "POST") { const id = u.searchParams.get("documentId"), path = `${p}/${id}`; if (docs.has(path)) return j({}, 409); docs.set(path, JSON.parse(body)); log.scritture.push(path); return j({}); }
    if (m === "PATCH") { docs.set(p, JSON.parse(body)); log.scritture.push(p); return j({}); }
    if (m === "DELETE") { docs.delete(p); log.scritture.push("del " + p); return j({}); }
    return j({}, 400);
  };
  return { docs, log, handler, set: (x) => { modo = x; } };
}
async function pagina(srv, w = 390, extra = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 }, bypassCSP: true, ...extra }); await ctx.addInitScript(() => { window.__ND_CFG = { projectId: "p", apiKey: "K" }; });
  await ctx.route(/googleapis\.com/, srv.handler); const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.errs = errs; return { ctx, p };
}
const testo = (p) => p.locator("main").innerText();
const qui = "section:not([hidden]) >> ", conto = (p) => p.click(".barra button >> nth=1"); // la parte aperta fra «Premi» e «Il mio conto»
const COD = "ND-AB12-CD34", K = key(COD);
const premi = { "catalogo/p1": F({ nome: "Peluche", punti: 5000, disp: "disponibile" }), "catalogo/p2": F({ nome: "Cuffie", punti: 9000, disp: "ultimi" }) };


const buono = (st = "disponibile") => ({ [`buoni/${K}`]: F({ punti: 100, stato: st, emesso: 1, scade: null }) }), AVV = { "impostazioni/avvisi": F({ chiave: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U", regalo: "10 gettoni" }) };
const campo = (d, k) => Object.values(d.fields[k])[0], scrivi = async (p, email = "marco@example.it") => { await p.fill("#n", "Marco"); if (email) await p.fill("#e", email); };
srvVeloce.on = true;
{ // giro normale
  const srv = finto({ ...buono(), ...premi, ...AVV }), { ctx, p } = await pagina(srv); await p.goto(`${BASE}c/#b=${COD}`); await scrivi(p, "");
  assert.equal(await p.locator("#c1").isChecked(), false); assert.equal(await p.locator("#c2").isChecked(), false); await p.check("#c1"); await p.click("button[type=submit]"); await p.waitForSelector("text=Controlla l'email"); assert.ok(!srv.log.anonimi); ok("senza email non ci si iscrive");
  await p.fill("#e", "marco@example.it"); await p.uncheck("#c1"); await p.click("button[type=submit]"); await p.waitForSelector("text=serve la spunta"); assert.ok(!srv.log.anonimi); ok("senza la spunta privacy non si crea niente");
  await p.check("#c1"); await p.dblclick("button[type=submit]"); await p.waitForFunction(() => /Sei dentro|Iscrizione riuscita/.test(document.body.innerText));
  assert.equal(srv.log.anonimi, 1); assert.equal(srv.log.mail, 0); const pr = srv.docs.get("profili/u1"); assert.equal(campo(pr, "email"), "marco@example.it"); assert.equal(campo(pr, "consensoOfferte"), false); assert.ok(srv.docs.has(`richieste/${K}`)); ok("dentro subito: un solo conto anche col doppio tocco, nessuna email da aspettare, buono già chiesto");
  const t1 = await testo(p); if (/Sei dentro/.test(t1)) { assert.match(t1, /notifiche/i); assert.match(t1, /10 gettoni/); ok("passo delle notifiche subito dopo, con il regalo"); await p.click("text=Dopo, fammi vedere i premi"); } else console.log("  (questo browser non ha le notifiche: passo saltato)");
  await p.waitForSelector("text=Iscrizione riuscita!"); assert.match(await testo(p), /100 punti/);
  srv.docs.set("membri/u1", F({ nome: "Marco", punti: 0, buoni: [{ key: K, punti: 100, stato: "disponibile", emesso: 5 }], aggiornato: 1 })); await p.waitForFunction(() => !document.querySelector(".avvisi")); await conto(p); await p.waitForSelector(`${qui}text=Ciao Marco`); assert.match(await testo(p), /Conferma la tua email/); ok("i punti arrivano da soli; il conto invita a confermare l'email");
  // esci senza email confermata: avviso
  await p.click("button:has-text('Esci')"); await p.waitForSelector("text=non puoi più rientrare"); await p.click("text=Torna al mio conto"); await p.waitForSelector(`${qui}text=Ciao Marco`); ok("uscire senza email confermata: prima avvisa");
  // email finite
  srvVeloce.quota = true; await p.click("text=Conferma la mia email"); assert.equal(await p.inputValue("#e"), "marco@example.it"); await p.click("button[type=submit]"); await p.waitForSelector("text=riprova domani"); srvVeloce.quota = false; ok("email del giorno finite: spiegato, il conto resta");
  // conferma con offerte
  await p.check("#c2"); await p.click("button[type=submit]"); await p.waitForSelector("text=Controlla la tua email"); assert.match(srv.log.ultima.continueUrl, /\?s=1$/);
  srvVeloce.occupata = true; await p.goto(`${BASE}c/?s=1&oobCode=OOB&mode=signIn`); await p.waitForSelector("text=ha già un altro conto"); srvVeloce.occupata = false; assert.equal(campo(srv.docs.get("profili/u1"), "consensoOfferte"), false); await p.click("text=Torna al mio conto"); await p.waitForSelector(`${qui}text=Ciao Marco`); ok("email già usata da un altro conto: spiegato, il conto resta com'era");
  await p.goto(`${BASE}c/?s=1&oobCode=OOB&mode=signIn`); await p.waitForSelector("text=Ciao Marco"); await conto(p); assert.equal(srv.log.unito.idToken, "T"); assert.equal(campo(srv.docs.get("profili/u1"), "consensoOfferte"), true); const t2 = await testo(p); assert.doesNotMatch(t2, /Conferma la tua email/); assert.ok(!p.url().includes("oobCode")); ok("email confermata: stesso conto, offerte attive solo adesso, invito sparito");
  assert.deepEqual(p.errs, []); await ctx.close();
}
{ // spunta offerte: la conferma parte da sola; il link aperto altrove non crea un conto vuoto
  const srv = finto({ ...buono(), ...premi }), { ctx, p } = await pagina(srv); await p.goto(`${BASE}c/#b=${COD}`); await scrivi(p); await p.check("#c1"); await p.check("#c2"); await p.click("button[type=submit]"); await p.waitForSelector("text=Iscrizione riuscita!");
  assert.equal(srv.log.mail, 1); assert.equal(campo(srv.docs.get("profili/u1"), "consensoOfferte"), false); ok("chi vuole le offerte riceve la conferma; finché non conferma le offerte restano spente"); await ctx.close();
  const alt = await pagina(srv), prima = srv.log.scritture.length; await alt.p.goto(`${BASE}c/?s=1&oobCode=OOB&mode=signIn`); await alt.p.waitForSelector("text=Apri il link dove hai il conto"); assert.equal(srv.log.scritture.length, prima); assert.ok(!srv.log.unito); ok("link aperto su un altro telefono: spiegato, nessun conto doppio"); await alt.ctx.close();
}
{ // chi entra da "Ho già un conto" senza averlo (caso del 30/12): una sola email, poi la pagina dice cosa manca
  const srv = finto({ ...buono(), ...premi }), { ctx, p } = await pagina(srv); await p.goto(`${BASE}c/`); await p.fill("#e", "berto@example.it"); await p.click("button[type=submit]"); await p.waitForSelector("text=Controlla la tua email");
  await p.goto(`${BASE}c/?oobCode=OOB&mode=signIn`); await p.waitForSelector("#n"); assert.equal(await p.locator("#e").count(), 0); await p.fill("#n", "Berto"); await p.check("#c1"); await p.click("button[type=submit]"); await p.waitForSelector("text=Il tuo conto è pronto"); assert.equal(srv.log.mail, 1); assert.ok(!srv.log.anonimi); assert.equal(campo(srv.docs.get("profili/u1"), "email"), "berto@example.it"); ok("entrato senza buono: niente seconda email, e la pagina dice di inquadrare il QR");
  await p.goto("about:blank"); await p.goto(`${BASE}c/#b=${COD}`); await p.click("text=Collega al mio conto"); await p.waitForSelector("text=Iscrizione riuscita!"); assert.ok(srv.docs.has(`richieste/${K}`)); ok("poi inquadra il QR e il buono si collega"); assert.deepEqual(p.errs, []); await ctx.close();
}
{ // notifiche: Consenti → notifica di benvenuto → regalo in cima al conto, senza aspettare email
  const srv = finto({ ...buono(), ...premi, ...AVV, "coupon/benvenuto": F({ titolo: "10 gettoni in regalo", testo: "Mostra il QR in giostra", da: 1, a: 9_999_999_999_999, attivo: true }) }), { ctx, p } = await pagina(srv);
  await ctx.addInitScript(() => {
    let sub = null, perm = "default"; window.__n = [];
    const mk = () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/prova", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "A", auth: "B" } }; }, unsubscribe: async () => { sub = null; return true; } });
    const reg = { pushManager: { getSubscription: async () => sub, subscribe: async () => (sub = mk()) }, showNotification: async (x, o) => { window.__n.push({ x, ...o }); } };
    window.PushManager = function () {}; window.Notification = { get permission() { return perm; }, requestPermission: async () => (perm = "granted") };
    Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, addEventListener() {} } });
  });
  await p.goto(`${BASE}c/#b=${COD}`); await scrivi(p); await p.check("#c1"); await p.click("button[type=submit]"); await p.waitForSelector("text=Sei dentro"); assert.match(await testo(p), /10 gettoni in regalo se attivi le notifiche/); ok("subito dopo nome ed email: passo delle notifiche con il regalo");
  srv.docs.set("membri/u1", F({ nome: "Marco", punti: 0, buoni: [{ key: K, punti: 100, stato: "disponibile", emesso: 5 }], aggiornato: 1 }));
  await p.click("button:has-text('Attiva e prendi il regalo')"); await p.waitForSelector(`${qui}text=Ciao Marco`); const n = await p.evaluate(() => window.__n); assert.equal(n.length, 1); assert.match(n[0].x, /10 gettoni in regalo per te/); assert.equal(campo(srv.docs.get("consensi/u1"), "notifiche"), true); ok("Consenti: la notifica di benvenuto parte subito, una sola");
  await p.waitForSelector(".qrc"); const c = await testo(p); assert.ok(c.indexOf("10 gettoni in regalo") > c.indexOf("100 punti") && c.indexOf("10 gettoni in regalo") < c.indexOf("I tuoi buoni")); assert.equal(srv.log.mail, 0); ok("dentro: QR dei 10 gettoni subito sotto i punti, nessuna email da aspettare");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.addScriptTag({ path: axePath }); const gravi = await p.evaluate(async () => (await window.axe.run()).violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => v.id)); assert.deepEqual(gravi, []); ok("niente scorrimento orizzontale, accessibilità ok");
  assert.deepEqual(p.errs, []); await ctx.close();
}
{ // QR generico del cartello: ci si iscrive senza buono, il regalo si ritira dal giorno dopo; con un buono vale subito
  const srv = finto({ ...buono(), ...premi, ...AVV, "coupon/benvenuto": F({ titolo: "10 gettoni in regalo", testo: "Mostra il QR in giostra", da: 1, a: 9_999_999_999_999, attivo: true }) }), { ctx, p } = await pagina(srv, 320);
  await ctx.addInitScript(() => {
    let sub = null, perm = "default"; window.__n = [];
    const mk = () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/prova", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "A", auth: "B" } }; }, unsubscribe: async () => { sub = null; return true; } });
    const reg = { pushManager: { getSubscription: async () => sub, subscribe: async () => (sub = mk()) }, showNotification: async (x, o) => { window.__n.push({ x, ...o }); } };
    window.PushManager = function () {}; window.Notification = { get permission() { return perm; }, requestPermission: async () => (perm = "granted") };
    Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, addEventListener() {} } });
  });
  const largo = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), gg = (ts) => new Date(ts).toLocaleDateString("it-IT", { day: "numeric", month: "long" }), foto = (n) => (process.env.FOTO ? p.screenshot({ path: `${process.env.FOTO}/${n}.png`, fullPage: true }) : null);
  const d = new Date(Date.now() - 6 * 3600000); d.setDate(d.getDate() + 1); const domani = gg(d);
  await p.goto(`${BASE}c/`); await p.click("text=Non ho un conto: iscriviti"); await p.waitForSelector("text=Iscriviti e scopri tutto"); ok("dalla pagina senza buono ci si può iscrivere");
  await p.goto("about:blank"); await p.goto(`${BASE}c/#iscriviti`); await p.waitForSelector("text=Scopri tutti i premi!"); let t = await testo(p); assert.match(t, /da domani/); assert.ok(t.includes(`dal ${domani}`)); assert.doesNotMatch(t, /punti|subito\*/); assert.ok(await largo()); await foto("generico-ingresso"); ok("QR generico: ingresso senza punti, dice da quando vale il regalo (" + domani + ")");
  await scrivi(p); await p.check("#c1"); await p.click("button[type=submit]"); await p.waitForSelector("text=Sei dentro"); assert.ok((await testo(p)).includes(`da ritirare dal ${domani}`)); assert.equal(srv.log.scritture.filter((x) => x.startsWith("richieste/")).length, 0); await foto("generico-notifiche");
  await p.click("button:has-text('Attiva e prendi il regalo')"); await p.waitForSelector(`${qui}text=I tuoi coupon`); t = await testo(p); assert.ok(t.includes(`Torna a trovarci dal ${domani}`)); assert.match(t, /Il tuo conto è pronto/); assert.equal(await p.locator(".qrc").count(), 0); assert.ok(await largo()); const n = await p.evaluate(() => window.__n); assert.ok(n[0].body.includes(`dal ${domani}`)); await foto("generico-conto"); ok("notifiche attive: regalo promesso con la data, senza QR prima del tempo");
  await p.addScriptTag({ path: axePath }); assert.deepEqual(await p.evaluate(async () => (await window.axe.run()).violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => v.id)), []);
  await p.click(".barra button >> nth=0"); t = await testo(p); assert.match(t, /Peluche/); assert.ok(t.includes(`Lo ritiri in giostra dal ${domani}`)); await foto("generico-premi"); ok("vede subito tutti i premi");
  // il giorno dopo: compare il QR (la data d'iscrizione è quella del servizio, non quella del telefono)
  srv.docs.get("profili/u1").createTime = new Date(Date.now() - 2 * 86400000).toISOString(); await p.goto("about:blank"); await p.goto(`${BASE}c/#conto`); await p.waitForSelector(".qrc"); assert.match(await testo(p), /Mostra questo QR in giostra/); ok("il giorno dopo compare il QR del regalo");
  // stessa sera, ma con un buono: subito
  srv.docs.get("profili/u1").createTime = new Date().toISOString(); await p.goto("about:blank"); await p.goto(`${BASE}c/#conto`); await p.waitForSelector(`${qui}text=Torna a trovarci`); assert.equal(await p.locator(".qrc").count(), 0);
  await p.goto("about:blank"); await p.goto(`${BASE}c/#b=${COD}`); await p.click("text=Collega al mio conto"); await p.waitForSelector("text=Iscrizione riuscita!"); srv.docs.set("membri/u1", F({ nome: "Marco", punti: 0, buoni: [{ key: K, punti: 100, stato: "disponibile", emesso: 5 }], aggiornato: 1 })); await p.waitForFunction(() => !document.querySelector(".avvisi")); await conto(p); await p.waitForSelector(".qrc"); ok("appena collega un buono il QR del regalo compare subito");
  await p.goto("about:blank"); await p.goto(`${BASE}c/#iscriviti`); await p.waitForSelector(`${qui}text=Peluche`); ok("chi ha già il conto e inquadra il cartello entra direttamente"); assert.deepEqual(p.errs, []); await ctx.close();
}
{ // notifiche bloccate: la pagina spiega come sbloccarle e ricorda il regalo; dopo lo sblocco torna il tasto
  const srv = finto({ ...buono(), ...premi, ...AVV, "coupon/benvenuto": F({ titolo: "10 gettoni in regalo", testo: "Mostra il QR in giostra", da: 1, a: 9_999_999_999_999, attivo: true }) }), { ctx, p } = await pagina(srv);
  await ctx.addInitScript(() => {
    const reg = { pushManager: { getSubscription: async () => null }, showNotification: async () => {} };
    window.PushManager = function () {}; window.Notification = { get permission() { return localStorage.getItem("__perm") || "default"; }, requestPermission: async () => { localStorage.setItem("__perm", "denied"); return "denied"; } };
    Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, addEventListener() {} } });
  });
  await p.goto(`${BASE}c/#b=${COD}`); await scrivi(p); await p.check("#c1"); await p.click("button[type=submit]"); await p.waitForSelector("text=Sei dentro");
  srv.docs.set("membri/u1", F({ nome: "Marco", punti: 0, buoni: [{ key: K, punti: 100, stato: "disponibile", emesso: 5 }], aggiornato: 1 }));
  await p.click("button:has-text('Attiva e prendi il regalo')"); await p.waitForSelector("text=Su questo telefono sono bloccate"); const c = await testo(p); assert.match(c, /10 gettoni in regalo se attivi le notifiche/); assert.match(c, /Autorizzazioni/); assert.equal(await p.locator(".qrc").count(), 0); ok("tocca Blocca: vede come sbloccarle e che il regalo lo aspetta");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.evaluate(() => localStorage.setItem("__perm", "default")); await p.click("button:has-text('Le ho sbloccate')"); await p.waitForSelector(`${qui}button:has-text('Attiva le notifiche')`, { timeout: 9000 }); assert.match(await testo(p), /Ciao Marco/); ok("dopo lo sblocco torna sul conto, con il tasto Attiva le notifiche");
  assert.deepEqual(p.errs, []); await ctx.close();
}
await b.close(); console.log("\nISCRIZIONE OK");
