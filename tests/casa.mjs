// Tasto Home: in ogni schermata, sempre nello stesso punto, riporta all'inizio con UN tocco (richiesto dal papà di Riki il 30/12/2026).
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const _pw = createRequire(import.meta.url)("playwright"), chromium = process.env.BROWSER === "webkit" ? _pw.webkit : _pw.chromium;
const URL = "http://localhost:8765/"; const ok = (m) => console.log("✔", m);
const b = await chromium.launch();
for (const [nome, viewport] of [["tablet in verticale", { width: 800, height: 1220 }], ["telefono", { width: 390, height: 844 }]]) {
  const ctx = await b.newContext({ viewport, hasTouch: true }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const modal = async (vals) => { for (const [k, v] of Object.entries(vals)) await p.locator(`.modal [name=${k}]`).fill(String(v)); await p.click('.modal [data-x="1"]'); };
  await p.goto(URL); await p.fill("[name=pin]", "1234"); await p.fill("[name=pin2]", "1234"); await p.click("form button"); await p.click("[data-act=ackrec]"); await p.waitForSelector("text=Nuovo accumulo");
  assert.equal(await p.locator(".casa").count(), 0, "nella schermata iniziale il tasto Home non serve");
  let posto = null;
  const casa = async (dove) => {
    const t = p.locator(".top .casa"); assert.equal(await t.count(), 1, `${dove}: manca il tasto Home`);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); // in fondo alla pagina deve restare visibile
    const r = await p.evaluate(() => { const q = document.querySelector(".top .casa").getBoundingClientRect(); return { x: q.x, y: q.y, width: q.width, height: q.height }; }); assert.ok(r.y >= 0 && r.y + r.height <= viewport.height, `${dove}: Home non si vede in fondo alla pagina`);
    assert.ok(r.height >= 48 && r.width >= 48, `${dove}: Home troppo piccolo (${r.width}×${r.height})`);
    assert.ok(await p.evaluate(() => [...document.querySelectorAll(".top > *")].every((e) => e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().left >= 0)), `${dove}: la riga in alto non ci sta tutta`);
    posto ??= r.x; assert.ok(Math.abs(r.x - posto) < 1, `${dove}: Home ha cambiato posto`);
    await t.click(); await p.waitForSelector(".big:has-text('Nuovo accumulo')"); assert.equal(await p.locator(".casa").count(), 0, `${dove}: non è tornato all'inizio`);
  };
  for (const v of ["nuovo", "scan", "convalida", "clienti", "catalogo", "inventario", "storico", "guida", "assistente", "online", "impostazioni"]) { await p.click(`.big[data-go=${v}]`); await p.waitForSelector(".top"); await casa(v); }
  ok(`${nome}: Home in tutte le 11 schermate, stesso posto, un tocco`);
  await p.click(".big[data-go=clienti]"); await p.click("[data-go=cliente]"); await casa("cliente");
  await p.click(".big[data-go=clienti]"); await p.click("[data-go=cliente]"); await p.click("[data-act=addriq]"); await modal({ punti: 5000 }); await p.locator("[data-act=emetti]").click(); await p.click('.modal [data-x="1"]'); await p.waitForSelector(".qrbox");
  await casa("buono appena emesso"); ok(`${nome}: dal buono all'inizio con un tocco solo`);
  const cod = await p.evaluate(() => window.__g.data.vouchers.at(-1).codice);
  await p.click(".big[data-go=convalida]"); await p.fill("#code", "ND-AAAA-AAAA"); await p.click("[data-act=redeem]"); await p.waitForSelector(".err"); await p.waitForTimeout(300); await casa("codice sbagliato");
  assert.equal(await p.evaluate((c) => window.__g.voucherStatus(window.__g.data.vouchers.find((v) => v.codice === c)), cod), "disponibile", "tornare a Home non deve toccare il buono"); ok(`${nome}: tornare a Home non cambia i buoni`);
  await p.evaluate(async () => { const v = window.__g.data.vouchers.at(-1); await window.__g.redeemVoucher(v.codice); });
  assert.equal(await p.locator("text=‹ Indietro").count(), 0); await p.click(".big[data-go=clienti]"); assert.equal(await p.locator("text=‹ Indietro").count(), 1, "Indietro resta dov'era"); await casa("clienti");
  assert.deepEqual(errs, []); await ctx.close();
}
await b.close(); console.log("\nTASTO HOME: TUTTO A POSTO");
