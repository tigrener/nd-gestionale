// Catalogo visto dal cliente: le macchine al neon coi premi dentro e la scheda del premio in grande.
// Riceve solo nome, punti e foto (lo specchio online): qui non c'è nessun dato interno.
import { h, fmt } from "./base.js";

/** foto ritagliate in c/vetrina/ e altezza di ognuna sulla mensola (così le proporzioni fra i premi restano credibili) */
export const RITAGLI = {
  "portachiavi": 36, "figurine": 27, "braccialetto-da-donna": 35, "braccialetto-da-uomo": 35, "laser": 38, "torcia": 38, "mini-coltellino-svizzero": 33, "pupazzo-taglia-1": 35, "portachiavi-originale": 38, "occhiali-da-sole": 19,
  "cuffie-con-filo": 39, "pupazzo-taglia-3": 43, "coltellino-svizzero-grande": 38, "mini-umidificatore-per-la-casa": 34, "orologio-subacqueo": 36, "mini-cassa-bluetooth": 33, "cuffie-bluetooth": 40, "tagliacapelli-da-uomo": 40,
  "piastra-per-capelli-da-viaggio": 40, "umidificatore-per-la-casa": 40, "squishy-grande": 40, "pupazzo-grande": 45, "tostiera": 40, "frullatore-a-immersione": 40, "set-di-posate": 40, "tagliacapelli-professionale-da-uomo": 40,
  "piastra-per-capelli-grande-liscia": 40, "piastra-per-capelli-grande-per-ricci": 40, "action-cam": 40, "cassa-bluetooth": 40, "coltello-da-collezione": 17, "pentole": 20, "cassa-karaoke-con-2-microfoni": 40, "friggitrice-ad-aria": 40,
  "macchina-del-caffe-a-capsule": 40, "pupazzo-gigante": 47, "drone-con-telecamera": 22, "redmi-a7-pro": 40, "monitor": 40, "realme-note-70t": 40, "apple-airpods-4": 36, "redmi-17": 40, "realme-c100x": 40, "monopattino-elettrico": 44,
  "iphone-13-128-gb-ricondizionato": 42, "iphone-14-128-gb-ricondizionato": 42, "nintendo-switch-oled": 40, "pc-portatile": 34, "nintendo-switch-2": 20, "playstation-5-digital": 46, "iphone-17-pro-max": 42,
};
const ritaglio = (k) => Object.hasOwn(RITAGLI, k || "");
/** foto del premio: ritagliata se c'è, altrimenti quella messa dalla giostra (in cornice), altrimenti un pacco regalo */
const foto = (p, attrs = {}) => {
  const mini = !ritaglio(p.img) && /^data:image\/(jpeg|webp);base64,/.test(p.mini || "");
  return h("img", { src: ritaglio(p.img) ? `vetrina/${p.img}.webp` : mini ? p.mini : "vetrina/regalo.webp", alt: "", class: mini ? "cornice" : "", ...attrs });
};
export const nomePremio = (n) => n.replace(/ ?\(solo maggiorenni\)/i, "").replace(/taglia (\d)/, "taglia\u00a0$1");
const adulti = (p) => /maggiorenni/i.test(p.nome);

const FASCE = [["oro", "I primi premi", 2500], ["rosa", "I prossimi", 6000], ["viola", "Per la casa e per te", 9000], ["rosso", "Si gioca forte", 20000], ["blu", "I premi grossi", Infinity]];
/** divide i premi nelle macchine: prima quelli che il cliente può già prendere (dal più grande), poi gli altri per fasce. Le macchine vuote non si vedono. */
export function macchine(premi, io) {
  const ord = [...premi].sort((a, b) => a.punti - b.punti || a.nome.localeCompare(b.nome)), tuoi = ord.filter((p) => p.punti <= io), resto = ord.filter((p) => p.punti > io), out = [];
  if (tuoi.length) out.push({ colore: "oro", titolo: "Puoi prenderli oggi", sotto: `Con i tuoi ${fmt(io)} punti`, premi: tuoi.reverse() });
  let da = 0;
  for (const [colore, titolo, fino] of FASCE) {
    if (colore === "oro" && tuoi.length) continue; // quelli rimasti sotto i 2.500 vanno fra "I prossimi"
    const l = resto.filter((p) => p.punti > da && p.punti <= fino); da = fino; if (!l.length) continue;
    const a = l[0].punti, z = l.at(-1).punti;
    out.push({ colore, titolo, sotto: a === z ? `${fmt(a)} punti` : fino === Infinity ? `Da ${fmt(a)} punti in su` : `Da ${fmt(a)} a ${fmt(z)} punti`, premi: l });
  }
  return out;
}
/** quanti premi per mensola: 2, ogni tanto 3 nella prima macchina, mai uno da solo se si può evitare */
export function mensole(quanti, prima, ultima) {
  const righe = []; let k = quanti;
  while (k > 0) { let n = prima && righe.length % 2 === 1 ? 3 : 2; if (k === 3 && !ultima) n = 3; if (k === 4) n = 2; n = Math.min(n, k); righe.push(n); k -= n; }
  return righe;
}

