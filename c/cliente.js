// Pagina del cliente. Solo lettura dei propri dati: i punti si modificano SOLO dall'iPad della giostra.
import CONFIG from "./config.js";
import qrcode from "../src/vendor/qrcode.mjs";
import { couponUrl, dalGiornoDopo } from "../src/link.js";
import { deb64u } from "../src/push.js";
import { h, fmt } from "./base.js";
import { catalogo, palco, chiudiScheda } from "./catalogo.js";
const CFG = window.__ND_CFG || CONFIG; // window.__ND_CFG: solo per le prove automatiche
const FS = () => `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(CFG.projectId)}/databases/(default)/documents`;
const KEY = () => encodeURIComponent(CFG.apiKey);
const LS = localStorage, app = document.getElementById("app");

// ---------- utilità ----------
let schermata = 0; // cambia a ogni schermata: ferma i controlli automatici di quella prima
const show = (...nodes) => { schermata++; chiudiScheda(); app.replaceChildren(testa(), h("div", { class: "foglio" }, ...nodes)); window.scrollTo(0, 0); }; // schermata semplice: logo e schede
const scena = (...nodes) => { schermata++; chiudiScheda(); app.replaceChildren(...nodes); window.scrollTo(0, 0); }; // schermata con l'ingresso della giostra
const testa = () => h("div", { class: "testa" }, h("img", { src: "vetrina/logo.webp", alt: "Night and Day Claudi", width: "104", height: "104" }));
const quanti = (n) => h("span", { class: fmt(n).length > 8 ? "punti lungo" : "punti" }, h("b", {}, fmt(n)), " punti");
const chiama = (nome, dopo = "") => { let n = String(nome).trim(); if (n.length > 12) n = n.split(" ")[0]; if (n.length > 14) n = n.slice(0, 13) + "…"; return h("span", { class: n.length > 9 ? "lungo" : "" }, n + dopo); }; // nel saluto basta il primo nome; quelli lunghi si scrivono più piccoli
const ora = (ts) => new Date(ts).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" });
const giorno = (ts) => new Date(ts).toLocaleDateString("it-IT", { day: "numeric", month: "long" });
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const norm = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export async function voucherKey(codice) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(norm(codice))); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join(""); }
class Errore extends Error { constructor(code, motivo = "") { super(motivo); this.code = code; this.motivo = motivo; } }
const MSG = { rete: "Non c'è connessione a Internet. Riprova tra poco.", quota: "Il servizio è momentaneamente non disponibile. Riprova più tardi.", permesso: "Non hai il permesso di vedere questa pagina. Prova a entrare di nuovo.", altro: "Qualcosa non ha funzionato. Riprova tra poco." };
const msg = (e) => MSG[e?.code] || MSG.altro;

// ---------- telefono ----------
const APERTA = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; // aperta dall'icona sulla Home
const IPHONE = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const CARTELLA = location.pathname.replace(/[^/]*$/, "");
const biscotto = (v, sec) => { document.cookie = `nd_passa=${v}; path=${CARTELLA}; max-age=${sec}; samesite=strict${location.protocol === "https:" ? "; secure" : ""}`; };

// ---------- valori Firestore ----------
const enc = (v) => typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v } : Number.isInteger(v) ? { integerValue: String(v) } : { nullValue: null };
const dec = (v) => { if (!v) return null; if ("stringValue" in v) return v.stringValue; if ("integerValue" in v) return Number(v.integerValue); if ("booleanValue" in v) return v.booleanValue; if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec); if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])); return null; };
const docOut = (d) => Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, dec(x)]));
async function call(url, init = {}) {
  let r; const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 15000);
  try { r = await fetch(url, { ...init, signal: ac.signal }); } catch { throw new Errore("rete"); } finally { clearTimeout(t); }
  if (r.ok) return r;
  if (r.status === 429) throw new Errore("quota");
  if (r.status === 401 || r.status === 403) throw new Errore("permesso");
  const motivo = String((await r.json().catch(() => null))?.error?.message || "").split(" ")[0]; // es. ADMIN_ONLY_OPERATION, EMAIL_EXISTS
  throw new Errore(r.status === 404 ? "nontrovato" : r.status === 409 ? "esiste" : /QUOTA|TOO_MANY/.test(motivo) ? "quota" : "altro", motivo);
}

// ---------- sessione (solo nel telefono del cliente) ----------
const sess = () => json(LS.getItem("nd_c_sess"));
const setSess = (s) => s ? LS.setItem("nd_c_sess", JSON.stringify(s)) : LS.removeItem("nd_c_sess");
async function token() {
  const s = sess(); if (!s) return null;
  if (Date.now() < s.exp) return s.idToken;
  const r = await call(`https://securetoken.googleapis.com/v1/token?key=${KEY()}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(s.refreshToken)}` });
  const j = await r.json(); const n = { ...s, idToken: j.id_token, refreshToken: j.refresh_token || s.refreshToken, exp: Date.now() + (Number(j.expires_in || 3600) - 60) * 1000 }; setSess(n); return n.idToken;
}
const headers = async () => ({ Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" });
async function getDoc(path, auth = true) { try { const r = await call(`${FS()}/${path}${auth ? "" : "?key=" + KEY()}`, auth ? { headers: await headers() } : {}); return docOut(await r.json()); } catch (e) { if (e.code === "nontrovato") return null; throw e; } }
async function listDocs(col) { const r = await call(`${FS()}/${col}?pageSize=300`, { headers: await headers() }); const j = await r.json(); return (j.documents || []).map((d) => ({ id: d.name.split("/").pop(), ...docOut(d) })); }
/** il profilo con la data vera di iscrizione, scritta dal servizio (ts cambia a ogni scelta) */
async function getProf(uid) { try { const j = await (await call(`${FS()}/profili/${uid}`, { headers: await headers() })).json(), p = docOut(j); return { ...p, nato: Date.parse(j.createTime) || p.ts }; } catch (e) { if (e.code === "nontrovato") return null; throw e; } }
/** da quando si può ritirare il regalo: con un buono subito (0), senza buono dal giorno dopo l'iscrizione. Chi decide davvero è il tablet in cassa */
const regaloDal = (nato, conBuono) => { const d = conBuono ? 0 : dalGiornoDopo(nato); return d > Date.now() ? d : 0; };
const toFields = (o) => JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)])) });
async function putDoc(path, o) { await call(`${FS()}/${path}`, { method: "PATCH", headers: await headers(), body: toFields(o) }); }
async function createDoc(col, id, o) { await call(`${FS()}/${col}?documentId=${encodeURIComponent(id)}`, { method: "POST", headers: await headers(), body: toFields(o) }); }
async function delDoc(path) { await call(`${FS()}/${path}`, { method: "DELETE", headers: await headers() }); }

