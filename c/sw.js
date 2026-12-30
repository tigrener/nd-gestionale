// Solo notifiche per i clienti: non salva copie e non tocca le pagine (niente "fetch").
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let m = {}; try { m = e.data.json(); } catch { /* messaggio vuoto: uso il testo generico */ }
  e.waitUntil(self.registration.showNotification(m.t || "Night and Day Claudi", { body: m.x || "C'è una novità per te.", icon: "icona-180.png", badge: "distintivo.png", tag: m.id || "avviso" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (l) => {
    const url = self.registration.scope, w = l.find((x) => x.url.startsWith(url));
    if (!w) return self.clients.openWindow(`${url}#conto`); // direttamente sul coupon
    await w.focus(); w.postMessage("aggiorna");
  }));
});
