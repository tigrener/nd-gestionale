// Avvisi ai clienti (email + notifiche) di Night and Day Claudi. Gratis, gira nel Google Drive del proprietario.
// Istruzioni passo passo: docs/AVVISI.md — qui non c'è NESSUN segreto e nessuna email da scrivere.
// Chi può usarlo: solo chi è entrato come operatore nella pagina di gestione (lo controllano le regole di Firestore).

const ARCHIVIO = "https://firestore.googleapis.com/v1/projects/nd-fidelizzazione/databases/(default)/documents/";
const PAGINA = "https://tigrener.github.io/nd-gestionale/c/";
const NOME = "Night and Day Claudi";
const SERVIZI = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;

function doPost(e) {
  try {
    const b = JSON.parse((e.postData && e.postData.contents) || "{}");
    if (!operatore(b.idToken)) return risposta({ ok: false, error: "permesso" });
    if (b.action === "stato") return risposta({ ok: true, restano: MailApp.getRemainingDailyQuota(), fermati: fermati() });
    if (b.action === "email") return risposta(email(b));
    if (b.action === "push") return risposta(push(b));
    return risposta({ ok: false, error: "azione" });
  } catch (err) { return risposta({ ok: false, error: String(err) }); }
}

/** solo l'operatore può leggere la raccolta "privato": se la lettura riesce, è lui */
function operatore(idToken) {
  if (!idToken) return false;
  return UrlFetchApp.fetch(ARCHIVIO + "privato?pageSize=1", { headers: { Authorization: "Bearer " + idToken }, muteHttpExceptions: true }).getResponseCode() === 200;
}

function email(b) {
  const fatti = [], errori = [], cache = CacheService.getScriptCache(), stop = fermati();
  const lista = (b.lista || []).slice(0, 25);
  for (let i = 0; i < lista.length; i++) {
    const c = lista[i], k = "m_" + b.invio + "_" + c.uid;
    if (cache.get(k)) { fatti.push(c.uid); continue; } // già partita (risposta persa): mai due volte
    if (stop[c.uid] && stop[c.uid] >= Number(c.ts || 0)) { errori.push(c.uid); continue; }
    if (MailApp.getRemainingDailyQuota() < 1) return { ok: true, fatti: fatti, errori: errori, finiti: true, restano: 0 };
    try {
      const via = ScriptApp.getService().getUrl() + "?u=" + encodeURIComponent(c.uid) + "&f=" + sigillo(c.uid);
      MailApp.sendEmail({ to: String(c.email), subject: String(b.titolo).slice(0, 120), name: NOME,
        body: "Ciao " + c.nome + ",\n\n" + b.testo + "\n\nApri il tuo conto: " + PAGINA + "\n\nNon vuoi più queste email? " + via,
        htmlBody: html(c.nome, b.titolo, b.testo, via) });
      cache.put(k, "1", 21600); fatti.push(c.uid);
    } catch (err) { errori.push(c.uid); }
  }
  return { ok: true, fatti: fatti, errori: errori, restano: MailApp.getRemainingDailyQuota() };
}

function push(b) {
  const lista = (b.lista || []).slice(0, 50).filter(function (x) { return SERVIZI.test(x.endpoint); });
  if (!lista.length) return { ok: true, esiti: [] };
  const r = UrlFetchApp.fetchAll(lista.map(function (x) {
    return { url: x.endpoint, method: "post", contentType: "application/octet-stream", muteHttpExceptions: true, payload: Utilities.base64Decode(x.corpo),
      headers: { Authorization: x.firma, "Content-Encoding": "aes128gcm", TTL: "86400", Urgency: "normal" } };
  }));
  return { ok: true, esiti: r.map(function (x, i) { return { id: lista[i].id, stato: x.getResponseCode() }; }) };
}

// ---------- "Non voglio più queste email" ----------
function proprieta() { return PropertiesService.getScriptProperties(); }
function sigillo(uid) {
  let s = proprieta().getProperty("SIGILLO"); if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); proprieta().setProperty("SIGILLO", s); }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(uid, s)).replace(/=+$/, "");
}
function fermati() {
  const p = proprieta().getProperties(), o = {};
  Object.keys(p).forEach(function (k) { if (k.indexOf("stop_") === 0) o[k.slice(5)] = Number(p[k]); });
  return o;
}
function doGet(e) {
  const u = String(e.parameter.u || ""), f = String(e.parameter.f || "");
  if (!u || f !== sigillo(u)) return pagina("<h1>Servizio avvisi attivo</h1>");
  if (e.parameter.ok === "1") { proprieta().setProperty("stop_" + u, String(Date.now())); return pagina("<h1>Fatto</h1><p>Non riceverai più email con le offerte. Il tuo conto e i tuoi punti restano.</p>"); }
  // un tocco di conferma: alcuni programmi di posta aprono i link da soli
  return pagina('<h1>Non vuoi più le nostre email?</h1><p><a target="_top" class="b" href="' + ScriptApp.getService().getUrl() + "?u=" + encodeURIComponent(u) + "&f=" + encodeURIComponent(f) + '&ok=1">Sì, non mandatemele più</a></p>');
}
function pagina(corpo) {
  return HtmlService.createHtmlOutput('<style>body{font:18px Arial,sans-serif;max-width:480px;margin:40px auto;padding:0 16px;text-align:center}.b{display:inline-block;background:#d71a2b;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none}</style>' + corpo)
    .setTitle(NOME).addMetaTag("viewport", "width=device-width,initial-scale=1");
}

// ---------- aspetto dell'email ----------
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function html(nome, titolo, testo, via) {
  return '<div style="background:#f4f1f1;padding:24px 12px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">' +
    '<div style="background:#12060a;color:#fff;padding:18px 24px;font-size:20px;font-weight:bold;border-bottom:4px solid #d71a2b">NIGHT AND DAY CLAUDI</div>' +
    '<div style="padding:24px;color:#1c1214;font-size:17px;line-height:1.5"><p style="margin:0 0 12px">Ciao ' + esc(nome) + ',</p><h1 style="font-size:25px;line-height:1.2;margin:0 0 12px">' + esc(titolo) + '</h1><p style="margin:0 0 22px">' + esc(testo).replace(/\n/g, "<br>") + '</p>' +
    '<a href="' + PAGINA + '" style="display:inline-block;background:#d71a2b;color:#fff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:10px">Apri il tuo conto</a></div>' +
    '<div style="padding:16px 24px;color:#6b5a5e;font-size:13px;border-top:1px solid #eadfe1">Ricevi questa email perché hai accettato le nostre offerte. <a href="' + esc(via) + '" style="color:#6b5a5e">Non voglio più riceverle</a></div></div></div>';
}
function risposta(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