// ---------- testi ----------
const STATO = { disponibile: ["Valido", "v"], utilizzato: ["Già utilizzato", "u"], annullato: ["Annullato", "x"], scaduto: ["Scaduto", "x"] };
const tag = (st) => { const [t, c] = STATO[st] || [st, ""]; return h("span", { class: "tag " + c }, t); };
function riparti() { setSess(null); for (const k of ["nd_c_pend", "nd_c_key", "nd_c_key_ts", "nd_c_salva"]) LS.removeItem(k); location.href = location.pathname + location.hash; }
// errore normale: messaggio. Errore di permesso: spesso l'accesso salvato non vale più (conto cancellato): serve un modo per ripartire
const errBox = (e) => (e?.code === "permesso" ? h("div", {}, h("div", { class: "err", role: "alert" }, msg(e)), h("button", { class: "sec", onclick: riparti }, "Esci e riprova")) : h("div", { class: "err", role: "alert" }, msg(e)));

// ---------- schermate ----------
function nonAttivo() { show(h("div", { class: "card" }, h("h1", {}, "Servizio non ancora attivo"), h("p", {}, "L'area clienti sarà disponibile a breve. Intanto, vieni a trovarci in giostra!"))); }

async function vBuono(code) {
  show(h("p", {}, "Controllo il buono…"));
  let key, b, imp; try { key = await voucherKey(code); [b, imp] = await Promise.all([getDoc(`buoni/${key}`, false), sess() ? null : getDoc("impostazioni/avvisi", false).catch(() => null)]); } catch (e) { return show(errBox(e), h("button", { onclick: () => vBuono(code) }, "Riprova")); }
  if (b?.stato === "disponibile" && !sess()) return vIscrizione(key, "", { punti: b.punti, regalo: imp?.regalo });
  const kids = [];
  if (!b) kids.push(h("div", { class: "card" }, h("h1", {}, "Buono non riconosciuto"), h("p", {}, "Controlla di aver inquadrato il QR giusto. Se il problema resta, chiedi aiuto in giostra.")));
  else {
    kids.push(h("div", { class: "card" }, h("h1", {}, "Il tuo buono"), quanti(b.punti), h("p", {}, tag(b.stato)),
      b.stato === "disponibile" ? h("p", { class: "mut" }, "Per usarlo, portalo in giostra: i premi si ritirano sempre di persona.") : h("p", { class: "mut" }, "Questo buono non si può più usare.")));
  }
  const s = sess();
  if (b && s) kids.push(h("div", { class: "card" }, h("h2", {}, "Collega questo buono al tuo conto"), h("button", { onclick: () => collega(key) }, "Collega al mio conto")));
  else if (b) kids.push(h("div", { class: "card" }, h("h2", {}, "Diventa nostro cliente"), h("p", {}, "Iscriviti gratis: vedrai punti, buoni e premi sempre sul tuo telefono."), h("button", { onclick: () => vIscrizione(key) }, "Iscriviti")));
  kids.push(s ? h("button", { class: "sec", onclick: () => vConto() }, "Vai al mio conto") : h("button", { class: "sec", onclick: () => vEntra() }, "Ho già un conto: entra"));
  show(...kids);
}

