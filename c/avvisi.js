// Avvisi ai clienti: una sola schermata, un solo "Invia" per email e notifiche. Spedisce lo script Google (backend/avvisi.gs).
// "Modalità prova" accesa di partenza: finché resta accesa parte tutto SOLO verso l'email scritta nelle impostazioni.
import { creaChiavi, cifra, firma } from "../src/push.js";
const CONTATTO = "https://tigrener.github.io/nd-gestionale/", LOTTO_EMAIL = 10, LOTTO_PUSH = 40, REGALO = "benvenuto", ANNI5 = 5 * 365 * 86400000;
const pulita = (s) => String(s || "").trim().toLowerCase();
const b64 = (u) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const lotti = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

/** chi riceve cosa. Regola: solo chi ha accettato; in prova solo l'email di prova; mai due volte a chi l'ha già ricevuto */
export function destinatari({ profili, telefoni, fermati = {}, prova, provaEmail, fatte = [], fattePush = [] }) {
  const p = profili.filter((x) => x.consensoConto && (!prova || (pulita(provaEmail) && pulita(x.email) === pulita(provaEmail))));
  const viste = new Set(), email = p.filter((x) => { const e = pulita(x.email); if (!x.consensoOfferte || !e || fatte.includes(x.id) || (fermati[x.id] || 0) >= (x.ts || 0) || viste.has(e)) return false; viste.add(e); return true; });
  const si = new Set(p.filter((x) => x.consensoNotifiche).map((x) => x.id));
  return { email, push: telefoni.filter((t) => si.has(t.uid) && !fattePush.includes(t.id)) };
}

