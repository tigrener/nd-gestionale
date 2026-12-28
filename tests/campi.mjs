// Quello che si sta scrivendo non deve sparire quando lo schermo si aggiorna da solo (fine di un controllo, altra finestra, sincronizzazione).
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const _pw = createRequire(import.meta.url)("playwright"), engine = process.env.BROWSER === "webkit" ? _pw.webkit : _pw.chromium;
const BASE = "http://localhost:8765/", ok = (m) => console.log("✔", m), URL_PROVA = "https://script.google.com/macros/s/PROVA/exec", CODICE = "CODICE-DI-PROVA-1234567";
const b = await engine.launch(), ctx = await b.newContext({ viewport: { width: 820, height: 1180 }, serviceWorkers: "block" });
await ctx.route(/script\.google\.com/, (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: '{"ok":true}' }));
const p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(BASE); await p.fill("[name=pin]", "1234"); await p.fill("[name=pin2]", "1234"); await p.click("form button"); await p.click("[data-act=ackrec]"); await p.waitForSelector("text=Nuovo accumulo");
const daSolo = async () => { await p.evaluate(() => { document.querySelector("#app").firstElementChild.dataset.vecchio = "1"; const c = new BroadcastChannel("nd-gestionale"); c.postMessage(1); setTimeout(() => c.close(), 200); }); await p.waitForTimeout(500); return p.evaluate(() => !document.querySelector("[data-vecchio]")); };

// 1) senza niente di scritto lo schermo si aggiorna da solo, come prima
assert.equal(await daSolo(), true); ok("se nessuno scrive, lo schermo si aggiorna da solo");
// 2) si scrive subito, appena aperte le impostazioni (i controlli in corso finiscono dopo)
for (let i = 0; i < 6; i++) {
  await p.evaluate(({ u, c }) => { [...document.querySelectorAll("#app *")].find((x) => x.children.length === 0 && x.textContent.trim() === "Impostazioni").click(); const f = document.querySelector("form[data-form=cloud]"); f.url.value = u; f.token.value = c; }, { u: URL_PROVA, c: CODICE });
  await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => { const f = document.querySelector("form[data-form=cloud]"); return [f.url.value, f.token.value]; }), [URL_PROVA, CODICE], "campi svuotati all'apertura"); if (i < 5) await p.click("text=‹ Indietro");
}
ok("impostazioni: indirizzo e codice restano, anche scritti appena si apre la schermata");
// 3) arriva un aggiornamento da un'altra finestra mentre i campi sono scritti
await p.evaluate(() => document.activeElement?.blur()); await daSolo(); assert.equal(await p.inputValue("form[data-form=cloud] [name=token]"), CODICE); ok("un aggiornamento da un'altra finestra non svuota i campi");
// 4) dito nel campo ancora vuoto: la tastiera non deve chiudersi
await p.click("text=‹ Indietro"); await p.click("text=Impostazioni"); await p.waitForTimeout(400); await p.click("form[data-form=cloud] [name=url]"); await daSolo(); assert.equal(await p.evaluate(() => document.activeElement?.name), "url"); ok("il campo toccato resta attivo");
// 5) si salva e funziona
await p.fill("form[data-form=cloud] [name=url]", URL_PROVA); await p.fill("form[data-form=cloud] [name=token]", CODICE); await p.click("form[data-form=cloud] button.pri"); await p.waitForSelector("text=Collegamento riuscito"); await p.waitForSelector("text=Drive automatico attivo"); ok("salvataggio riuscito e schermo aggiornato");
assert.deepEqual(errs, []); ok("nessun errore nella pagina"); await b.close(); console.log("\nCAMPI OK");
