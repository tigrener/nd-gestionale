// Buono per la Brother QL (nastro da 62 mm): un'etichetta 100×62 mm in orizzontale, piena, solo nero.
// Perché un PDF e non la pagina: quando Safari stampa una pagina sull'iPad aggiunge margini larghi, indirizzo e data. Un PDF della misura giusta no.
// Il foglio del PDF è in verticale (62×100, come il nastro) con il buono già girato di lato: nella finestra di stampa non c'è niente da scegliere.
export const LUNGO = 100, LARGO = 62; // mm
const PPM = 300 / 25.4; // la stampante ha 300 punti per pollice

/** carattere più grande possibile (fino a max mm) perché il testo stia nella larghezza data */
function adatta(c, testo, stile, famiglia, max, larghezza) {
  let mm = max;
  for (; mm > 1.6; mm -= 0.1) { c.font = `${stile} ${mm * PPM}px ${famiglia}`; if (c.measureText(testo).width <= larghezza * PPM) break; }
  return mm;
}
/** divide un testo in righe che stanno nella larghezza (mm) con il carattere già impostato */
function aCapo(c, testo, larghezza) {
  const righe = []; let r = "";
  for (const p of String(testo).split(/\s+/).filter(Boolean)) { const t = r ? r + " " + p : p; if (r && c.measureText(t).width > larghezza * PPM) { righe.push(r); r = p; } else r = t; }
  if (r) righe.push(r); return righe;
}

/** b = { punti, lettere, codice, righe: [testi in fondo], qr: { n, scuro(r, c) } } → canvas orizzontale in puro bianco e nero */
export function disegna(b, logo) {
  const cv = document.createElement("canvas"); cv.width = Math.round(LUNGO * PPM); cv.height = Math.round(LARGO * PPM);
  const c = cv.getContext("2d", { willReadFrequently: true }), X = (mm) => Math.round(mm * PPM);
  const SERIF = 'Georgia, "Times New Roman", serif', SANS = "Arial, Helvetica, sans-serif", MONO = "ui-monospace, Menlo, Consolas, monospace";
  c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = c.strokeStyle = "#000"; c.textBaseline = "alphabetic";
  const cornice = (x, y, w, h, r, s) => { c.lineWidth = Math.max(1, X(s)); c.beginPath(); c.roundRect(X(x), X(y), X(w), X(h), X(r)); c.stroke(); };
  const scrivi = (t, x, y, allinea = "center") => { c.textAlign = allinea; c.fillText(t, X(x), X(y)); };
  cornice(3, 3, 94, 56, 2, 0.6); cornice(4.1, 4.1, 91.8, 53.8, 1.4, 0.25);

  // QR: moduli di punti interi, così i bordi restano netti
  const m = Math.floor(X(34) / (b.qr.n + 2)), lato = m * b.qr.n, qx = X(92.6) - lato, qy = X(7.6); // bianco intorno: serve per leggerlo in fretta
  for (let r = 0; r < b.qr.n; r++) for (let k = 0; k < b.qr.n; k++) if (b.qr.scuro(r, k)) c.fillRect(qx + k * m, qy + r * m, m, m);
  const qmm = lato / PPM, centroQr = 92.6 - qmm / 2, sinistra = 92.6 - qmm - 3.4; // sinistra = fin dove arriva la parte di sinistra
  adatta(c, b.codice, "bold", MONO, 5, qmm); scrivi(b.codice, centroQr, 7.6 + qmm + 6);

  // logo e nome
  const lh = 20.5, lw = lh * logo.naturalWidth / logo.naturalHeight; c.drawImage(logo, X(6), X(6), X(lw), X(lh));
  const nx = 6 + lw + 1.2, nl = sinistra - nx, nc = nx + nl / 2;
  const nome = adatta(c, "AND DAY", "bold", SERIF, 9.5, nl); scrivi("NIGHT", nc, 6 + nome * 0.85); scrivi("AND DAY", nc, 6 + nome * 1.85);
  adatta(c, "di Berto e Riki Claudi", "italic bold", SERIF, 3.6, nl); scrivi("di Berto e Riki Claudi", nc, 25.2);

  // punti
  const by = 28.2, bh = 16.6, bw = sinistra - 6; cornice(6, by, bw, bh, 1.4, 0.5);
  const np = adatta(c, b.punti, "bold", SANS, 11.5, bw - 17); const w = c.measureText(b.punti).width / PPM; c.font = `bold ${4.2 * PPM}px ${SANS}`; const wp = c.measureText("PUNTI").width / PPM;
  const px = 6 + (bw - w - 1.6 - wp) / 2, py = by + 10.6; scrivi("PUNTI", px + w + 1.6, py, "left"); c.font = `bold ${np * PPM}px ${SANS}`; scrivi(b.punti, px, py, "left");
  adatta(c, b.lettere, "italic", SERIF, 3.2, bw - 3); scrivi(b.lettere, 6 + bw / 2, by + 14.8);

  // scritte in fondo: il carattere si stringe finché ci stanno tutte
  const alto = 46.6, spazio = 9.4; let righe = [], mm = 3.2;
  for (; mm >= 1.8; mm -= 0.1) { c.font = `bold ${mm * PPM}px ${SANS}`; righe = b.righe.filter(Boolean).flatMap((t) => aCapo(c, t, 86)); if (righe.length * mm * 1.18 <= spazio) break; }
  const inizio = alto + (spazio - righe.length * mm * 1.18) / 2 + mm * 0.85; righe.forEach((t, i) => scrivi(t, 50, inizio + i * mm * 1.18));
  biancoNero(c, cv.width, cv.height, { x: X(6), y: X(6), w: X(lw), h: X(lh) }); return cv;
}