/** QR generico (cartello in giostra): ci si iscrive anche senza un buono */
async function vIscriviti() { show(h("p", {}, "Un attimo…")); const imp = await getDoc("impostazioni/avvisi", false).catch(() => null); vIscrizione("", "", { regalo: imp?.regalo }); }
/** iscrizione veloce: nome, email (obbligatoria) e si è dentro, senza aspettare messaggi. L'email si conferma dopo; subito dopo c'è il passo delle notifiche */
function vIscrizione(key, nome = "", buono = null) {
  const conPunti = buono?.punti != null, dal = regaloDal(Date.now(), conPunti);
  const sicura = sess()?.email || ""; // chi arriva dal link dell'email l'ha già confermata: non la richiedo
  const f = h("form", { class: "modulo", novalidate: "" }, h("h1", {}, "Iscriviti e scopri tutto"),
    h("label", { for: "n" }, "Il tuo nome"), h("input", { id: "n", type: "text", autocomplete: "name", value: nome }),
    ...(sicura ? [] : [h("label", { for: "e" }, "La tua email"), h("input", { id: "e", type: "email", autocomplete: "email", inputmode: "email" })]),
    h("label", { class: "chk" }, h("input", { id: "c1", type: "checkbox" }), h("span", {}, "Accetto di creare il mio conto e che nome ed email siano trattati come spiegato nell'", h("a", { href: "privacy.html" }, "informativa"), ".")),
    h("label", { class: "chk" }, h("input", { id: "c2", type: "checkbox" }), h("span", {}, "Voglio le offerte anche via email. Facoltativo.")),
    h("div", { id: "m" }), h("button", { type: "submit", class: "b" }, "Entra e guarda i premi"), buono?.regalo ? h("p", { class: "mut" }, dal ? `*Il regalo (${buono.regalo}) è per chi attiva le notifiche: lo ritiri in giostra dal ${giorno(dal)}. Hai già un buono? Inquadra il suo QR e il regalo vale subito.` : `*Il regalo (${buono.regalo}) arriva appena attivi le notifiche.`) : "");
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const m = f.querySelector("#m"), n = f.querySelector("#n").value.trim().slice(0, 80), tasto = f.querySelector("button[type=submit]");
    const bad = (x) => { m.replaceChildren(h("div", { class: "err", role: "alert" }, x)); m.scrollIntoView({ block: "center" }); };
    const email = sicura || f.querySelector("#e").value.trim(), offerte = f.querySelector("#c2").checked;
    if (!n) return bad("Scrivi il tuo nome."); if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 120) return bad("Controlla l'email: sembra incompleta.");
    if (!f.querySelector("#c1").checked) return bad("Per creare il conto serve la spunta su «Accetto».");
    if (tasto.disabled) return; tasto.disabled = true; m.replaceChildren(h("p", {}, "Creo il tuo conto…"));
    try {
      if (!sess() && !(await contoVeloce())) return vIscrizioneEmail(key, n, email);
      const s = sess(), prof = { nome: n, email, consensoConto: true, consensoOfferte: !!sicura && offerte, ts: Date.now() }; // le offerte partono solo verso email confermate
      await putDoc(`profili/${s.uid}`, prof); if (key) await collega(key, prof, true);
      if (offerte && !sicura) await chiediConferma(email, true).catch(() => {}); // se oggi le email sono finite si conferma dopo, dal conto
      prof.dal = regaloDal(prof.ts, !!key); vNotifiche(prof);
    } catch (e) { tasto.disabled = false; m.replaceChildren(errBox(e)); }
  });
  const testo = conPunti ? ["Hai ", quanti(buono.punti), h("small", {}, "nel tuo buono valido")] : [h("strong", {}, buono ? "Scopri tutti i premi!" : "Ci siamo quasi!")];
  scena(h("div", { class: "alto" }, palco(testo, [["gettoni", 15.5], ["iphone-17-pro-max", 17], ["regalo", 16.5]])),
    h("div", { class: "tre" }, ...(buono?.regalo ? [h("div", {}, h("b", {}, buono.regalo), dal ? "in regalo, da domani*" : "in regalo, subito*")] : []), h("div", {}, h("b", {}, "Tutti i premi"), "fino all'iPhone 17"), h("div", {}, h("b", {}, "Offerte speciali"), "per i nostri clienti")),
    f, sicura ? "" : h("div", { class: "foglio" }, h("button", { class: "filo", onclick: () => vEntra() }, "Ho già un conto: entra")));
}
/** passo subito dopo l'iscrizione: le notifiche. Chi non può o non vuole va al suo conto (il consenso deve restare libero) */
async function vNotifiche(prof) {
  show(h("p", {}, "Un attimo…"));
  const imp = await getDoc("impostazioni/avvisi", false).catch(() => null), chiuse = "Notification" in window && Notification.permission === "denied";
  const passo = chiuse ? null : await cardNotifiche(prof, imp, true).catch(() => null); if (!passo) return vConto("premi");
  scena(palco([h("strong", {}, "Sei dentro, ", chiama(prof.nome, "!"))], [["pupazzo-taglia-1", 16.5], ["gettoni", 14], ["cuffie-bluetooth", 15]]), passo, h("div", { class: "foglio" }, h("button", { class: "filo", onclick: () => vConto("premi") }, "Dopo, fammi vedere i premi")));
}
async function chiediConferma(email, offerte) { await inviaLink(email, "", true); LS.setItem("nd_c_salva", JSON.stringify({ email, offerte })); }
/** crea il conto senza aspettare l'email. false = in Firebase l'accesso anonimo è spento: si passa all'iscrizione con l'email */
async function contoVeloce() {
  try {
    const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY()}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }) });
    const j = await r.json(); setSess({ uid: j.localId, email: "", idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + (Number(j.expiresIn || 3600) - 60) * 1000 }); return true;
  } catch (e) { if (/ADMIN_ONLY_OPERATION|OPERATION_NOT_ALLOWED/.test(e.motivo)) return false; throw e; }
}
/** conferma l'email del conto veloce: stesso conto, stessi punti, ma si può ritrovare da un altro telefono */
function vSalva(prof, perOfferte = false) {
  const f = h("form", { class: "card", novalidate: "" }, h("h1", {}, perOfferte ? "Offerte via email" : "Conferma la tua email"),
    h("p", {}, perOfferte ? "Per mandarti coupon e offerte dobbiamo confermare la tua email. Puoi cambiare idea in ogni momento." : "Controlla che sia giusta: se cambi telefono, con questa ritrovi i tuoi punti."),
    h("label", { for: "e" }, "La tua email"), h("input", { id: "e", type: "email", autocomplete: "email", inputmode: "email", value: prof?.email || "" }),
    perOfferte ? "" : h("label", { class: "chk" }, h("input", { id: "c2", type: "checkbox" }), h("span", {}, "Voglio ricevere via email offerte e coupon. (Facoltativo)")),
    h("div", { id: "m" }), h("button", { type: "submit" }, "Invia il link di conferma"));
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const m = f.querySelector("#m"), e = f.querySelector("#e").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) return m.replaceChildren(h("div", { class: "err", role: "alert" }, "Controlla l'email: sembra incompleta."));
    try {
      await chiediConferma(e, perOfferte || f.querySelector("#c2").checked);
      show(h("div", { class: "card" }, h("h1", {}, "Controlla la tua email"), h("p", {}, `Ti abbiamo scritto a ${e}. Apri il messaggio su questo telefono e tocca il link: il conto è salvo.`), h("p", { class: "mut" }, "Non lo vedi? Guarda anche in Spam o Posta indesiderata.")),
        h("div", { class: "card" }, incollaLink("Il link si apre da un'altra parte?")), h("button", { class: "sec", onclick: () => vConto() }, "Torna al mio conto"));
    } catch (er) { m.replaceChildren(er?.code === "quota" ? h("div", { class: "err", role: "alert" }, "Per oggi abbiamo finito le email: riprova domani. Intanto il tuo conto funziona lo stesso.") : errBox(er)); }
  });
  show(f, h("button", { class: "sec", onclick: () => vConto() }, "Non ora"));
}
/** ritorno dal link di "Conferma la tua email" */
async function salvaConto(oob) {
  const s = sess(), d = json(LS.getItem("nd_c_salva")); history.replaceState(null, "", location.pathname);
  if (s?.email) return vConto(); // già fatto (link toccato due volte)
  if (!s || !d) return show(h("div", { class: "card" }, h("h1", {}, "Apri il link dove hai il conto"), h("p", {}, "Questo è un altro telefono o un altro browser: qui il tuo conto non c'è."), h("p", {}, "Torna alla pagina del tuo conto. Nell'email tieni premuto il link, scegli Copia e incollalo lì.")), ...(s ? [h("button", { onclick: () => vConto() }, "Vai al conto")] : []));
  show(h("p", {}, "Salvo il tuo conto…"));
  const indietro = h("button", { onclick: () => vConto() }, "Torna al mio conto");
  try {
    const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithEmailLink?key=${KEY()}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: d.email, oobCode: oob, idToken: await token() }) });
    const j = await r.json(); if (j.localId !== s.uid) throw new Errore("altro", "EMAIL_EXISTS"); // mai passare a un altro conto senza dirlo
    setSess({ uid: j.localId, email: d.email, idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + (Number(j.expiresIn || 3600) - 60) * 1000 });
  } catch (e) { return show(h("div", { class: "err", role: "alert" }, /EMAIL_EXISTS|CREDENTIAL|FEDERATED/.test(e.motivo) ? "Questa email ha già un altro conto. Usa un'altra email, oppure chiedi aiuto in giostra." : e.motivo ? "Il link è scaduto o già usato. Chiedine uno nuovo." : msg(e)), indietro); }
  LS.setItem("nd_c_email", d.email);
  try { const p = await getDoc(`profili/${s.uid}`); await salvaScelte({ ...p, email: d.email }, !!(d.offerte || p.consensoOfferte), !!p.consensoNotifiche); LS.removeItem("nd_c_salva"); vConto(); }
  catch (e) { show(errBox(e), indietro); }
}
/** strada di riserva, con l'email da confermare subito */
function vIscrizioneEmail(key, nome = "", email = "") {
  const f = h("form", { class: "card", novalidate: "" }, h("h1", {}, "Iscriviti"),
    h("label", { for: "n" }, "Il tuo nome"), h("input", { id: "n", type: "text", autocomplete: "name", value: nome }),
    h("label", { for: "e" }, "La tua email"), h("input", { id: "e", type: "email", autocomplete: "email", inputmode: "email", value: email }),
    h("label", { class: "chk" }, h("input", { id: "c1", type: "checkbox" }), h("span", {}, "Accetto di creare il mio conto e che i miei dati (nome ed email) siano trattati come spiegato nell'", h("a", { href: "privacy.html" }, "informativa"), ". (Obbligatorio)")),
    h("label", { class: "chk" }, h("input", { id: "c2", type: "checkbox" }), h("span", {}, "Voglio ricevere via email offerte e coupon. (Facoltativo: puoi dire no e usare lo stesso il conto)")),
    h("div", { id: "m" }), h("button", { type: "submit" }, "Invia il link di conferma"));
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const m = f.querySelector("#m"), n = f.querySelector("#n").value.trim(), e = f.querySelector("#e").value.trim();
    const bad = (t) => { m.replaceChildren(h("div", { class: "err", role: "alert" }, t)); };
    if (!n) return bad("Scrivi il tuo nome."); if (!/^\S+@\S+\.\S+$/.test(e)) return bad("Controlla l'email: sembra incompleta.");
    if (!f.querySelector("#c1").checked) return bad("Per creare il conto serve la spunta su «Accetto».");
    const pend = { nome: n, email: e, consensoOfferte: f.querySelector("#c2").checked, key };
    try { await inviaLink(e, key); LS.setItem("nd_c_pend", JSON.stringify(pend)); LS.setItem("nd_c_email", e); show(h("div", { class: "card" }, h("h1", {}, "Controlla la tua email"), h("p", {}, `Ti abbiamo scritto a ${e}. Apri il messaggio e tocca il link: tornerai qui con il conto pronto.`), h("p", { class: "mut" }, "Non lo vedi? Guarda anche in Spam o Posta indesiderata."))); }
    catch (er) { m.replaceChildren(errBox(er)); }
  });
  show(f);
}
function vEntra() {
  const f = h("form", { class: "modulo", novalidate: "" }, h("h1", {}, "Entra nel tuo conto"), h("p", { class: "mut" }, "Niente password: ti mandiamo un link via email."),
    h("label", { for: "e" }, "La tua email"), h("input", { id: "e", type: "email", autocomplete: "email", inputmode: "email", value: LS.getItem("nd_c_email") || "" }), h("div", { id: "m" }), h("button", { type: "submit", class: "b" }, "Invia il link"),
    ...(APERTA() ? [incollaLink()] : []), h("button", { type: "button", class: "filo", onclick: () => vIscriviti() }, "Non ho un conto: iscriviti"));
  f.addEventListener("submit", async (ev) => { ev.preventDefault(); const e = f.querySelector("#e").value.trim(), m = f.querySelector("#m");
    if (!/^\S+@\S+\.\S+$/.test(e)) return m.replaceChildren(h("div", { class: "err", role: "alert" }, "Controlla l'email: sembra incompleta."));
    try { await inviaLink(e, ""); LS.setItem("nd_c_email", e); show(h("div", { class: "card" }, h("h1", {}, "Controlla la tua email"), h("p", {}, "Apri il messaggio e tocca il link per entrare."))); } catch (er) { m.replaceChildren(errBox(er)); } });
  scena(h("div", { class: "alto" }, palco([h("strong", {}, "Che bello rivederti!")], [["pupazzo-taglia-1", 16.5], ["regalo", 15], ["cuffie-bluetooth", 15]])), f);
}
/** dall'icona sulla Home il link dell'email si aprirebbe in Safari: qui si può incollare */
function incollaLink(titolo = "Hai già ricevuto l'email?") {
  const i = h("input", { id: "l", type: "text", autocapitalize: "off", autocomplete: "off" }), m = h("div", {});
  return h("div", {}, h("label", { for: "l" }, titolo), h("p", { class: "mut" }, "Tieni premuto il link nell'email, scegli Copia e incollalo qui."), i, m,
    h("button", { type: "button", class: "sec", onclick: () => { let q = null; try { q = new URL(i.value.trim()).searchParams; if (!q.get("oobCode") && q.get("link")) q = new URL(q.get("link")).searchParams; } catch { /* non è un link */ }
      if (!q?.get("oobCode")) return m.replaceChildren(h("div", { class: "err", role: "alert" }, "Questo non sembra il link dell'email.")); if (sess()) return salvaConto(q.get("oobCode")); rientro(q.get("oobCode"), ""); } }, sess() ? "Salva con il link" : "Entra con il link"));
}
async function inviaLink(email, key, salva = false) {
  const url = location.origin + location.pathname + (salva ? "?s=1" : key ? `?b=${key}` : "");
  await call(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${KEY()}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestType: "EMAIL_SIGNIN", email, continueUrl: url, canHandleCodeInApp: true }) });
}

