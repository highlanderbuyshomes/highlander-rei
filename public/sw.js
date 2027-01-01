// Highlander push alerts. No offline caching: this worker only shows notifications and opens them.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Highlander";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: data.url || "/admin" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/admin", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Prefer an open Highlander admin window (never a public page); if it can't be sent there, open a new one.
      const admin = wins.find((w) => {
        const u = new URL(w.url);
        return u.origin === self.location.origin && u.pathname.startsWith("/admin");
      });
      if (admin && "navigate" in admin) {
        const moved = await admin.navigate(url).catch(() => null);
        if (moved) {
          await moved.focus().catch(() => null);
          return;
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
