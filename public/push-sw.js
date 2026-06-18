// Push-only service worker for Mother Care Journey.
// Not an app-shell cache — it only listens for push events and clicks.

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_e) {
    payload = { title: "Mother Care Journey", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "Mother Care Journey";
  const options = {
    body: payload.body || "",
    data: { url: payload.url || "/" },
    icon: payload.icon || "/icon-192.png",
    badge: payload.badge || "/icon-192.png",
    tag: payload.tag,
    requireInteraction: false,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of allClients) {
        try {
          const url = new URL(client.url);
          if (url.pathname === targetUrl || client.url.endsWith(targetUrl)) {
            await client.focus();
            return;
          }
        } catch (_e) {}
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});
