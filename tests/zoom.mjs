// La pagina del gestionale non deve ingrandirsi: né col doppio tocco sul tastierino, né con due dita, né scrivendo in un campo.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const req = createRequire(import.meta.url), pw = req("playwright");
const ok = (m) => console.log("✔", m);
const b = await pw[process.env.BROWSER === "webkit" ? "webkit" : "chromium"].launch(); const p = await (await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();
await p.goto("http://localhost:8765/"); await p.fill("[name=pin]", "1234"); await p.fill("[name=pin2]", "1234"); await p.click("form button"); await p.click("[data-act=ackrec]"); await p.waitForSelector("text=Nuovo accumulo");
const liberi = () => p.evaluate(() => [...document.querySelectorAll("html,body,#app,#app *,.modal,.modal *")].filter((e) => getComputedStyle(e).touchAction !== "pan-x pan-y").map((e) => e.tagName + "." + e.className).slice(0, 5));
assert.deepEqual(await liberi(), [], "nella Home qualcosa può ancora ingrandire la pagina"); ok("Home: niente ingrandimento");
await p.click("[data-go=nuovo]"); await p.locator("[data-act=occasionale]").click().catch(async () => { await p.locator("text=occasionale").first().click(); });
await p.waitForSelector(".modal button"); assert.deepEqual(await liberi(), [], "nel tastierino dei punti la pagina può ancora ingrandirsi"); ok("tastierino dei punti: niente ingrandimento con tocchi veloci");
const piccoli = await p.evaluate(() => [...document.querySelectorAll("input,select,textarea")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.name || e.id));
assert.deepEqual(piccoli, [], "campi con scritta sotto 16px (l'iPad ingrandisce quando li tocchi)"); ok("campi di scrittura da almeno 16px");
const fermato = await p.evaluate(() => { const e = new Event("gesturestart", { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; });
assert.ok(fermato, "il gesto a due dita non è bloccato"); ok("gesto a due dita bloccato");
await b.close(); console.log("\nZOOM OK");
