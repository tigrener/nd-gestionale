// Stampa senza tocchi in più: solo sul Samsung accanto alla stampante. Il buono va al programmino in Termux (stampa-samsung/ponte.py)
// sullo stesso apparecchio, che lo manda alla Brother via Wi-Fi. Spenta finché non si attiva dalle Impostazioni: l'iPad stampa come sempre.
const INDIRIZZO = "http://127.0.0.1:9110", CHIAVE = "nd_stampa_diretta";
export const attiva = () => localStorage.getItem(CHIAVE) === "1";
export const accendi = (si) => (si ? localStorage.setItem(CHIAVE, "1") : localStorage.removeItem(CHIAVE));

async function chiedi(strada, opzioni, attesa) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), attesa);
  try { const r = await fetch(INDIRIZZO + strada, { ...opzioni, signal: stop.signal, targetAddressSpace: "loopback", cache: "no-store" }); return (await r.json()).esito; }
  finally { clearTimeout(t); }
}
/** "pronta" | "assente" (stampante spenta o su un altro Wi-Fi) | "spento" (programmino chiuso o permesso negato) */
export async function stato() { try { return await chiedi("/stato", {}, 60000); } catch { return "spento"; } } // attesa lunga: la prima volta Chrome chiede il permesso

/** "mandato" | "no" (non è partito niente: si può stampare in un altro modo) | "incerto" (guardare la stampante prima di rifarlo) */
export async function manda(righe) {
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
  try { const e = await chiedi("/stampa", { method: "POST", headers: { "Content-Type": "application/octet-stream", "X-Richiesta": id }, body: righe }, 30000); return e === "mandato" || e === "incerto" ? e : "no"; }
  catch (e) { return e.name === "AbortError" ? "incerto" : "no"; }
}
