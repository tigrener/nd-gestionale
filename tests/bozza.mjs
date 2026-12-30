// Prova: catalogo pronto coi 51 premi + pezzi mai contati + importazione di un elenco + bozze.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const _pw = createRequire(import.meta.url)("playwright"), devices = _pw.devices, chromium = process.env.BROWSER === "webkit" ? _pw.webkit : _pw.chromium; // BROWSER=webkit → motore di Safari
const URL = "http://localhost:8765/"; const ok = (m) => console.log("✔", m);
const b = await chromium.launch(); const ctx = await b.newContext({ ...devices["iPad (gen 7)"] }); const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const modal = async (vals) => { for (const [k, v] of Object.entries(vals)) await p.locator(`.modal [name=${k}]`).fill(String(v)); await p.click('.modal [data-x="1"]'); };
await p.goto(URL); await p.fill("[name=pin]", "1234"); await p.fill("[name=pin2]", "1234"); await p.click("form button"); await p.click("[data-act=ackrec]"); await p.waitForSelector("text=Nuovo accumulo");
await p.click("text=Catalogo premi"); await p.waitForSelector("text=Il catalogo è vuoto"); await p.waitForSelector("[data-act=loadcatalog]"); ok("catalogo vuoto + proposta del catalogo pronto");
await p.click("[data-act=loadcatalog]"); await p.waitForSelector(".pz", { timeout: 20000 }); assert.equal(await p.locator(".pz").count(), 51); assert.equal(await p.locator(".pz img").count(), 51); ok("51 premi caricati, tutti con la foto");
assert.equal(await p.locator("[data-act=loadcatalog]").count(), 0); ok("il pulsante sparisce dopo l'uso");
// chi ha già caricato i 44 premi (come il Samsung dal 30/12): si propongono solo quelli nuovi, e quelli archiviati o rinominati non tornano
{ const c2 = await b.newContext({ ...devices["iPad (gen 7)"], serviceWorkers: "block" }), q = await c2.newPage(); const nuovi = ["redmi-a7-pro", "monitor", "realme-note-70t", "redmi-17", "realme-c100x", "pc-portatile", "iphone-17-pro-max"];
  await q.route("**/c/premi/lista.json", async (r) => { const j = await (await r.fetch()).json(); await r.fulfill({ json: j.filter((x) => !nuovi.includes(x.img)) }); }); await q.goto(URL); await q.fill("[name=pin]", "1234"); await q.fill("[name=pin2]", "1234"); await q.click("form button"); await q.click("[data-act=ackrec]"); await q.click("text=Catalogo premi"); await q.click("[data-act=loadcatalog]"); await q.waitForFunction(() => document.querySelectorAll(".pz").length === 44, null, { timeout: 20000 });
  assert.match(await q.textContent("#app"), /7 premi nuovi/); await q.unroute("**/c/premi/lista.json"); await q.click('.pz:has-text("Torcia")'); await q.click("[data-act=archprize]"); const sì = q.locator('.modal:not(.sheetbg) [data-x="1"]'); if (await sì.count()) await sì.click(); await q.waitForFunction(() => document.querySelectorAll(".pgrid .pz").length === 43); if (await q.locator("[data-act=closesheet]").count()) await q.click("[data-act=closesheet]");
  await q.click("[data-act=loadcatalog]"); await q.waitForFunction(() => document.querySelectorAll(".pgrid .pz").length === 50, null, { timeout: 20000 }); assert.equal(await q.locator("[data-act=loadcatalog]").count(), 0); assert.equal(await q.locator('.pz:has-text("Torcia")').count(), 0); assert.match(await q.textContent('.pz:has-text("iPhone 17 Pro Max")'), /1\.489\.000/); ok("già caricati i 44: si aggiungono solo i 7 nuovi, e un premio archiviato non ritorna"); await c2.close(); }
assert.ok((await p.locator(".pz .ps").allTextContents()).every((x) => x === "Pezzi da contare")); assert.equal(await p.locator(".sold").count(), 0); assert.match(await p.textContent('.pz:has-text("PlayStation 5")'), /600\.000/); ok("punti giusti, nessun premio risulta esaurito"); await p.screenshot({ path: "/tmp/nd-bozza.png" });
// pezzi mai contati: si consegna lo stesso
await p.click('.pz:has-text("Torcia")'); await p.click("[data-act=deliver]"); await p.click('.modal:not(.sheetbg) [data-x="1"]'); await p.waitForSelector(".sheet td:has-text('Consegna')"); await p.waitForSelector('.sheet .tag:has-text("Pezzi da contare")'); ok("consegna senza aver contato i pezzi");
await p.click("[data-act=closesheet]"); await p.click("text=‹ Indietro"); await p.click("text=Inventario");
const riga = p.locator('.card:has(b:text-is("Torcia"))'); await riga.locator("[data-act=stockcount]").click(); await modal({ q: 2 }); await p.waitForFunction(() => [...document.querySelectorAll(".card")].some((c) => c.querySelector("b")?.textContent === "Torcia" && c.querySelector(".tag")?.textContent === "2")); assert.equal(await riga.locator("[data-act=stockcount]").count(), 0); ok("conteggio dall'Inventario: 2 pezzi");
await p.click("text=‹ Indietro"); await p.click("text=Catalogo premi");
// importazione di un elenco scritto
await p.click("[data-act=importtext]"); await p.locator(".modal [name=t]").fill("Peluche delfino; 10.000; 5; Peluche\nBorraccia fantasia;3000;8\nPoco; 10; -2\nCuffie wired");
await p.click('.modal [data-x="1"]'); await p.waitForSelector(".modal:has-text('Importazione fatta')"); const msg = await p.textContent(".modal"); assert.match(msg, /3 premi aggiunti/); assert.match(msg, /Righe da correggere: 3/); ok("elenco scritto: 3 aggiunti, riga 3 (pezzi -2) segnalata");
await p.click('.modal [data-x="1"]');
await p.click("[data-k=stato][data-v=tutti]"); await p.fill("#cq", "peluche"); assert.equal(await p.locator(".pz").count(), 1); assert.match(await p.textContent(".pz"), /10\.000/); assert.match(await p.textContent(".pz"), /5 disponibili/); ok("'Peluche delfino; 10.000; 5' → 10.000 punti, 5 disponibili");
await p.fill("#cq", "");
// inventario non sporcato dalle bozze
await p.click("text=‹ Indietro"); await p.click("text=Inventario"); await p.waitForSelector("text=Storico movimenti");
const low = await p.locator(".grid .card").nth(1).textContent(); assert.match(low, /^\s*1\D/); ok("da riordinare: solo 1 (il premio con 2 pezzi); i premi da contare e le bozze non fanno falso allarme");
const inv = await p.locator("#app").innerText(); assert.doesNotMatch(inv, /(^|\s)0 punti/); assert.match(inv, /punti da inserire/); ok("inventario: le bozze dicono 'punti da inserire', non '0 punti'");
// dopo ricarica restano
await p.reload(); await p.click("[data-act=pickuser]"); for (const d of "1234") await p.click(`[data-act=digit][data-d="${d}"]`); await p.click("[data-act=digit][data-d=OK]");
await p.click("text=Catalogo premi"); await p.waitForSelector(".pz img"); assert.ok((await p.locator(".pz").count()) >= 47); ok("dopo la ricarica il catalogo c'è ancora, con le foto");
assert.ok(!(await p.content()).includes("€")); ok("nessun euro in tutto il catalogo");
assert.deepEqual(errs, []); ok("nessun errore nella console"); await b.close(); console.log("\nBOZZA OK");
