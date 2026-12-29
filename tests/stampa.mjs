// Stampa del buono: PDF 62×100 mm per la Brother QL (src/etichetta.js) e "foglio normale" 150×55 mm.
// Senza stampante né iPad: la condivisione è simulata; si legge il PDF prodotto e si controlla misura, bordi e che il QR si legga ancora.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const req = createRequire(import.meta.url), motori = req("playwright"), MOTORE = process.env.BROWSER || "chromium";
const BASE = "http://localhost:8765/", ok = (m) => console.log("✔", m);
const b = await motori[MOTORE].launch(); const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, bypassCSP: true }); const p = await ctx.newPage();
const errori = []; p.on("pageerror", (e) => errori.push(e.message));
await p.addInitScript(() => {
  window.print = () => { window.__stampato = document.documentElement.dataset.stampa; };
  navigator.canShare = () => !window.__senzaCondivisione; navigator.share = async (d) => { window.__file = d.files[0]; if (window.__annulla) throw new DOMException("annullato", "AbortError"); };
});
await p.goto(BASE); await p.fill("[name=pin]", "1234"); await p.fill("[name=pin2]", "1234"); await p.click("form button"); await p.click("[data-act=ackrec]"); await p.waitForSelector("text=Nuovo accumulo");
const pronto = () => p.waitForFunction(() => document.querySelector("img.et")?.src.startsWith("data:image/png"));
const buono = (punti) => p.evaluate(async (n) => { const g = window.__g; const c = await g.addCustomer({ nome: "Prova " + n + "." }); const r = await g.addRiquadro({ customerId: c, punti: n, fish: 18 }); const v = await g.issueVoucher(r); return g.data.vouchers.find((x) => x.id === v).codice; }, punti);
const apri = async (punti) => { while (await p.locator("text=‹ Indietro").count()) await p.click("text=‹ Indietro >> nth=0"); await p.evaluate(() => { window.__file = null; }); await p.click("text=Punti e buoni"); await p.click(`.card:has-text('Prova ${punti}.') [data-go=cliente]`); await p.click("[data-go=buono] >> nth=0"); await pronto(); };
/** legge il PDF fatto da noi: misura del foglio e immagine a 1 bit; la raddrizza e prova a leggere il QR */
const leggi = async () => { await p.addScriptTag({ url: BASE + "src/vendor/jsQR.js" }); return p.evaluate(async () => {
  const u = new Uint8Array(await window.__file.arrayBuffer()), t = new TextDecoder("latin1").decode(u), [, w, h] = t.match(/MediaBox\[0 0 ([\d.]+) ([\d.]+)\]/).map(Number);
  const [, A, L] = t.match(/\/Width (\d+)\/Height (\d+)/).map(Number), i0 = t.indexOf("stream\n", t.indexOf("/Subtype/Image")) + 7, passo = Math.ceil(A / 8);
  const d = new Uint8ClampedArray(L * A * 4).fill(255); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let y = 0; y < L; y++) for (let x = 0; x < A; x++) if (!(u[i0 + y * passo + (x >> 3)] & (128 >> (x & 7)))) { const i = ((A - 1 - x) * L + y) * 4; d[i] = d[i + 1] = d[i + 2] = 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const xref = Number(t.match(/startxref\n(\d+)/)[1]);
  return { nome: window.__file.name, tipo: window.__file.type, mm: [w, h].map((v) => v / 72 * 25.4), bordi: [x0 / A * 62, x1 / A * 62, y0 / L * 100, y1 / L * 100], pagine: (t.match(/\/Type\/Page\//g) || []).length, xref: t.slice(xref, xref + 4), qr: window.jsQR(d, L, A)?.data || null };
}); };

for (const punti of [1, 5020, 124950]) {
  const codice = await buono(punti); await apri(punti);
  await p.click("[data-act=print]"); await p.waitForFunction(() => window.__file); const r = await leggi();
  assert.equal(r.tipo, "application/pdf"); assert.equal(r.nome, `buono-${codice}.pdf`); assert.equal(r.pagine, 1); assert.equal(r.xref, "xref");
  assert.ok(Math.abs(r.mm[0] - 62) < 0.1 && Math.abs(r.mm[1] - 100) < 0.1, `foglio ${r.mm}`);
  assert.ok(r.bordi[0] >= 1.8 && r.bordi[1] <= 60.2 && r.bordi[2] >= 1.8 && r.bordi[3] <= 98.2, `fuori dalla parte stampabile: ${r.bordi}`); assert.ok(r.bordi[1] - r.bordi[0] > 54 && r.bordi[3] - r.bordi[2] > 92, "l'etichetta non è piena");
  assert.ok(r.qr?.includes(codice), "QR non leggibile: " + r.qr); ok(`${punti} punti: foglio 62×100, piena (${(r.bordi[3] - r.bordi[2]).toFixed(0)}×${(r.bordi[1] - r.bordi[0]).toFixed(0)} mm), QR letto`);
}
// "Emetti e stampa": dal tastierino dei punti alla finestra di stampa con un tocco solo
const conta = () => p.evaluate(() => { const g = window.__g; return { r: g.data.riquadri.length, v: g.data.vouchers.length, tot: g.data.vouchers.reduce((n, v) => n + v.punti, 0) + g.data.riquadri.reduce((n, r) => n + r.residuo, 0) }; });
const veloce = async (cifra) => { while (await p.locator("text=‹ Indietro").count()) await p.click("text=‹ Indietro >> nth=0"); await p.evaluate(() => { window.__file = null; window.__stampato = null; }); await p.click(".big:has-text('Nuovo accumulo')"); await p.click("[data-act=addriq] >> nth=0"); await p.waitForSelector(".modal .kp"); assert.ok(await p.locator('.modal [data-x="2"]').isDisabled()); await p.click(`.modal [data-q="${cifra}"]`); await p.click('.modal [data-x="2"]'); await p.waitForSelector(".qrbox"); };
{
  const prima = await conta(); await veloce(500); await p.waitForFunction(() => window.__file); const r = await leggi(), dopo = await conta(), v = await p.evaluate(() => window.__g.data.vouchers.at(-1));
  assert.deepEqual(dopo, { r: prima.r + 1, v: prima.v + 1, tot: prima.tot + 500 }); assert.equal(v.punti, 500); assert.equal(v.stato, "disponibile"); assert.equal(v.customerId, null); assert.equal(r.nome, `buono-${v.codice}.pdf`); assert.ok(r.qr?.includes(v.codice)); ok("Emetti e stampa: un tocco, un solo buono da 500 punti, si apre la stampa del buono giusto");
  await p.evaluate(() => { window.__annulla = true; }); await veloce(200); await p.waitForFunction(() => window.__file); assert.equal(await p.evaluate(() => window.__stampato), null); assert.equal((await conta()).v, prima.v + 2); ok("Emetti e stampa: se si chiude la stampa il buono resta sullo schermo, senza rifarlo");
  await p.evaluate(() => { window.__annulla = false; window.__share = navigator.share; navigator.share = async () => { throw new DOMException("serve un tocco", "NotAllowedError"); }; }); await veloce(100); await p.waitForSelector("text=tocca «Stampa buono»"); assert.equal(await p.evaluate(() => window.__stampato), null); assert.equal((await conta()).v, prima.v + 3);
  await p.evaluate(() => { navigator.share = window.__share; }); await p.click("[data-act=print]"); await p.waitForFunction(() => window.__file); ok("Emetti e stampa: se l'iPad vuole un altro tocco, basta «Stampa buono» (nessun doppione)");
  await p.click("text=‹ Indietro >> nth=0"); await apri(5020);
}
await p.evaluate(() => { window.__annulla = true; window.__stampato = null; }); await p.click("[data-act=print]"); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => window.__stampato), null); ok("condivisione chiusa dall'operatore: non parte un'altra stampa");
await p.evaluate(() => { window.__senzaCondivisione = true; }); await p.click("[data-act=print]"); await p.waitForFunction(() => window.__stampato === "etichetta"); ok("senza condivisione: stampa la pagina con l'etichetta");
await p.click("[data-act=printnormale]"); await p.waitForFunction(() => window.__stampato === "normale"); ok("foglio normale: ancora disponibile");
if (MOTORE === "chromium") for (const [formato, w, h] of [["etichetta", 100, 62], ["normale", 150, 55]]) {
  await p.evaluate((f) => { document.documentElement.dataset.stampa = f; }, formato); const t = (await p.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1");
  const m = t.match(/MediaBox ?\[0 0 ([\d.]+) ([\d.]+)\]/); assert.ok(Math.abs(m[1] / 72 * 25.4 - w) < 1 && Math.abs(m[2] / 72 * 25.4 - h) < 1, `${formato}: ${m}`); assert.equal((t.match(/\/Type ?\/Page\b(?!s)/g) || []).length, 1, formato + ": deve essere una pagina"); ok(`pagina ${formato}: ${w}×${h} mm, una pagina`);
}
assert.deepEqual(errori, []); await b.close(); console.log("\nSTAMPA OK");