async function rientro(oob, key) {
  const email = LS.getItem("nd_c_email");
  if (!email) { // link aperto su un telefono diverso: chiedo di riscrivere l'email
    const f = h("form", { class: "card", novalidate: "" }, h("h1", {}, "Conferma la tua email"), h("p", {}, "Per sicurezza, riscrivi l'email con cui ti sei iscritto."), h("label", { for: "e" }, "La tua email"), h("input", { id: "e", type: "email", inputmode: "email" }), h("div", { id: "m" }), h("button", { type: "submit" }, "Conferma"));
    f.addEventListener("submit", (ev) => { ev.preventDefault(); const e = f.querySelector("#e").value.trim(); if (!/^\S+@\S+\.\S+$/.test(e)) return f.querySelector("#m").replaceChildren(h("div", { class: "err", role: "alert" }, "Controlla l'email.")); LS.setItem("nd_c_email", e); rientro(oob, key); });
    return show(f);
  }
  show(h("p", {}, "Ti sto facendo entrare…"));
  try {
    const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithEmailLink?key=${KEY()}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, oobCode: oob }) });
    const j = await r.json(); setSess({ uid: j.localId, email: j.email || email, idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + (Number(j.expiresIn || 3600) - 60) * 1000 });
  } catch (e) { LS.removeItem("nd_c_email"); return show(errBox(e), h("p", {}, "Il link potrebbe essere scaduto o già usato. Chiedine uno nuovo."), h("button", { onclick: () => vEntra() }, "Nuovo link")); }
  history.replaceState(null, "", location.pathname); // tolgo il codice dall'indirizzo
  const pend = json(LS.getItem("nd_c_pend")); const s = sess();
  try {
    const prof = await getDoc(`profili/${s.uid}`);
    if (!prof) {
      if (!pend) return vIscrizione(key || ""); // email già confermata: basta il nome, niente seconda email
      await putDoc(`profili/${s.uid}`, { nome: pend.nome, email: pend.email, consensoConto: true, consensoOfferte: pend.consensoOfferte, ts: Date.now() });
    }
    const k = pend?.key || key; if (k) await collega(k, pend || prof, true);
    LS.removeItem("nd_c_pend"); vConto();
  } catch (e) { show(errBox(e), h("button", { onclick: () => location.reload() }, "Riprova")); }
}
async function collega(key, dati, silenzioso) {
  LS.setItem("nd_c_key", key); LS.setItem("nd_c_key_ts", String(Date.now())); // ricordo quale buono ho chiesto di collegare (per mostrare un eventuale rifiuto)
  try { const r = await getDoc(`rifiutate/${key}`); if (r) LS.setItem("nd_c_rif", `${key}:${r.ts}`); } catch { /* nessun rifiuto precedente */ } // un vecchio rifiuto non deve comparire per la richiesta nuova
  const s = sess(); const prof = dati || (await getDoc(`profili/${s.uid}`));
  try { await createDoc("richieste", key, { uid: s.uid, nome: prof?.nome || "", email: prof?.email || s.email, consensoOfferte: !!prof?.consensoOfferte, ts: Date.now() }); }
  catch (e) { if (e.code !== "esiste") { if (silenzioso) throw e; return show(errBox(e)); } }
  if (!silenzioso) vConto();
}