export function apriAvvisi(ctx, bozza) {
  const { cloud, h, show, MSG, VIETATO, indietro } = ctx;
  const errore = (e) => MSG[e?.code] || e?.message || MSG.altro, box = (t, c = "err") => h("div", { class: c, role: c === "err" ? "alert" : "status" }, t);
  let cfg, pub, profili, telefoni, invii, stato;

  async function script(corpo) {
    await cloud.list("privato"); // rinnova l'accesso se è scaduto
    let r; try { r = await (await fetch(cfg.script, { method: "POST", body: JSON.stringify({ ...corpo, idToken: cloud.token }) })).json(); } catch { throw new Error("Lo script degli avvisi non risponde. Controlla l'indirizzo e Internet."); }
    if (!r.ok) throw new Error(r.error === "permesso" ? "Lo script non riconosce l'operatore: le regole online sono aggiornate?" : "Lo script degli avvisi ha dato un errore: " + r.error);
    return r;
  }
  async function carica() {
    show(h("p", {}, "Carico gli avvisi…"));
    try {
      const [priv, imp, pr, te, inv] = await Promise.all(["privato", "impostazioni", "profili", "dispositivi", "invii"].map((c) => (c === "impostazioni" ? cloud.leggi("impostazioni/avvisi") : cloud.list(c))));
      cfg = { prova: true, provaEmail: "", script: "", pub: "", priv: "", ...priv.find((x) => x.id === "avvisi") }; delete cfg.id; pub = imp || { chiave: "", regalo: "" }; profili = pr; telefoni = te; invii = inv.sort((a, b) => b.ts - a.ts);
      stato = null; let nota = "";
      if (cfg.script) try {
        stato = await script({ action: "stato" });
        for (const p of profili) if (p.consensoOfferte && (stato.fermati[p.id] || 0) >= p.ts) { const { id, ...d } = p; await cloud.set(`profili/${id}`, { ...d, consensoOfferte: false }); p.consensoOfferte = false; } // si è tolto dal link nell'email
      } catch (e) { nota = errore(e); }
      schermata(nota);
    } catch (e) { show(box(e.code === "permesso" ? "Le regole online non sono ancora aggiornate per gli avvisi (docs/AVVISI.md)." : errore(e)), h("button", { class: "sec", onclick: () => indietro() }, "Indietro")); }
  }
  function schermata(nota, classe) {
    const pronto = cfg.script && cfg.pub && stato, d = destinatari({ profili, telefoni, prova: false }), sospeso = invii.find((x) => !x.finito);
    show(...(nota ? [box(nota, classe)] : []),
      h("div", { class: "card" }, h("h1", {}, "Avvisi ai clienti"), h("p", {}, h("span", { class: "tag " + (cfg.prova ? "u" : "v") }, cfg.prova ? "Modalità prova: arrivano solo a te" : "Attivi per tutti i clienti")),
        h("p", { class: "mut" }, `Accettano le email: ${d.email.length} · Telefoni con notifiche: ${d.push.length}${stato ? ` · Email ancora disponibili oggi: ${stato.restano}` : ""}`)),
      ...(pronto && sospeso ? [h("div", { class: "card" }, h("h2", {}, "Invio da finire"), h("p", {}, sospeso.titolo), h("button", { onclick: () => spedisci(sospeso) }, "Continua l'invio"), h("button", { class: "sec", onclick: async () => { try { await salvaInvio({ ...sospeso, finito: true }); carica(); } catch (e) { schermata(errore(e)); } } }, "Chiudilo così"))] : []),
      ...(pronto ? [scrivi()] : [box("Prima di inviare completa le impostazioni qui sotto.", "err")]), regalo(), impostazioni(),
      h("div", { class: "card" }, h("h2", {}, "Ultimi invii"), ...(invii.length ? invii.slice(0, 10).map((x) => h("div", { class: "riga", style: "display:block" }, h("b", {}, x.titolo), h("p", { class: "mut" }, `${new Date(x.ts).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}${x.prova ? " · prova" : ""} · email ${x.email.length} · notifiche ${x.push.length}`))) : [h("p", { class: "mut" }, "Ancora nessuno.")])),
      h("button", { class: "sec", onclick: () => indietro() }, "Torna ai coupon"));
  }
  function scrivi() {
    const t = h("input", { id: "at", type: "text", maxlength: "60", value: bozza?.titolo || "" }), x = h("textarea", { id: "ax", maxlength: "400" }, bozza?.testo || ""), m = h("div", {});
    return h("div", { class: "card" }, h("h2", {}, "Nuovo avviso"), h("label", { for: "at" }, "Titolo (es. Sabato gettoni doppi)"), t, h("label", { for: "ax" }, "Messaggio"), x, m, h("button", { onclick: () => {
      const titolo = t.value.trim(), testo = x.value.trim(), no = (s) => m.replaceChildren(box(s));
      if (!titolo || !testo) return no("Scrivi titolo e messaggio."); if (VIETATO.test(titolo + " " + testo)) return no("Niente prezzi o euro negli avvisi: riscrivi il testo.");
      bozza = { titolo, testo }; anteprima();
    } }, "Vedi l'anteprima"));
  }
  const chi = (i) => destinatari({ profili, telefoni, fermati: stato.fermati, prova: i.prova, provaEmail: cfg.provaEmail, fatte: i.email, fattePush: i.push });
  function anteprima() {
    const i = { id: "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...bozza, ts: Date.now(), prova: cfg.prova, email: [], push: [], finito: false }, d = chi(i), n = d.email.length + d.push.length;
    show(h("div", { class: "card" }, h("h1", {}, "Controlla prima di inviare"), h("div", { class: "ok" }, h("b", {}, i.titolo), h("p", { style: "white-space:pre-line" }, i.testo)),
      h("p", {}, i.prova ? `Prova: arriva solo a ${cfg.provaEmail || "(email di prova mancante)"}.` : "Arriva ai clienti veri."), h("p", {}, `Email: ${d.email.length} · Notifiche: ${d.push.length}`),
      ...(d.email.length > stato.restano ? [box(`Oggi restano ${stato.restano} email: le altre partiranno quando tocchi "Continua l'invio" domani.`)] : []),
      ...(n ? [h("button", { onclick: () => spedisci(i) }, i.prova ? "Invia la prova" : `Invia a ${new Set([...d.email.map((x) => x.id), ...d.push.map((x) => x.uid)]).size} clienti`)] : [box(i.prova ? "Nessun conto con l'email di prova ha accettato email o notifiche. Iscriviti come cliente e attivale." : "Nessun cliente ha ancora accettato.")]),
      h("button", { class: "sec", onclick: () => schermata() }, "Torna indietro")));
  }
  const salvaInvio = ({ id, ...d }) => cloud.set(`invii/${id}`, d);
  async function spedisci(i) {
    const d = chi(i); let falliti = 0, finiti = false; show(h("p", { role: "status" }, "Invio in corso: non chiudere questa pagina…"));
    try {
      await salvaInvio(i);
      for (const l of lotti(d.push, LOTTO_PUSH)) {
        const lista = await Promise.all(l.map(async (t) => { try { return { id: t.id, endpoint: t.endpoint, firma: await firma(t.endpoint, cfg, CONTATTO), corpo: b64(await cifra(t, JSON.stringify({ t: i.titolo, x: i.testo.slice(0, 300), id: i.id }))) }; } catch { return null; } }));
        const buoni = lista.filter(Boolean); falliti += lista.length - buoni.length;
        for (const e of (await script({ action: "push", lista: buoni })).esiti) {
          if (e.stato >= 200 && e.stato < 300) i.push.push(e.id); else { falliti++; if (e.stato === 404 || e.stato === 410) await cloud.delete(`dispositivi/${e.id}`); } // telefono che non esiste più
        }
        await salvaInvio(i);
      }
      for (const l of lotti(d.email, LOTTO_EMAIL)) {
        const r = await script({ action: "email", invio: i.id, titolo: i.titolo, testo: i.testo, lista: l.map((p) => ({ uid: p.id, email: p.email, nome: p.nome, ts: p.ts })) });
        i.email.push(...r.fatti); falliti += r.errori.length; stato.restano = r.restano; await salvaInvio(i); if (r.finiti) { finiti = true; break; }
      }
      i.finito = !finiti; await salvaInvio(i); if (!invii.some((x) => x.id === i.id)) invii.unshift(i); bozza = null;
      schermata(`${finiti ? "Limite di email di oggi raggiunto: domani tocca «Continua l'invio»." : "Inviato!"} Email partite: ${i.email.length}. Notifiche partite: ${i.push.length}.${falliti ? ` Non riusciti: ${falliti}.` : ""}`, finiti ? "err" : "ok");
    } catch (e) { if (!invii.some((x) => x.id === i.id)) invii.unshift(i); schermata(`Invio interrotto: ${errore(e)} Tocca «Continua l'invio»: chi l'ha già ricevuto non lo riceve di nuovo.`); }
  }
  function regalo() {
    const r = h("input", { id: "ar", type: "text", maxlength: "60", value: pub.regalo || "10 gettoni" }), m = h("div", {});
    const salva = async (testo) => {
      if (VIETATO.test(testo)) return m.replaceChildren(box("Niente prezzi o euro."));
      try { const ora = Date.now(); // prima il coupon, poi l'annuncio: mai promettere un regalo che non c'è
        if (testo) await cloud.set(`coupon/${REGALO}`, { titolo: `${testo} in regalo`, testo: "Grazie per aver attivato le notifiche! Mostra il QR in giostra.", da: ora - 3600000, a: ora + ANNI5, attivo: true });
        await cloud.set("impostazioni/avvisi", { ...pub, regalo: testo }); pub.regalo = testo; schermata(testo ? "Regalo attivo: ogni cliente può usarlo una volta sola." : "Il regalo non viene più annunciato. Chi ha le notifiche attive può ancora usare il suo coupon.", "ok");
      } catch (e) { m.replaceChildren(box(errore(e))); } };
    return h("div", { class: "card" }, h("h2", {}, "Regalo per chi attiva le notifiche"), h("p", { class: "mut" }, pub.regalo ? `Attivo: ${pub.regalo}` : "Spento."), h("label", { for: "ar" }, "Cosa regali"), r, m,
      h("button", { class: "sec", onclick: () => r.value.trim() && salva(r.value.trim()) }, pub.regalo ? "Salva il regalo" : "Accendi il regalo"), pub.regalo ? h("button", { class: "sec", onclick: () => salva("") }, "Spegni il regalo") : "");
  }
  function impostazioni() {
    const s = h("input", { id: "as", type: "text", autocapitalize: "off", value: cfg.script }), e = h("input", { id: "ae", type: "email", value: cfg.provaEmail }), c = h("input", { id: "ac", type: "checkbox" }), m = h("div", {}); c.checked = cfg.prova;
    return h("div", { class: "card" }, h("h2", {}, "Impostazioni"), h("label", { for: "as" }, "Indirizzo dello script Google"), s, h("label", { for: "ae" }, "Email per le prove"), e,
      h("label", { class: "chk" }, c, h("span", {}, "Modalità prova: gli avvisi arrivano solo all'email qui sopra")), m, h("button", { class: "sec", onclick: async () => {
        const url = s.value.trim(); if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) return m.replaceChildren(box("L'indirizzo deve iniziare con https://script.google.com e finire con /exec"));
        if (c.checked && !/^\S+@\S+\.\S+$/.test(e.value.trim())) return m.replaceChildren(box("Scrivi l'email per le prove."));
        try { const k = cfg.pub ? {} : await creaChiavi(); Object.assign(cfg, k, { script: url, provaEmail: e.value.trim(), prova: c.checked }); // le chiavi si creano una volta sola: cambiarle spegnerebbe i telefoni già attivi
          await cloud.set("privato/avvisi", cfg); await cloud.set("impostazioni/avvisi", { ...pub, chiave: cfg.pub }); await carica(); } catch (x) { m.replaceChildren(box(errore(x))); }
      } }, "Salva le impostazioni"));
  }
  carica();
}
