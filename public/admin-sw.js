self.addEventListener("push", (event) => {
  const data = event.data.json();
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title, {
        body: data.body,
        icon: "/images/logo.png",
        tag: data.tag,
        data: { url: data.url },
      }),
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
        for (const client of list)
          if (new URL(client.url).pathname.startsWith("/admin/")) client.postMessage("admin-inbox");
      }),
    ]),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin);
  if (url.origin === self.location.origin && url.pathname.startsWith("/admin/dashboard/")) {
    event.waitUntil(self.clients.openWindow(url.href));
  }
});
