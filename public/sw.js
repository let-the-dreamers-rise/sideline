// Sideline service worker: shows keeper alerts while the app is closed; a tap opens the game with the exit.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Sideline", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Sideline", {
    body: d.body || "",
    icon: "/icon.svg",
    badge: "/icon.svg",
    tag: d.tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [120, 60, 120],
    data: { url: d.url || "/alerts" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/alerts", self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) if (c.url.startsWith(self.location.origin) && "navigate" in c) { await c.focus(); return c.navigate(url); }
    return self.clients.openWindow(url);
  })());
});