/** dieci lampadine: quanta strada ha già fatto il cliente verso quel premio */
const luci = (io, punti) => { const q = Math.min(10, Math.floor(10 * io / punti)); return h("span", { class: "luci", role: "img", "aria-label": `Hai il ${Math.min(100, Math.floor(100 * io / punti))} per cento dei punti` }, ...Array.from({ length: 10 }, (_, i) => h("i", { class: i < q ? "on" : "" }))); };

// ---------- scheda del premio in grande ----------
const passa = (f) => (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches ? document.startViewTransition(f).finished.catch(() => {}) : f());
let scheda = null;
function apri(elenco, colori, io, i, da) {
  if (!scheda) { scheda = h("dialog", { tabindex: "-1", autofocus: "", "aria-label": "Premio" }); document.body.append(scheda); scheda.addEventListener("cancel", (e) => { e.preventDefault(); chiudi(); }); }
  const d = scheda, chiudi = () => passa(() => { if (d.open) d.close(); d.replaceChildren(); });
  const riempi = (n) => {
    const x = (n + elenco.length) % elenco.length, p = elenco[x], manca = p.punti - io; d.className = colori[x];
    d.replaceChildren(h("div", { class: "tubo" }), h("div", { class: "grande" }, foto(p)),
      h("div", { class: "testo" }, h("h2", {}, nomePremio(p.nome)), h("div", { class: "n" }, fmt(p.punti), " ", h("small", {}, "punti")), io / p.punti >= 0.1 ? luci(io, p.punti) : "",
        h("p", {}, manca <= 0 ? "Hai già i punti. Chiedi in cassa se c'è." : p.punti <= 20000 || io / p.punti >= 0.1 ? `Ti mancano ${fmt(manca)} punti` : "Uno dei premi più grossi"), adulti(p) ? h("p", {}, "Solo maggiorenni") : ""),
      h("div", { class: "giu" }, h("button", { type: "button", "aria-label": "Premio prima", onclick: () => riempi(x - 1) }, "‹"), h("button", { type: "button", onclick: chiudi }, "Torna ai premi"), h("button", { type: "button", "aria-label": "Premio dopo", onclick: () => riempi(x + 1) }, "›")));
  };
  if (da) da.style.viewTransitionName = "premio";
  passa(() => { if (da) da.style.viewTransitionName = ""; riempi(i); if (!d.open) d.showModal(); d.focus(); });
}
/** se si lascia il conto (uscita, errore) la scheda non deve restare aperta sopra */
export const chiudiScheda = () => { if (scheda?.open) { scheda.close(); scheda.replaceChildren(); } };

// ---------- ingresso della giostra (in cima alle pagine) ----------
const POSTI = [[27.9, 31.6], [50, 35], [72.1, 31.2]]; // i tre piedistalli della foto
/** testo = elementi da scrivere sotto l'arco; sopra = tre foto sui piedistalli: [nome del file, larghezza, premio da aprire] */
export const palco = (testo, sopra, extra = []) => h("div", { class: "palco" }, h("img", { class: "logo", src: "vetrina/logo.webp", alt: "Night and Day Claudi", width: "200", height: "200" }), h("p", { class: "hai" }, ...testo),
  ...sopra.map(([k, w, tocco], i) => { const style = `left:${POSTI[i][0]}%;bottom:${POSTI[i][1]}%;width:${w}%`, im = { src: `vetrina/${k}.webp`, alt: "" }; return tocco ? h("button", { type: "button", class: "su", style, "aria-label": tocco.nome, onclick: (e) => tocco.apri(e.currentTarget.firstChild) }, h("img", im)) : h("img", { class: "su", style, ...im }); }), ...extra);