/** rifiuto della richiesta in corso (non quelli di un tentativo precedente) */
async function rifiuto(key) { try { const r = await getDoc(`rifiutate/${key}`); return r && `${key}:${r.ts}` !== LS.getItem("nd_c_rif") ? r : null; } catch { return null; } }
const cardRifiuto = (rif, key) => /già collegato/.test(rif.motivo || "") ? h("div", { class: "err", role: "alert" }, "Questo buono è già collegato a un altro conto. Chiedi aiuto in giostra.")
  : h("div", {}, h("div", { class: "err", role: "alert" }, "Non siamo riusciti a collegare questo buono al tuo conto. Tocca Riprova; se non basta, chiedi aiuto in giostra."), h("button", { onclick: () => collega(key) }, "Riprova"));
/** finché il buono non è collegato guarda da sola ogni pochi secondi (al massimo 5 minuti) e poi aggiorna il conto senza spostare chi sta guardando i premi */
function aspetta(key) {
  const mia = schermata, fine = Date.now() + 300000;
  const giro = async () => {
    if (mia !== schermata || Date.now() > fine || !sess()) return;
    if (document.visibilityState !== "hidden") try {
      const [m, rif] = await Promise.all([getDoc(`membri/${sess().uid}`), rifiuto(key)]);
      if (mia !== schermata) return;
      if ((rif || m?.buoni?.some((b) => b.key === key)) && await vConto(vista, true)) return;
    } catch { /* riprovo al prossimo giro */ }
    setTimeout(giro, 2500);
  };
  setTimeout(giro, 1500);
}