/** solo nero o bianco: i grigi del logo diventano puntini (Floyd–Steinberg), il resto è netto. Così il nastro nero/rosso non lo colora di rosso. */
function biancoNero(c, W, H, logo) {
  const im = c.getImageData(0, 0, W, H), d = im.data, g = new Float32Array(W * H);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, v = g[i] < 128 ? 0 : 255;
    if (x > logo.x && x < logo.x + logo.w - 1 && y >= logo.y && y < logo.y + logo.h - 1) { const e = g[i] - v; g[i + 1] += e * 7 / 16; g[i + W - 1] += e * 3 / 16; g[i + W] += e * 5 / 16; g[i + W + 1] += e / 16; }
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  c.putImageData(im, 0, 0);
}

/** stesso disegno girato di lato, come lo vuole la testina: righe da 696 punti (87 byte, 1 = nero). Si tolgono i bordi bianchi che la Brother non stampa */
export function righeBrother(cv) {
  const L = cv.width, A = cv.height, d = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, L, A).data;
  const PUNTI = 696, lato = (A - PUNTI) >> 1, testa = 30, alto = L - 2 * testa, o = new Uint8Array(PUNTI / 8 * alto);
  for (let y = 0; y < alto; y++) for (let x = 0; x < PUNTI; x++) if (d[((A - 1 - x - lato) * L + y + testa) * 4] < 128) o[y * PUNTI / 8 + (x >> 3)] |= 128 >> (x & 7);
  return o;
}

/** PDF di una pagina 62×100 mm con il buono girato di lato, a 1 bit (nessuna libreria, nessuna perdita) */
export function pdf(cv) {
  const L = cv.width, A = cv.height, d = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, L, A).data;
  const passo = Math.ceil(A / 8), bit = new Uint8Array(passo * L); // girata: larga A, alta L
  for (let y = 0; y < L; y++) for (let x = 0; x < A; x++) if (d[((A - 1 - x) * L + y) * 4] > 127) bit[y * passo + (x >> 3)] |= 128 >> (x & 7);
  const pt = (mm) => (mm * 72 / 25.4).toFixed(2), W = pt(LARGO), H = pt(LUNGO), enc = new TextEncoder(), parti = [], posizioni = []; let lungo = 0;
  const metti = (x) => { const u = typeof x === "string" ? enc.encode(x) : x; parti.push(u); lungo += u.length; };
  const oggetto = (n, testa, corpo) => { posizioni[n] = lungo; metti(`${n} 0 obj\n${testa}\n`); if (corpo) { metti("stream\n"); metti(corpo); metti("\nendstream\n"); } metti("endobj\n"); };
  const disegno = enc.encode(`q ${W} 0 0 ${H} 0 0 cm /I Do Q`);
  metti("%PDF-1.4\n");
  oggetto(1, "<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>");
  oggetto(2, "<</Type/Pages/Kids[3 0 R]/Count 1>>");
  oggetto(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents 4 0 R/Resources<</XObject<</I 5 0 R>>>>>>`);
  oggetto(4, `<</Length ${disegno.length}>>`, disegno);
  oggetto(5, `<</Type/XObject/Subtype/Image/Width ${A}/Height ${L}/ColorSpace/DeviceGray/BitsPerComponent 1/Length ${bit.length}>>`, bit);
  const xref = lungo; metti(`xref\n0 6\n0000000000 65535 f \n${posizioni.slice(1).map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parti, { type: "application/pdf" });
}