// ---------- catalogo ----------
/** testo = saluto sotto l'arco; io = punti del cliente (null = non ancora noti); avvisi = elementi fra l'ingresso e i premi */
export function catalogo({ premi, io, testo, avvisi = [], accendi = false }) {
  const miei = io || 0, gruppi = macchine(premi, miei), elenco = gruppi.flatMap((g) => g.premi), colori = gruppi.flatMap((g) => g.premi.map(() => g.colore));
  // nella scheda grande avanti e indietro seguono i punti, non l'ordine delle macchine
  const ordine = elenco.map((p, i) => [p, colori[i]]).sort(([a], [b]) => a.punti - b.punti || a.nome.localeCompare(b.nome)), L = ordine.map((x) => x[0]), C = ordine.map((x) => x[1]);
  const tocca = (p, da) => apri(L, C, miei, L.indexOf(p), da);
  const vetrina = (k, w, riserva) => { const p = L.find((x) => x.img === k); return p ? [k === "playstation-5-digital" ? "ps5-torre" : k, w, { nome: nomePremio(p.nome), apri: (im) => tocca(p, im) }] : riserva; };
  const pro = L.find((p) => p.punti > miei && !adulti(p)) || L.find((p) => p.punti > miei), radice = h("div", {});
  const mensola = (lista) => {
    const n = lista.length, imgs = lista.map((p) => foto(p, { loading: "lazy" }));
    return h("section", { class: "mens" },
      h("div", { class: "scena" }, ...lista.map((p, k) => h("button", { type: "button", class: "pr", tabindex: "-1", "aria-label": nomePremio(p.nome), style: `left:${7 + (k + 0.5) * 86 / n}%;width:${n === 1 ? 66 : n === 3 ? 27 : 41}%;height:${Math.round((RITAGLI[ritaglio(p.img) ? p.img : ""] || 38) * (n === 1 ? 1.05 : n === 3 ? 0.86 : 1) * 100 / 75)}%`, onclick: () => tocca(p, imgs[k]) }, imgs[k]))),
      h("div", { class: "targhe" }, ...lista.map((p, k) => h("button", { type: "button", onclick: () => tocca(p, imgs[k]) }, h("b", {}, fmt(p.punti)), nomePremio(p.nome), adulti(p) ? h("small", {}, "solo maggiorenni") : ""))),
      h("div", { class: "notte" }));
  };
  radice.append(palco(testo, [vetrina("nintendo-switch-oled", 14.5, ["pupazzo-taglia-1", 16.5]), vetrina("playstation-5-digital", 8.6, ["regalo", 15]), vetrina("iphone-17-pro-max", 17.5, ["cuffie-bluetooth", 15])], accendi ? [h("div", { class: "buio" })] : []), ...avvisi);
  if (pro && io != null) radice.append(h("button", { type: "button", class: "prossimo", onclick: (e) => tocca(pro, e.currentTarget.querySelector("img")) }, h("span", {}, miei >= L[0].punti ? "Il prossimo premio" : "Il primo premio", h("strong", {}, nomePremio(pro.nome)), h("span", { class: "manca" }, `Ti mancano ${fmt(pro.punti - miei)} punti`), luci(miei, pro.punti)), foto(pro)));
  if (!L.length) { radice.append(h("p", { class: "avviso" }, "Il catalogo arriverà presto.")); return radice; }
  radice.append(h("p", { class: "avviso" }, h("b", {}, "Chiedi sempre in cassa prima di scegliere."), " Alcuni premi possono essere finiti e arrivano spesso delle novità. Le foto sono indicative: modello e colore possono cambiare."));
  gruppi.forEach((g, x) => { let i = 0; radice.append(h("div", { class: `mac ${g.colore}` }, h("div", { class: "ins" }, h("h2", {}, g.titolo), h("p", {}, g.sotto)), ...mensole(g.premi.length, x === 0, x === gruppi.length - 1).map((n) => mensola(g.premi.slice(i, (i += n)))))); });
  radice.append(h("p", { class: "fine" }, "I premi si ritirano di persona in giostra."));
  // le mensole si accendono quando ci si arriva scorrendo
  const o = new IntersectionObserver((e) => e.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("acceso"); o.unobserve(x.target); } }), { threshold: 0.35 }); radice.querySelectorAll(".mens").forEach((x) => o.observe(x));
  return radice;
}
