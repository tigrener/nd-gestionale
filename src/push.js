// Notifiche sul telefono (Web Push) senza librerie e senza server: qui si cifra il messaggio (RFC 8291) e si firma l'invio (VAPID, RFC 8292).
// La consegna la fa lo script Google (backend/avvisi.gs), che riceve pacchetti già cifrati e non può leggerli.
const S = crypto.subtle, te = new TextEncoder(), EC = { name: "ECDH", namedCurve: "P-256" }, DSA = { name: "ECDSA", namedCurve: "P-256" };
export const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const deb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const unisci = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const hkdf = async (salt, ikm, info, len) => new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await S.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), len * 8));

/** coppia di chiavi del servizio: la pubblica va ai telefoni, la privata resta nell'archivio riservato all'operatore */
export async function creaChiavi() {
  const k = await S.generateKey(DSA, true, ["sign", "verify"]);
  return { pub: b64u(await S.exportKey("raw", k.publicKey)), priv: (await S.exportKey("jwk", k.privateKey)).d };
}
const jwk = (pub, d) => { const p = deb64u(pub); return { kty: "EC", crv: "P-256", x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), ...(d ? { d } : {}) }; };

/** autorizzazione per un servizio di notifiche (vale 12 ore) */
export async function firma(endpoint, { pub, priv }, contatto, adesso = Date.now()) {
  const parte = (o) => b64u(te.encode(JSON.stringify(o)));
  const testo = parte({ typ: "JWT", alg: "ES256" }) + "." + parte({ aud: new URL(endpoint).origin, exp: Math.floor(adesso / 1000) + 12 * 3600, sub: contatto });
  const k = await S.importKey("jwk", jwk(pub, priv), DSA, false, ["sign"]);
  return `vapid t=${testo}.${b64u(await S.sign({ name: "ECDSA", hash: "SHA-256" }, k, te.encode(testo)))}, k=${pub}`;
}
/** cifra il messaggio per un telefono; `fisso` serve solo alle prove (esempio ufficiale dello standard) */
export async function cifra({ p256dh, auth }, messaggio, fisso) {
  const suo = deb64u(p256dh), sale = fisso?.sale || crypto.getRandomValues(new Uint8Array(16));
  const mie = fisso ? { privateKey: await S.importKey("jwk", jwk(fisso.pub, fisso.priv), EC, false, ["deriveBits"]) } : await S.generateKey(EC, true, ["deriveBits"]);
  const mia = fisso ? deb64u(fisso.pub) : new Uint8Array(await S.exportKey("raw", mie.publicKey));
  const comune = new Uint8Array(await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", suo, EC, false, []) }, mie.privateKey, 256));
  const ikm = await hkdf(deb64u(auth), comune, unisci(te.encode("WebPush: info\0"), suo, mia), 32);
  const chiave = await S.importKey("raw", await hkdf(sale, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(sale, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const dati = new Uint8Array(await S.encrypt({ name: "AES-GCM", iv }, chiave, unisci(te.encode(messaggio), Uint8Array.of(2))));
  return unisci(sale, Uint8Array.of(0, 0, 16, 0, 65), mia, dati);
}
