// Service worker: aplikacja otwiera się szybko i działa jako „zainstalowana”.
// Dane (/api/...) zawsze z serwera; pliki strony z sieci, a gdy sieci brak — z pamięci.
const CACHE = "wyscig-60k-v12";
// ścieżki względne → działa w katalogu głównym i w podfolderze (np. /wyscig/)
const ASSETS = [
  "./",
  "static/style.css",
  "static/app.js",
  "static/manifest.webmanifest",
  "static/icons/icon-192.png",
  "static/icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // nie zapisujemy przekierowań (np. na /login) ani dźwięków
        if (res.ok && !res.redirected && !url.pathname.endsWith("/login") && !url.pathname.includes("/static/sounds/")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

// ---------- powiadomienia push o wpłatach ----------
self.addEventListener("push", (e) => {
  let msg = {};
  try { msg = e.data ? e.data.json() : {}; } catch (_) { msg = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(msg.title || "💸 Nowa wpłata!", {
    body: msg.body || "Ktoś właśnie wrzucił hajs. Sprawdź, kto prowadzi 👀",
    icon: "static/icons/icon-192.png",
    badge: "static/icons/favicon-32.png",
    tag: msg.tag || "wplata",
    renotify: true,
    data: { url: self.registration.scope },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if (c.url.startsWith(self.registration.scope) && "focus" in c) return c.focus();
      return self.clients.openWindow(url);
    })
  );
});