// ---------- il conto: due parti, «Premi» e «Il mio conto», con la barra in basso ----------
let vista = "premi", acceso = false; // acceso: l'ingresso si illumina solo la prima volta
/** dove = "premi" o "conto"; fermo = aggiorna i dati lasciando il cliente dov'è. Risponde true se il conto è stato ridisegnato */
async function vConto(dove = vista, fermo = false) {
  const s = sess(); if (!s) return vEntra();
  if (!fermo) { vista = dove; show(h("p", {}, "Carico il tuo conto…")); }
  const mia = schermata, ultimo = LS.getItem("nd_c_key"); let m, cat, prof, imp, rif = null, inArrivo = null, buono = null, coupon = [];
  try {
    [m, cat, prof, imp] = await Promise.all([getDoc(`membri/${s.uid}`), listDocs("catalogo"), getProf(s.uid), getDoc("impostazioni/avvisi", false).catch(() => null)]);
    if (ultimo && !m?.buoni?.some((b) => b.key === ultimo)) { rif = await rifiuto(ultimo); if (!m && !rif) buono = await getDoc(`buoni/${ultimo}`, false).catch(() => null); }
  } catch (e) { if (!fermo && mia === schermata) show(errBox(e), h("button", { onclick: () => vConto() }, "Riprova")); return false; }
  const dentro = !!prof && (!!m || !ultimo || !!rif); // iscritto: con il buono già collegato, oppure senza un buono in arrivo
  if (prof) prof.dal = regaloDal(prof.nato, !!m?.buoni?.length || (!!ultimo && !rif));
  const vuoleOfferte = !!(dentro && (prof.consensoOfferte || prof.consensoNotifiche)); if (vuoleOfferte) coupon = await leggiCoupon(s.uid, prof).catch((e) => e);
  const notifiche = dentro ? await cardNotifiche(prof, imp).catch(() => null) : null;
  const regalo = notifiche && !prof.consensoNotifiche && imp?.regalo && !(await getDoc(`usi/benvenuto_${s.uid}`).catch(() => null)) ? imp.regalo : "";
  if (mia !== schermata) return false; // nel frattempo il cliente è andato su un'altra schermata

  // in grande quello che il cliente ha davvero: punti ancora aperti + buoni validi (un buono appena emesso azzera i punti aperti)
  const validi = (m?.buoni || []).filter((b) => b.stato === "disponibile"), neiBuoni = validi.reduce((n, b) => n + b.punti, 0), io = m ? m.punti + neiBuoni : buono?.stato === "disponibile" ? buono.punti : null;
  const dimentica = () => { LS.removeItem("nd_c_key"); LS.removeItem("nd_c_key_ts"); }, aggiorna = () => h("button", { class: "sec", onclick: () => vConto() }, "Aggiorna"), card = (titolo, ...k) => h("div", { class: "card" }, h("h2", {}, titolo), ...k);
  let stato = () => []; // cosa sta succedendo al buono: si vede sia sopra i premi sia nel conto
  if (!m) {
    if (ultimo && !rif) inArrivo = ultimo;
    stato = () => [rif ? cardRifiuto(rif, ultimo)
      : io != null ? card("Iscrizione riuscita!", h("p", {}, "I punti sono nel tuo buono. Lo stiamo collegando al conto: questa pagina si aggiorna da sola. Intanto tieni il tagliandino."), aggiorna())
      : !ultimo ? card("Il tuo conto è pronto", h("p", {}, "Quando giochi e ricevi un buono, inquadra il suo QR con la fotocamera e tocca «Collega al mio conto»: i punti arrivano qui."), aggiorna())
      : card("Quasi fatto!", h("p", {}, "Il tuo conto è creato. I punti compariranno qui appena la giostra li aggiorna."), aggiorna())];
  } else if (ultimo) { // buono appena collegato ma non ancora elaborato dalla giostra: il cliente deve sapere che sta arrivando (o perché no)
    if (m.buoni?.some((b) => b.key === ultimo)) dimentica();
    else if (rif) { dimentica(); stato = () => [cardRifiuto(rif, ultimo)]; }
    else if (Date.now() - Number(LS.getItem("nd_c_key_ts")) < 86400000) { inArrivo = ultimo; stato = () => [card("Buono in arrivo", h("p", {}, "Lo stiamo aggiungendo al tuo conto: questa pagina si aggiorna da sola."), aggiorna())]; }
  }
  const nome = m?.nome || prof?.nome || "", daUsare = Array.isArray(coupon) ? coupon.filter((c) => !c.usato).sort((a, b) => !!dopo(a, prof) - !!dopo(b, prof)) : [];
  const dono = daUsare.length ? [daUsare[0].titolo, dopo(daUsare[0], prof) ? `Lo ritiri in giostra dal ${giorno(prof.dal)}` : "Tocca qui e mostra il QR in giostra"] : regalo ? [`${regalo} in regalo`, "Tocca qui e attiva le notifiche"] : null;
  const saluto = nome ? ["Ciao ", chiama(nome, io == null ? "!" : ","), io == null ? "" : " hai"] : [io == null ? "Ciao!" : "Hai"];
  const avvisi = stato(), premi = h("section", { class: "pannello", "aria-label": "Premi" }, catalogo({ premi: cat, io, accendi: !acceso, testo: io == null ? [h("strong", {}, ...saluto)] : [...saluto, h("br"), quanti(io)],
    avvisi: [...(avvisi.length ? [h("div", { class: "avvisi" }, ...avvisi)] : []), ...(dono ? [h("button", { type: "button", class: "dono", onclick: () => vai("conto") }, h("img", { src: "vetrina/gettoni.webp", alt: "" }), h("span", {}, h("b", {}, dono[0]), dono[1]))] : [])] })); acceso = true;

  const spiega = !validi.length ? "" : `${m.punti ? `${fmt(neiBuoni)} sono` : "Sono"} ${validi.length === 1 ? "nel tuo buono valido" : `nei tuoi ${validi.length} buoni validi`}: portal${validi.length === 1 ? "o" : "i"} in giostra per usarl${validi.length === 1 ? "o" : "i"}.`;
  const saldo = h("div", { class: "saldo" }, h("p", {}, ...(nome ? [`Ciao ${nome}`] : ["Il mio conto"])), io == null ? "" : h("p", {}, quanti(io)), spiega ? h("p", {}, spiega) : "", m ? h("p", { class: "mut" }, `Ultimo aggiornamento dei punti: ${ora(m.aggiornato)}`) : "");
  const buoni = m ? card("I tuoi buoni", ...(m.buoni?.length ? m.buoni.map((b) => h("div", { class: "riga" }, h("span", {}, `${fmt(b.punti)} punti`, h("br"), h("span", { class: "mut" }, ora(b.emesso))), tag(b.stato))) : [h("p", { class: "mut" }, "Non hai ancora buoni.")])) : "";
  const offerte = dentro ? cardOfferte(prof, coupon) : "", conferma = prof && !s.email ? card("Conferma la tua email", h("p", {}, "Finché non la confermi, se cambi telefono o cancelli i dati del browser perdi il conto."), h("button", { class: "sec", onclick: () => vSalva(prof) }, "Conferma la mia email")) : "";
  const esci = () => { setSess(null); vista = "premi"; for (const x of ["nd_c_pend", "nd_c_key", "nd_c_key_ts", "nd_c_rif", "nd_c_salva"]) LS.removeItem(x); vEntra(); };
  const uscita = h("button", { class: "sec", onclick: () => (s.email ? esci() : show(h("div", { class: "card" }, h("h1", {}, "Uscire dal conto?"), h("p", {}, "Non hai ancora confermato l'email: se esci non puoi più rientrare. I buoni di carta restano validi."), h("button", { onclick: () => vSalva(prof) }, "Conferma la mia email"), h("button", { class: "bad", onclick: esci }, "Esci lo stesso"), h("button", { class: "sec", onclick: () => vConto() }, "Torna al mio conto")))) }, "Esci");
  // quando le notifiche sono attive i coupon salgono subito sotto i punti; prima c'è l'invito ad attivarle
  const conto = h("section", { class: "pannello", "aria-label": "Il mio conto" }, testa(), saldo, h("div", { class: "foglio" }, ...stato(), ...(prof?.consensoNotifiche ? [offerte, buoni, notifiche || ""] : [notifiche || "", buoni, offerte]), conferma, uscita, h("button", { class: "bad", onclick: () => cancella() }, "Cancella il mio conto")));

  const pannelli = { premi, conto }, pos = { premi: 0, conto: 0 };
  const tasto = (k, testo, punto) => h("button", { type: "button", onclick: () => vai(k) }, testo, punto ? h("span", { class: "punto", role: "img", "aria-label": "c'è un regalo per te" }) : ""), tasti = { premi: tasto("premi", "Premi"), conto: tasto("conto", "Il mio conto", !!dono) };
  const mostra = () => { for (const k of ["premi", "conto"]) { pannelli[k].hidden = k !== vista; if (k === vista) tasti[k].setAttribute("aria-current", "page"); else tasti[k].removeAttribute("aria-current"); } };
  const vai = (k) => { if (k === vista) return window.scrollTo({ top: 0, behavior: "smooth" }); pos[vista] = window.scrollY; vista = k; mostra(); window.scrollTo(0, pos[k]); }; // si torna al punto dei premi dove si era
  mostra(); schermata++; const y = window.scrollY;
  app.replaceChildren(premi, conto, h("nav", { class: "barra", "aria-label": "Parti del conto" }, tasti.premi, tasti.conto)); window.scrollTo(0, fermo ? y : 0);
  if (inArrivo) aspetta(inArrivo);
  return true;
}
// ---------- coupon (solo per chi ha dato il consenso alle offerte) ----------
function qrCoupon(id, uid) {
  const q = qrcode(0, "M"); q.addData(couponUrl(id, uid, new URL("../", location.href).href)); q.make();
  const d = h("div", { class: "qrc", role: "img", "aria-label": "QR del coupon da mostrare in giostra" }); d.innerHTML = q.createSvgTag(4, 4); return d; // SVG generato qui, senza testi dell'utente
}
/** salva le scelte e avvisa l'iPad (che altrimenti lo saprebbe solo dopo mezz'ora) */
async function salvaScelte(prof, email, notifiche) {
  const s = sess(), ts = Date.now();
  await putDoc(`profili/${s.uid}`, { nome: prof.nome, email: prof.email, consensoConto: true, consensoOfferte: email, ...(notifiche || prof.consensoNotifiche != null ? { consensoNotifiche: notifiche } : {}), ts });
  try { await putDoc(`consensi/${s.uid}`, { on: email || notifiche, notifiche, ts }); } catch { /* l'iPad lo scopre comunque rileggendo i profili */ }
}
async function setOfferte(prof, on) {
  if (on && !sess()?.email) return vSalva(prof, true); // solo verso email confermate
  try { if (!on) await togliTelefono(); await salvaScelte(prof, on, on && !!prof.consensoNotifiche); vConto(); }
  catch (e) { show(errBox(e), h("button", { onclick: () => vConto() }, "Indietro")); }
}
async function leggiCoupon(uid, prof) {
  const ora0 = Date.now(), tutti = (await listDocs("coupon")).filter((c) => c.attivo && (c.id !== "benvenuto" || prof.consensoNotifiche) && (!c.da || ora0 >= c.da) && (!c.a || ora0 <= c.a));
  return Promise.all(tutti.map(async (c) => ({ ...c, usato: !!(await getDoc(`usi/${c.id}_${uid}`)) })));
}
/** il regalo di benvenuto di chi non ha un buono non si può ancora ritirare */
const dopo = (c, prof) => (c.id === "benvenuto" ? prof?.dal || 0 : 0);
/** lista = coupon già letti, oppure l'errore avuto leggendoli */
function cardOfferte(prof, lista) {
  if (!prof.consensoOfferte && !prof.consensoNotifiche) return h("div", { class: "card" }, h("h2", {}, "Offerte non attive"), h("p", { class: "mut" }, "Ti mandiamo coupon e offerte via email. Puoi cambiare idea in ogni momento."), h("button", { class: "sec", onclick: () => setOfferte(prof, true) }, "Attiva le offerte via email"));
  if (!Array.isArray(lista)) return h("div", { class: "card" }, h("h2", {}, "I tuoi coupon"), h("p", { class: "mut" }, msg(lista)));
  const attivi = lista.filter((c) => !c.usato), ordine = [...attivi, ...lista.filter((c) => c.usato)], uid = sess().uid;
  const righe = ordine.length ? ordine.map((c) => h("div", { class: "blocco" },
    h("div", { class: "riga" }, h("b", {}, c.titolo), c.usato ? h("span", { class: "tag u" }, "Già usato") : dopo(c, prof) ? h("span", { class: "tag" }, `Dal ${giorno(prof.dal)}`) : h("span", { class: "tag v" }, "Valido")),
    dopo(c, prof) && !c.usato ? "" : h("p", {}, c.testo), c.a && !dopo(c, prof) ? h("p", { class: "mut" }, `Valido fino al ${new Date(c.a).toLocaleDateString("it-IT")}`) : "",
    ...(c.usato ? [] : dopo(c, prof) ? [h("p", {}, `Torna a trovarci dal ${giorno(prof.dal)}: qui troverai il QR da mostrare. Se colleghi un buono vale subito.`)] : [qrCoupon(c.id, uid), h("p", { class: "mut" }, "Mostra questo QR in giostra: il coupon si usa una sola volta.")]))) : [h("p", { class: "mut" }, "Al momento non ci sono coupon attivi. Torna a trovarci!")];
  return h("div", { class: attivi.length ? "card coupon" : "card" }, h("h2", {}, "I tuoi coupon"), ...righe, prof.consensoOfferte ? "" : h("button", { class: "sec", onclick: () => setOfferte(prof, true) }, "Mandatemi le offerte anche via email"), h("button", { class: "filo", onclick: () => setOfferte(prof, false) }, "Non voglio più ricevere offerte"));
}
// ---------- notifiche sul telefono ----------
async function iscrizione() { const r = await navigator.serviceWorker.getRegistration("./"); return r?.pushManager ? r.pushManager.getSubscription() : null; }
async function idTelefono(endpoint) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)); return `${sess().uid}_${[...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("")}`; }
async function salvaTelefono(sub) {
  const j = sub.toJSON(), id = await idTelefono(j.endpoint); if (LS.getItem("nd_c_tel") === id) return;
  await putDoc(`dispositivi/${id}`, { uid: sess().uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ts: Date.now() }); LS.setItem("nd_c_tel", id);
}
async function togliTelefono() {
  const id = LS.getItem("nd_c_tel"); if (id) { await delDoc(`dispositivi/${id}`); LS.removeItem("nd_c_tel"); }
  try { await (await iscrizione())?.unsubscribe(); } catch { /* il telefono non è più nell'elenco: non riceverà nulla */ }
}
async function attivaNotifiche(prof, imp) {
  const permesso = await Notification.requestPermission(); // per prima: deve seguire subito il tocco
  if (permesso !== "granted") return vConto("conto");
  show(h("p", {}, "Attivo le notifiche…"));
  try {
    await navigator.serviceWorker.register("sw.js", { scope: "./" }); const r = await navigator.serviceWorker.ready;
    const vecchia = await r.pushManager.getSubscription(); if (vecchia) await vecchia.unsubscribe();
    LS.removeItem("nd_c_tel"); await salvaTelefono(await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deb64u(imp.chiave) }));
    await salvaScelte(prof, !!prof.consensoOfferte, true);
    // benvenuto: la notifica parte dal telefono stesso, quindi arriva subito e fa vedere che funzionano; toccandola si apre il conto
    try { const regalo = imp.regalo && !(await getDoc(`usi/benvenuto_${sess().uid}`).catch(() => null));
    await r.showNotification(regalo ? `${imp.regalo} in regalo per te!` : "Sei dentro!", { body: regalo && prof.dal ? `Lo ritiri in giostra dal ${giorno(prof.dal)}.` : regalo ? "Tocca qui e mostra il QR in giostra per ritirarli." : "Ti avvisiamo qui quando c'è un'offerta.", icon: "icona-180.png", badge: "distintivo.png", tag: "benvenuto" }); } catch { /* il conto si apre lo stesso */ }
    vConto("conto");
  } catch (e) { show(errBox(e), h("button", { onclick: () => vConto() }, "Indietro")); }
}
async function cardNotifiche(prof, imp, passo = false) {
  if (!imp?.chiave) return null; // servizio non ancora preparato
  const invito = prof.consensoNotifiche || !imp.regalo || (await getDoc(`usi/benvenuto_${sess().uid}`).catch(() => null)) ? [] : [h("p", { class: "regalo" }, `${imp.regalo} in regalo se attivi le notifiche${prof.dal ? `, da ritirare dal ${giorno(prof.dal)}` : ""}`)]; // il regalo vale una volta sola: chi l'ha già usato non rivede la promessa
  const tasto = passo && invito.length ? "Attiva e prendi il regalo" : "Attiva le notifiche";
  const card = passo ? (...k) => h("div", { class: "dentro" }, h("h1", {}, invito.length ? "Il tuo regalo ti aspetta" : "Resta aggiornato"), ...k) : (...k) => h("div", { class: "card" }, h("h2", {}, "Notifiche sul telefono"), ...k);
  if (!("Notification" in window && "serviceWorker" in navigator && "PushManager" in window)) {
    if (!IPHONE() || APERTA()) return null;
    const s = sess(); biscotto(encodeURIComponent(JSON.stringify({ uid: s.uid, email: s.email, r: s.refreshToken })), 600); // 10 minuti: l'icona sulla Home si apre già con il conto
    return card(...invito, h("p", {}, "Su iPhone servono tre passi:"), h("ol", {}, h("li", {}, /CriOS/.test(navigator.userAgent) ? "Tocca il pulsante Condividi di Chrome (il quadrato con la freccia), in alto accanto all'indirizzo." : "Tocca il pulsante Condividi (il quadrato con la freccia). Se non lo vedi, tocca prima i tre puntini."), h("li", {}, "Scegli «Aggiungi alla schermata Home»."), h("li", {}, "Apri la nuova icona e tocca «Attiva le notifiche».")));
  }
  if (Notification.permission === "denied") { // chi ha toccato «Blocca» non può più rispondere dalla pagina: gli spiego dove sbloccarle
    const passi = IPHONE() ? ["Apri le Impostazioni del telefono e tocca «Notifiche».", "Scegli «Night and Day» e accendi «Consenti notifiche».", "Torna qui e tocca «Le ho sbloccate»."]
      : ["In alto, a sinistra dell'indirizzo, tocca il simbolo con le due lineette (o il lucchetto).", "Tocca «Autorizzazioni», poi «Notifiche», e accendile.", "Torna qui e tocca «Le ho sbloccate»."];
    return card(...invito, h("p", {}, "Su questo telefono sono bloccate. Per sbloccarle:"), h("ol", {}, ...passi.map((t) => h("li", {}, t))), IPHONE() ? "" : h("p", { class: "mut" }, "Non le trovi? Impostazioni del telefono, App, il tuo browser, Notifiche."), h("button", { onclick: () => { location.hash = "conto"; location.reload(); } }, "Le ho sbloccate"));
  }
  const sub = Notification.permission === "granted" && prof.consensoNotifiche ? await iscrizione().catch(() => null) : null;
  if (sub) {
    try { await salvaTelefono(sub); } catch { /* riprova alla prossima apertura */ }
    return card(h("p", {}, h("span", { class: "tag v" }, "Attive su questo telefono")), h("button", { class: "sec", onclick: async () => { try { await togliTelefono(); await salvaScelte(prof, !!prof.consensoOfferte, false); vConto(); } catch (e) { show(errBox(e), h("button", { onclick: () => vConto() }, "Indietro")); } } }, "Disattiva le notifiche"));
  }
  return card(...invito, h("p", { class: "mut" }, "Ti avvisiamo quando c'è un'offerta o un coupon nuovo. Puoi cambiare idea in ogni momento."), h("button", { class: "b", onclick: () => attivaNotifiche(prof, imp) }, tasto));
}
/** toglie dall'elenco di accesso di Firebase l'utente stesso (con la sua email): senza questo l'email resterebbe là anche dopo "Cancella il mio conto" */
async function eliminaAccesso() { await call(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${KEY()}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: await token() }) }); }
function cancella() {
  show(h("div", { class: "card" }, h("h1", {}, "Cancellare il conto?"), h("p", {}, "Cancelliamo il tuo nome, la tua email e i tuoi consensi. Il tuo storico nella giostra resta senza i tuoi dati personali."),
    h("button", { class: "bad", onclick: async () => { const s = sess(); try { await togliTelefono().catch(() => {}); await createDoc("cancellazioni", s.uid, { uid: s.uid, ts: Date.now() }); await delDoc(`profili/${s.uid}`); } catch (e) { if (e.code !== "esiste") return show(errBox(e), h("button", { onclick: () => vConto() }, "Indietro")); }
      try { await eliminaAccesso(); } catch { /* i dati sono già cancellati: l'accesso resta da togliere a mano dalla console (vedi docs/PRIVACY-PER-CONSULENTE.md) */ } setSess(null); for (const x of ["nd_c_pend", "nd_c_key", "nd_c_key_ts", "nd_c_email", "nd_c_salva"]) LS.removeItem(x); show(h("div", { class: "ok" }, "Fatto: abbiamo preso in carico la cancellazione del tuo conto.")); } }, "Sì, cancella"),
    h("button", { class: "sec", onclick: () => vConto() }, "No, torna indietro")));
}

