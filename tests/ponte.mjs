// Stampa diretta dal Samsung: gestionale vero (con la CSP vera) → stampa-samsung/ponte.py vero → stampante FINTA sulla porta di rete.
// Si controlla: un tocco = un buono = una sola etichetta, QR leggibile dai punti ricevuti, ripiego sulla stampa normale, porte chiuse agli altri siti.
import { createRequire } from "node:module"; import assert from "node:assert/strict"; import net from "node:net"; import http from "node:http"; import { spawn } from "node:child_process"; import fs from "node:fs";
if (process.env.BROWSER === "webkit") { console.log("La stampa diretta è solo per Chrome sul Samsung: su Safari resta spenta"); process.exit(0); }
const { chromium } = createRequire(import.meta.url)("playwright"), BASE = "http://localhost:8765/", ok = (m) => console.log("✔", m);
const arrivati = []; let guasta = false;
const finta = net.createServer((s) => { const p = []; s.on("error", () => {}); if (guasta) { s.once("data", () => s.resetAndDestroy()); return; } s.on("data", (d) => p.push(d)); s.on("end", () => { const b = Buffer.concat(p); if (b.length) arrivati.push(b); }); });
await new Promise((r) => finta.listen(0, "127.0.0.1", r)); const porta = finta.address().port;
let py; const accendi = async () => { py = spawn(process.env.PYTHON || "python", ["-u", "stampa-samsung/ponte.py"], { env: { ...process.env, ND_SITO: "http://localhost:8765", ND_STAMPANTE: "127.0.0.1:" + porta } }); await new Promise((r, no) => { py.stdout.on("data", (d) => /ACCESA/.test(d) && r()); py.on("exit", () => no(new Error("il ponte non parte"))); }); py.removeAllListeners("exit"); };
const spegni = () => new Promise((r) => { py.once("exit", r); py.kill(); });
await accendi();
const chiama = (o = {}, corpo) => new Promise((r, no) => { const q = http.request({ host: "127.0.0.1", port: 9110, path: "/stampa", method: "POST", ...o, headers: { Origin: "http://localhost:8765", ...o.headers } }, (x) => { x.resume(); r(x.statusCode); }); q.on("error", no); q.end(corpo); });
const b = await chromium.launch();
try {
  // porte chiuse
  const riga = Buffer.alloc(87), id = { "X-Richiesta": "prova-123456" };
  assert.equal(await chiama({ headers: { ...id, Origin: "https://altro.example" } }, riga), 403); assert.equal(await chiama({ headers: { ...id, Host: "altro.example:9110" } }, riga), 403);
  assert.equal(await chiama({ headers: id }, Buffer.alloc(88)), 400); assert.equal(await chiama({ headers: id }, Buffer.alloc(87 * 1501)), 400); assert.equal(arrivati.length, 0); ok("altri siti e dati sbagliati: rifiutati, niente alla stampante");
  assert.equal(await chiama({ headers: id }, riga), 200); assert.equal(await chiama({ headers: id }, riga), 200); await new Promise((r) => setTimeout(r, 200)); assert.equal(arrivati.length, 1); arrivati.length = 0; ok("stessa richiesta due volte: una sola etichetta");

  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 }, serviceWorkers: "block" }); await ctx.grantPermissions(["local-network-access"], { origin: "http://localhost:8765" }).catch(() => {});
  const p = await ctx.newPage(), errori = []; p.setDefaultTimeout(10000); p.on("pageerror", (e) => errori.push(e.message)); p.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errori.push(m.text()); });
  await p.addInitScript(() => { window.__cond = 0; navigator.canShare = () => true; navigator.share = async () => { window.__cond++; }; window.print = () => { window.__stampato = 1; }; });
  await p.goto(BASE); await p.fill("[name=pin]", "1234"); await p.fill("[name=pin2]", "1234"); await p.click("form button"); await p.click("[data-act=ackrec]"); await p.waitForSelector("text=Nuovo accumulo");
  const casa = async () => { while (await p.locator("text=‹ Indietro").count()) await p.click("text=‹ Indietro >> nth=0"); };
  const emetti = async (n) => { await casa(); await p.click(".big:has-text('Nuovo accumulo')"); await p.click("[data-act=addriq] >> nth=0"); await p.click(`.modal [data-q="${n}"]`); await p.click('.modal [data-x="2"]'); await p.waitForSelector(".qrbox"); };
  const cond = () => p.evaluate(() => window.__cond), buoni = () => p.evaluate(() => window.__g.data.vouchers.length), msg = (t) => p.waitForSelector(`#toast.show:has-text("${t}")`);
  await emetti(100); await p.waitForFunction(() => window.__cond === 1); assert.equal(arrivati.length, 0); ok("spenta di partenza: si stampa come sempre");
  await casa(); await p.click("text=Impostazioni"); await p.click("[data-act=ponteprova]"); await msg("Stampante trovata"); assert.ok(await p.locator("[data-act=pontespegni]").count()); ok("prova e accendi dalle Impostazioni");

  await emetti(500); await msg("Buono mandato alla stampante"); await p.waitForTimeout(200); assert.equal(arrivati.length, 1); assert.equal(await cond(), 1); assert.equal(await buoni(), 2);
  // legge i punti ricevuti dalla stampante e ricostruisce il buono
  const u = arrivati[0]; assert.deepEqual([...u.subarray(0, 4)], [0x1b, 0x69, 0x61, 1]); const i0 = u.indexOf(Buffer.from([0x77, 1, 90])), alto = u.readUInt32LE(u.indexOf(Buffer.from([0x1b, 0x69, 0x7a])) + 7); assert.equal(u.length, i0 + alto * 186 + 1); assert.equal(u.at(-1), 0x1a);
  await p.addScriptTag({ url: BASE + "src/vendor/jsQR.js" });
  const letto = await p.evaluate(({ dati, alto }) => { const u = Uint8Array.from(atob(dati), (c) => c.charCodeAt(0)), W = 720, d = new Uint8ClampedArray(alto * W * 4).fill(255); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < alto; y++) for (let x = 0; x < W; x++) if (u[y * 186 + 3 + (x >> 3)] & (128 >> (x & 7))) { const s = W - 1 - x; /* la testina scrive da destra */ const i = ((W - 1 - s) * alto + y) * 4; d[i] = d[i + 1] = d[i + 2] = 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const c = document.createElement("canvas"); c.width = alto; c.height = W; c.getContext("2d").putImageData(new ImageData(d, alto, W), 0, 0); return { qr: window.jsQR(d, alto, W, { inversionAttempts: "dontInvert" })?.data, x0, x1, y0, y1, png: c.toDataURL() }; }, { dati: u.subarray(i0).toString("base64"), alto });
  if (process.env.FOTO) fs.writeFileSync(process.env.FOTO, Buffer.from(letto.png.split(",")[1], "base64"));
  const codice = await p.evaluate(() => window.__g.data.vouchers.at(-1).codice); assert.ok(letto.qr?.includes(codice), "QR: " + letto.qr);
  assert.ok(letto.x0 > 12 && letto.x1 < 707 && letto.y0 >= 0 && letto.y1 < alto && letto.x1 - letto.x0 > 640, JSON.stringify({ ...letto, png: 0 })); ok("Emetti e stampa: un tocco, un'etichetta intera con il QR giusto, nessuna finestra");
  await p.waitForTimeout(100); await p.evaluate(() => { const t = document.querySelector("[data-act=print]"); t.click(); t.click(); }); await msg("Buono mandato"); await p.waitForTimeout(300); assert.equal(arrivati.length, 2); assert.equal(await buoni(), 2); ok("doppio tocco su Stampa buono: una sola ristampa, nessun buono in più");

  guasta = true; await emetti(200); await msg("Guarda la stampante"); assert.equal(await cond(), 1); assert.equal(await buoni(), 3); guasta = false; ok("collegamento caduto a metà: dice di guardare la stampante, non ristampa da solo");
  await new Promise((r) => finta.close(r)); await emetti(200); await p.waitForFunction(() => window.__cond === 2); assert.equal(await buoni(), 4); ok("stampante spenta: si apre la stampa normale");
  await spegni(); await emetti(100); await p.waitForFunction(() => window.__cond === 3); assert.equal(await buoni(), 5); ok("Termux chiuso: si apre la stampa normale");
  await casa(); await p.click("text=Impostazioni"); await p.click("[data-act=ponteprova]"); await msg("Termux non risponde"); await p.click("[data-act=pontespegni]"); await msg("si stampa come prima"); await emetti(100); await p.waitForFunction(() => window.__cond === 4); ok("spegnere: si torna alla stampa normale");
  assert.deepEqual(errori, []); console.log("\nSTAMPA DIRETTA OK");
} finally { await b.close(); py.kill(); finta.close(); }
