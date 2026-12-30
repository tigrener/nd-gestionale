// Sincronizzazione iPad → servizio online. NON lancia mai errori verso l'app e non blocca nessuna operazione:
// se la rete manca, è lenta o la quota è finita, registra l'errore e riprova al giro successivo.
import { AppError } from "./core.js";
import { buildMirror } from "./mirror.js";
import { CloudError } from "./cloud.js";

const COLLEZIONI = ["buoni", "membri", "catalogo"];
const ATTESA_BUONO = 10 * 60_000; // buono che qui non c'è: può averlo un altro dispositivo, quindi non rifiuto subito

export class SyncEngine {
  constructor({ g, cloud, now = Date.now }) {
    Object.assign(this, { g, cloud, now });
    this.status = { ultimoOk: null, errore: null, inCorso: false, richiesteNuove: 0 };
    this.hash = new Map(); this.reconciled = false; this.running = null; this.ultimiProfili = 0; this.attese = new Map();
  }
  /** la prossima volta rilegge subito anche i profili (pulsante "Sincronizza ora") */
  forza() { this.ultimiProfili = 0; }
  /** controllo leggerissimo (una lettura): c'è un'iscrizione che non ho ancora visto? */
  async novita() {
    if ((await this.cloud.list("richieste")).some((r) => !this.attese.has(r.id))) return true;
    return (await this.#facoltativa("consensi")).some((c) => this.g.data.customers.some((x) => x.uid === c.id)); // ha appena attivato le notifiche: il regalo deve valere subito
  }
  /** coupon mostrato da chi si è iscritto senza un buono: leggo il suo profilo e creo la scheda. true = adesso il cliente c'è */
  async conosci(uid) {
    if (!this.g.user || !/^[A-Za-z0-9_-]{1,128}$/.test(uid || "")) return false;
    if (this.g.data.customers.some((x) => x.uid === uid)) return true;
    if (this.g.pendingForget().includes(uid)) return false; // conto che si sta cancellando: non deve rinascere
    const p = await this.cloud.leggi(`profili/${uid}`); if (!p) return false;
    await this.g.addMember({ uid, nome: p.nome, email: p.email, consensoOfferte: !!p.consensoOfferte || !!p.consensoNotifiche, consensoNotifiche: !!p.consensoNotifiche, quando: p.creatoOnline || p.ts }); return true;
  }
  run() {
    this.running ||= this.#run().finally(() => { this.running = null; });
    return this.running;
  }
  async #run() {
    const st = this.status; st.inCorso = true; st.richiesteNuove = 0;
    try {
      await this.#richieste(); await this.#consensi(); await this.#dimenticati(); await this.#coupon(); await this.#profili(); await this.#specchio();
      st.ultimoOk = this.now(); st.errore = null;
    } catch (e) {
      st.errore = e instanceof CloudError ? { code: e.code, msg: e.message } : { code: "altro", msg: String(e?.message || e) };
    } finally { st.inCorso = false; }
    return st;
  }
  async #richieste() {
    const lista = await this.cloud.list("richieste");
    if (!this.g.user) { this.status.richiesteNuove = lista.length; return; } // iPad bloccato: le richieste aspettano
    for (const r of lista) {
      try { await this.g.linkMember({ uid: r.uid, nome: r.nome, email: r.email, consensoOfferte: !!r.consensoOfferte, voucherKey: r.id }); }
      catch (e) {
        if (!this.attese.has(r.id)) this.attese.set(r.id, this.now());
        if (!(e instanceof AppError)) { this.status.richiesteNuove++; continue; } // errore tecnico: riprovo dopo
        if (e.message === "Buono non trovato." && this.now() - this.attese.get(r.id) < ATTESA_BUONO) continue;
        await this.cloud.set(`rifiutate/${r.id}`, { uid: String(r.uid || ""), motivo: e.message, ts: this.now() }); // già collegato / non trovato
      }
      await this.cloud.delete(`richieste/${r.id}`); this.attese.delete(r.id);
    }
  }
  /** raccolte nuove: se le regole online non sono ancora aggiornate il resto della sincronizzazione deve andare avanti */
  async #facoltativa(col) { try { return await this.cloud.list(col); } catch (e) { if (e.code === "permesso") return []; throw e; } }
  /** consensi appena cambiati: di solito nessuno, quindi quasi zero letture (e il regalo vale dopo un paio di minuti, non mezz'ora) */
  async #consensi() {
    if (!this.g.user) return;
    for (const c of await this.#facoltativa("consensi")) {
      if (this.attese.size && !this.g.data.customers.some((x) => x.uid === c.id)) continue; // il suo buono non è ancora arrivato: la scelta aspetta con lui
      await this.g.setConsent(c.id, !!c.on, !!c.notifiche); await this.cloud.delete(`consensi/${c.id}`); }
  }
  async #dimenticati() {
    if (!this.g.user) return;
    if (this.g.user.ruolo === "admin") { // richieste di cancellazione dei clienti: le esegue solo l'amministratore
      for (const r of await this.cloud.list("cancellazioni")) {
        const c = this.g.data.customers.find((x) => x.uid === r.id);
        if (c) await this.g.forgetMember(c.id); else { await this.cloud.delete(`membri/${r.id}`); await this.cloud.delete(`profili/${r.id}`); } // mai agganciato: tolgo solo ciò che c'è online
        await this.cloud.delete(`cancellazioni/${r.id}`);
      }
    }
    const via = this.g.pendingForget(), telefoni = via.length ? await this.#facoltativa("dispositivi") : [];
    for (const uid of via) {
      for (const d of telefoni) if (d.uid === uid) await this.cloud.delete(`dispositivi/${d.id}`);
      await this.cloud.delete(`membri/${uid}`); await this.cloud.delete(`profili/${uid}`);
      this.hash.delete(`membri/${uid}`); await this.g.ackForget(uid);
    }
  }
  /** coupon: scarica le definizioni (copia sull'iPad, valida anche offline) e manda online gli usi fatti */
  async #coupon() {
    const online = (await this.cloud.list("coupon")).map((c) => ({ id: c.id, titolo: String(c.titolo || ""), testo: String(c.testo || ""), da: Number(c.da) || 0, a: Number(c.a) || 0, attivo: !!c.attivo })).sort((x, y) => x.id.localeCompare(y.id));
    if (!this.g.user) return; // iPad bloccato: la copia e gli usi aspettano
    const locali = this.g.coupons.sort((x, y) => x.id.localeCompare(y.id));
    if (JSON.stringify(online) !== JSON.stringify(locali)) await this.g.setCoupons(online);
    for (const u of this.g.pendingCouponUses()) { await this.cloud.set(`usi/${u.couponId}_${u.uid}`, { uid: u.uid, couponId: u.couponId, ts: u.ts }); await this.g.ackCouponUse(u.couponId, u.uid); }
  }
  /** consenso alle offerte cambiato dai clienti: lettura ogni 30 minuti (le letture gratuite sono 50.000 al giorno) */
  async #profili() {
    if (!this.g.user || this.now() - this.ultimiProfili < 30 * 60_000) return;
    for (const p of await this.cloud.list("profili")) {
      const c = this.g.data.customers.find((x) => x.uid === p.id);
      const on = !!p.consensoOfferte || !!p.consensoNotifiche; // email o notifiche: basta uno dei due
      if (c && typeof p.consensoOfferte === "boolean") await this.g.setConsent(p.id, on, !!p.consensoNotifiche); // se non è cambiato nulla non scrive
    }
    this.ultimiProfili = this.now();
  }
  async #specchio() {
    const m = await buildMirror(this.g.data, this.now());
    if (!this.reconciled) { // al primo giro tolgo dal servizio ciò che sull'iPad non esiste più
      for (const col of COLLEZIONI) for (const d of await this.cloud.list(col)) if (!(d.id in m[col])) await this.cloud.delete(`${col}/${d.id}`);
      this.reconciled = true;
    }
    const attuali = new Set();
    for (const col of COLLEZIONI) {
      for (const [id, doc] of Object.entries(m[col])) {
        const path = `${col}/${id}`; attuali.add(path);
        const { aggiornato, ...resto } = doc; void aggiornato; const h = JSON.stringify(resto);
        if (this.hash.get(path) === h) continue;
        await this.cloud.set(path, doc); this.hash.set(path, h);
      }
    }
    for (const path of [...this.hash.keys()]) if (!attuali.has(path)) { await this.cloud.delete(path); this.hash.delete(path); }
  }
}
