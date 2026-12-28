// Notifiche: cifratura e firma provate con l'esempio UFFICIALE dello standard (RFC 8291, appendice A) e con un ricevitore indipendente.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { b64u, deb64u, creaChiavi, firma, cifra } from "../src/push.js";

test("cifra: stesso risultato, byte per byte, dell'esempio ufficiale RFC 8291", async () => {
  const r = await cifra({ p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" }, "When I grow up, I want to be a watermelon",
    { pub: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8", priv: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", sale: deb64u("DGv6ra1nlYgDCS1FRnbzlw") });
  assert.equal(b64u(r), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});
test("cifra: un telefono vero (chiavi casuali) rilegge il messaggio con gli accenti", async () => {
  const tel = crypto.createECDH("prime256v1"); tel.generateKeys(); const auth = crypto.randomBytes(16), msg = "Sabato gettoni doppi! Perché no? È festa";
  const c = Buffer.from(await cifra({ p256dh: b64u(tel.getPublicKey()), auth: b64u(auth) }, msg));
  const sale = c.subarray(0, 16), mia = c.subarray(21, 86), h = (s, k, i, n) => Buffer.from(crypto.hkdfSync("sha256", k, s, i, n));
  const ikm = h(auth, tel.computeSecret(mia), Buffer.concat([Buffer.from("WebPush: info\0"), tel.getPublicKey(), mia]), 32);
  const d = crypto.createDecipheriv("aes-128-gcm", h(sale, ikm, "Content-Encoding: aes128gcm\0", 16), h(sale, ikm, "Content-Encoding: nonce\0", 12)); d.setAuthTag(c.subarray(-16));
  const chiaro = Buffer.concat([d.update(c.subarray(86, -16)), d.final()]); assert.equal(chiaro.at(-1), 2); assert.equal(chiaro.subarray(0, -1).toString("utf8"), msg);
});
test("firma: valida per la chiave pubblica, con destinatario e scadenza giusti", async () => {
  const k = await creaChiavi(), t0 = 1_700_000_000_000, f = await firma("https://web.push.apple.com/QABC", k, "https://example.it/", t0);
  const [, t, pub] = f.match(/^vapid t=(.+), k=(.+)$/); assert.equal(pub, k.pub); const [a, b, s] = t.split("."), corpo = JSON.parse(Buffer.from(b, "base64url"));
  assert.deepEqual(corpo, { aud: "https://web.push.apple.com", exp: t0 / 1000 + 43200, sub: "https://example.it/" });
  const p = Buffer.from(pub, "base64url"), chiave = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64u(p.subarray(1, 33)), y: b64u(p.subarray(33)) }, format: "jwk" });
  assert.ok(crypto.verify("sha256", Buffer.from(a + "." + b), { key: chiave, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
});
