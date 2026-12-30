// Catalogo al neon del cliente (c/): macchine, scheda del premio, barra Premi / Il mio conto. Finto servizio online, catalogo vero di c/premi/lista.json.
import fs from "node:fs";
import { createRequire } from "node:module";
import crypto from "node:crypto";
import assert from "node:assert/strict";
const req = createRequire(import.meta.url), _pw = req("playwright"), engine = process.env.BROWSER === "webkit" ? _pw.webkit : _pw.chromium, FOTO = process.env.FOTO;
const axePath = req.resolve("axe-core/axe.min.js"), BASE = "http://localhost:8765/", ok = (m) => console.log("✔", m), radice = new URL("../", import.meta.url), fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const V = (v) => typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : v === null ? { nullValue: null } : Array.isArray(v) ? { arrayValue: { values: v.map((x) => ({ mapValue: F(x) })) } } : { integerValue: String(v) }, F = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, V(v)])) });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS" };
const lista = JSON.parse(fs.readFileSync(new URL("c/premi/lista.json", radice), "utf8")), CATALOGO = Object.fromEntries(lista.map((p, i) => [`catalogo/p${i}`, F({ nome: p.nome, punti: p.punti, img: p.img })]));
const COD = "ND-AB12-CD34", K = crypto.createHash("sha256").update("NDAB12CD34").digest("hex"), now = Date.now();
const AVV = { "impostazioni/avvisi": F({ chiave: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U", regalo: "10 gettoni" }) };
const PROF = (nome, notifiche = false) => F({ nome, email: "m@example.it", consensoConto: true, consensoOfferte: false, consensoNotifiche: notifiche, ts: 1 }), MEMBRO = (nome, punti, buoni = []) => F({ nome, punti, buoni, aggiornato: now });
const REGALO = { "coupon/benvenuto": F({ titolo: "10 gettoni in regalo", testo: "Mostra questo QR in giostra per ritirarli.", da: 1, a: 9_999_999_999_999, attivo: true }) };

const b = await engine.launch();
async function apri(docs, { w = 390, hh = 844, sessione = true, motion = "reduce", notifiche = "" } = {}) {
  const D = new Map(Object.entries(docs)), ctx = await b.newContext({ viewport: { width: w, height: hh }, reducedMotion: motion, deviceScaleFactor: FOTO ? 2 : 1 });
  await ctx.addInitScript(({ sessione, notifiche }) => {
    if (location.protocol === "about:") return;
    window.__ND_CFG = { projectId: "p", apiKey: "K" }; if (sessione && !localStorage.getItem("nd_c_sess")) localStorage.setItem("nd_c_sess", JSON.stringify({ uid: "u1", email: sessione === "veloce" ? "" : "m@example.it", idToken: "T", refreshToken: "R", exp: Date.now() + 3e6 }));
    if (notifiche) { const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/prova", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "A", auth: "B" } }; }, unsubscribe: async () => true }, reg = { pushManager: { getSubscription: async () => (notifiche === "granted" ? sub : null) }, showNotification: async () => {} };
      window.PushManager = function () {}; window.Notification = { permission: notifiche, requestPermission: async () => notifiche }; Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(reg), register: async () => reg, getRegistration: async () => reg, addEventListener() {} } }); }
  }, { sessione, notifiche });
  await ctx.route(/googleapis\.com/, async (route) => {
    const u = new URL(route.request().url()), m = route.request().method(), j = (o, s = 200) => route.fulfill({ status: s, contentType: "application/json", headers: CORS, body: JSON.stringify(o) }); if (m === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (u.host.startsWith("identitytoolkit")) return j({ localId: "u1", idToken: "T", refreshToken: "R", expiresIn: "3600" });
    const p = decodeURIComponent(u.pathname.split("/documents/")[1] || ""); if (m === "PATCH") { D.set(p, JSON.parse(route.request().postData())); return j({}); } if (m === "POST") { D.set(`${p}/${u.searchParams.get("documentId")}`, JSON.parse(route.request().postData())); return j({}); }
    if (p.includes("/")) return D.has(p) ? j({ name: "x/" + p, ...D.get(p) }) : j({}, 404); return j({ documents: [...D].filter(([k]) => k.startsWith(p + "/")).map(([k, d]) => ({ name: "x/" + k, ...d })) });
  });
  const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errs.push(m.text()); }); p.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) errs.push(`${r.status()} ${r.url()}`); });
  return { ctx, p, D, errs };
}
const foto = async (p, n) => { if (FOTO) await p.screenshot({ path: `${FOTO}/${n}.png` }); }, stretta = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), testo = (p) => p.locator("main").innerText();
const pronta = (p) => p.waitForFunction(() => { const x = document.querySelector(".palco"); return x && [...x.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth); });
const accessibile = async (p, n) => { await p.evaluate(fs.readFileSync(axePath, "utf8")); const r = await p.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } })); assert.deepEqual(r.violations.filter((v) => ["critical", "serious"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`), [], "accessibilità " + n); };

{ // i file: ogni premio dell'elenco ha la foto per il gestionale e quella ritagliata per il cliente
  const src = fs.readFileSync(new URL("c/catalogo.js", radice), "utf8"), slug = [...src.slice(src.indexOf("RITAGLI = {"), src.indexOf("\n};")).matchAll(/"([a-z0-9-]+)":/g)].map((x) => x[1]);
  for (const p of lista) { assert.ok(slug.includes(p.img), "manca fra i ritagli: " + p.img); assert.ok(fs.existsSync(new URL(`c/premi/${p.img}.webp`, radice)), p.img); } for (const k of slug) assert.ok(fs.existsSync(new URL(`c/vetrina/${k}.webp`, radice)), k);
  assert.equal(new Set(slug).size, lista.length); assert.ok(lista.every((p) => Number.isInteger(p.punti) && p.punti > 0)); ok(`${lista.length} premi: tutti con le due foto e i punti`);
}
{ // il cliente appena arrivato dal QR
  const { ctx, p, errs } = await apri({ [`buoni/${K}`]: F({ punti: 100, stato: "disponibile", emesso: 1, scade: null }), ...CATALOGO, ...AVV }, { sessione: false }); await p.goto(`${BASE}c/#b=${COD}`); await p.waitForSelector("#n"); await pronta(p); await foto(p, "1-ingresso");
  const t = await testo(p); assert.match(t, /Hai 100 punti/); assert.match(t, /nel tuo buono valido/); assert.match(t, /10 gettoni\s+in regalo/); assert.match(t, /Ho già un conto/); assert.doesNotMatch(t, /Portachiavi/); assert.ok(await stretta(p)); await accessibile(p, "ingresso"); ok("ingresso: punti del buono, regalo e modulo nella stessa pagina; il catalogo non si vede prima dell'iscrizione"); assert.deepEqual(errs, []); await ctx.close();
}
for (const [io, prima, quante] of [[0, "I primi premi", 5], [100, "I primi premi", 5], [2500, "Puoi prenderli oggi", 5], [7000, "Puoi prenderli oggi", 4], [11030, "Puoi prenderli oggi", 3], [99100, "Puoi prenderli oggi", 2], [2000000, "Puoi prenderli oggi", 1]]) { // qualunque punteggio
  const { ctx, p, errs } = await apri({ "membri/u1": MEMBRO("Marco", io), "profili/u1": PROF("Marco"), ...CATALOGO }); await p.goto(`${BASE}c/`); await p.waitForSelector(".mac"); const t = await testo(p);
  assert.equal(await p.locator(".targhe button").count(), lista.length); assert.equal(await p.locator(".mac").count(), quante); assert.equal(await p.locator(".ins h2").first().innerText(), prima); assert.match(t.replace(/\s+/g, " "), new RegExp(`Ciao Marco, hai ${fmt(io)} punti`));
  if (io >= 1000) assert.equal(await p.locator(".mac").first().locator(".targhe button").count(), lista.filter((x) => x.punti <= io).length);
  const pro = lista.filter((x) => x.punti > io).sort((a, c) => a.punti - c.punti || a.nome.localeCompare(c.nome))[0]; if (pro) { const x = await p.locator(".prossimo").innerText(); assert.match(x, new RegExp(`Ti mancano ${fmt(pro.punti - io)} punti`)); assert.doesNotMatch(x, /coltell/i); } else assert.equal(await p.locator(".prossimo").count(), 0);
  assert.doesNotMatch(t, /fish|omaggio|euro|€|undefined|null|NaN/i); assert.deepEqual(errs, []); await ctx.close();
}
ok("con 0, 100, 2.500, 7.000, 11.030, 99.100 e 2.000.000 di punti: tutti i premi ci sono una volta sola, nella macchina giusta");
{ // scorrere, aprire un premio, andare al conto e tornare allo stesso punto
  const { ctx, p, errs } = await apri({ "membri/u1": MEMBRO("Marco", 0, [{ key: K, punti: 2500, stato: "disponibile", emesso: now }]), "profili/u1": PROF("Marco"), ...CATALOGO, ...AVV }, { notifiche: "default" }); await p.goto(`${BASE}c/`); await p.waitForSelector(".mac"); await pronta(p); await foto(p, "2-premi");
  assert.match(await p.locator(".dono").innerText(), /10 gettoni in regalo/); await accessibile(p, "premi"); for (let i = 0, n = await p.locator(".mens").count(); i < n; i++) { await p.evaluate((k) => document.querySelectorAll(".mens")[k].scrollIntoView({ block: "center" }), i); await p.waitForFunction((k) => document.querySelectorAll(".mens")[k].classList.contains("acceso"), i, { timeout: 5000 }); }
  await p.waitForFunction(() => [...document.querySelectorAll(".mens img")].every((i) => i.complete && i.naturalWidth)); assert.equal(await p.locator(".mens:not(.acceso)").count(), 0); ok("scorrendo si accendono tutte le mensole e si vedono tutte le foto");
  if (FOTO) for (const [n, c] of [["3-oro", ".oro"], ["4-rosa", ".rosa"], ["5-rosso", ".rosso"], ["6-blu", ".blu"]]) { await p.evaluate((s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 40), c); await p.waitForTimeout(250); await foto(p, n); }
  const premio = p.locator(".targhe button", { hasText: "iPhone 17 Pro Max" }); await premio.scrollIntoViewIfNeeded(); await p.waitForTimeout(100); const y0 = await p.evaluate(() => scrollY); await premio.click(); await p.waitForSelector("dialog[open]"); assert.match(await p.locator("dialog").innerText(), /1\.489\.000 punti/); await p.waitForTimeout(200); await foto(p, "7-premio"); await accessibile(p, "scheda del premio");
  await p.click("[aria-label='Premio prima']"); assert.match(await p.locator("dialog").innerText(), /PlayStation 5/); await p.click("[aria-label='Premio dopo']"); await p.click("[aria-label='Premio dopo']"); assert.match(await p.locator("dialog").innerText(), /1\.000 punti/); await p.click("text=Torna ai premi"); await p.waitForFunction(() => !document.querySelector("dialog[open]")); assert.equal(await p.evaluate(() => scrollY), y0); ok("premio in grande: avanti, indietro, e si torna allo stesso punto");
  await premio.click(); await p.waitForSelector("dialog[open]"); await p.keyboard.press("Escape"); await p.waitForFunction(() => !document.querySelector("dialog[open]")); ok("il tasto indietro del telefono (Esc) chiude solo la scheda");
  await p.click(".barra button:has-text('Il mio conto')"); await p.waitForTimeout(150); const c = await testo(p); assert.match(c, /I tuoi buoni/); assert.match(c, /2\.500 punti/); assert.doesNotMatch(c, /I premi grossi/); assert.equal(await p.evaluate(() => scrollY), 0); await foto(p, "8-conto"); await accessibile(p, "conto");
  await p.click(".barra button:has-text('Premi')"); await p.waitForTimeout(100); assert.equal(await p.evaluate(() => scrollY), y0); ok("barra in basso: dal conto si torna ai premi dove si era"); assert.deepEqual(errs, []); await ctx.close();
}
{ // coupon da usare: si vede sopra i premi, un tocco e c'è il QR
  const { ctx, p, errs } = await apri({ "membri/u1": MEMBRO("Marco", 0, [{ key: K, punti: 100, stato: "disponibile", emesso: now }]), "profili/u1": PROF("Marco", true), ...CATALOGO, ...AVV, ...REGALO }, { notifiche: "granted" }); await p.goto(`${BASE}c/`); await p.waitForSelector(".dono"); await pronta(p); await foto(p, "9-regalo"); await p.click(".dono"); await p.waitForSelector(".qrc svg");
  const c = await testo(p); assert.ok(c.indexOf("10 gettoni in regalo") > c.indexOf("100 punti") && c.indexOf("10 gettoni in regalo") < c.indexOf("I tuoi buoni")); await foto(p, "10-coupon"); await accessibile(p, "coupon"); ok("regalo da ritirare: dai premi un tocco porta al QR");
  await p.goto("about:blank"); await p.goto(`${BASE}c/#conto`); await p.waitForSelector(".qrc svg"); assert.ok(await p.locator(".qrc").isVisible()); assert.ok(!p.url().includes("#conto")); ok("dalla notifica si arriva direttamente sul coupon"); assert.deepEqual(errs, []); await ctx.close();
}
{ // il buono si collega mentre il cliente sta già guardando i premi: niente salti
  const { ctx, p, D, errs } = await apri({ [`buoni/${K}`]: F({ punti: 2500, stato: "disponibile", emesso: 1, scade: null }), "profili/u1": PROF("Marco"), ...CATALOGO }); await p.goto(`${BASE}c/privacy.html`); await p.evaluate((k) => { localStorage.setItem("nd_c_key", k); localStorage.setItem("nd_c_key_ts", String(Date.now())); }, K);
  await p.goto(`${BASE}c/`); await p.waitForSelector("text=Iscrizione riuscita!"); assert.match((await testo(p)).replace(/\s+/g, " "), /Ciao Marco, hai 2\.500 punti/); await foto(p, "11-in-arrivo");
  await p.locator(".blu .targhe button").first().scrollIntoViewIfNeeded(); await p.locator(".blu .targhe button").first().click(); await p.waitForSelector("dialog[open]"); const y = await p.evaluate(() => scrollY); D.set("membri/u1", MEMBRO("Marco", 0, [{ key: K, punti: 2500, stato: "disponibile", emesso: 5 }]));
  await p.waitForFunction(() => !document.querySelector(".avvisi"), null, { timeout: 15000 }); assert.ok(await p.locator("dialog[open]").count()); assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) < 500); ok("il buono arriva mentre guarda un premio: la scheda resta aperta e la pagina non torna in cima"); assert.deepEqual(errs, []); await ctx.close();
}
{ // premi aggiunti a mano: con foto propria, senza foto, con nome lungo; nome cattivo; catalogo vuoto
  const px = "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", strani = { "catalogo/a": F({ nome: "Peluche delfino gigante azzurro in edizione limitata di Natale", punti: 5000, mini: px }), "catalogo/b": F({ nome: "<img src=x onerror=alert(1)>", punti: 7777, img: "non-esiste" }), "catalogo/c": F({ nome: "Precipitevolissimevolmente", punti: 5100 }) };
  let g = await apri({ "membri/u1": MEMBRO("Massimiliano Della Robbia", 123456), "profili/u1": PROF("Massimiliano Della Robbia"), ...strani }, { w: 320, hh: 568 }); await g.p.goto(`${BASE}c/`); await g.p.waitForSelector(".mac"); await pronta(g.p); assert.equal(await g.p.locator(".targhe button").count(), 3); assert.equal(await g.p.locator("img.cornice").count(), 1); assert.ok(await stretta(g.p)); assert.match(await testo(g.p), /<img src=x/); await foto(g.p, "12-stretto");
  const hai = await g.p.locator(".hai").boundingBox(), su = await g.p.locator(".su").nth(1).boundingBox(); assert.ok(hai.y + hai.height <= su.y + 6, `il saluto copre il premio in mezzo: ${JSON.stringify([hai, su])}`); await g.p.locator(".targhe button").first().click(); await g.p.waitForSelector("dialog[open]"); await foto(g.p, "13-stretto-scheda"); const te = await g.p.locator(".testo").boundingBox(), gi = await g.p.locator(".giu").boundingBox(); assert.ok(te.y + te.height <= gi.y + 2, `testo sopra i tasti: ${JSON.stringify([te, gi])}`); assert.deepEqual(g.errs, []); await g.ctx.close();
  g = await apri({ "membri/u1": MEMBRO("Marco", 100), "profili/u1": PROF("Marco") }); await g.p.goto(`${BASE}c/`); await g.p.waitForSelector("text=Il catalogo arriverà presto"); assert.deepEqual(g.errs, []); await g.ctx.close(); ok("premi senza foto, nomi lunghi o strani, telefono piccolo e catalogo vuoto: tutto in ordine");
}
for (const w of [320, 360, 430, 820, 1280]) { const { ctx, p, errs } = await apri({ "membri/u1": MEMBRO("Marco", 11030), "profili/u1": PROF("Marco"), ...CATALOGO }, { w }); await p.goto(`${BASE}c/`); await p.waitForSelector(".mac"); assert.ok(await stretta(p), "scorrimento orizzontale a " + w); await p.click(".barra button:has-text('Il mio conto')"); assert.ok(await stretta(p), "conto a " + w); await foto(p, `14-largo-${w}`); assert.deepEqual(errs, []); await ctx.close(); }
ok("da 320 a 1280 px: niente scorrimento orizzontale");
await b.close(); console.log("\nVETRINA OK");