// ---------- avvio ----------
(async function avvia() {
  if (!CFG.projectId || CFG.projectId === "DA-COMPILARE") return nonAttivo();
  const passa = document.cookie.match(/(?:^|; )nd_passa=([^;]+)/);
  const daIcona = !!passa && APERTA(); // prima apertura dell'icona sulla Home: qui su iPhone si attivano le notifiche
  if (daIcona) { const d = json(decodeURIComponent(passa[1])); if (d?.r && !sess()) { setSess({ uid: d.uid, email: d.email, idToken: "", refreshToken: d.r, exp: 0 }); LS.setItem("nd_c_email", d.email); } biscotto("", 0); }
  navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data === "aggiorna" && sess()) vConto("conto"); }); // notifica toccata: si apre sul coupon
  const q = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.slice(1));
  if (q.get("oobCode") && q.get("s")) return salvaConto(q.get("oobCode"));
  if (q.get("oobCode")) return rientro(q.get("oobCode"), q.get("b") || "");
  if (hash.get("b")) return vBuono(decodeURIComponent(hash.get("b")));
  if (hash.has("iscriviti") && !sess()) return vIscriviti();
  if (hash.has("conto") || hash.has("iscriviti")) history.replaceState(null, "", location.pathname);
  return sess() ? vConto(hash.has("conto") || daIcona ? "conto" : "premi") : vEntra();
})();
