// Vaelorath Standard Web Push Service Worker (VAPID)

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { body: event.data.text() };
    }
  }

  const title = data.title || '⚔️ Vaelorath';
  const tag = data.tag || 'vaelorath';
  const options = {
    body: data.body || '',
    icon: data.icon || '/assets/logo-192.png',
    badge: data.badge || '/assets/logo-192.png',
    tag,
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: data.url || '/hero' },
  };

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const hasFocusedVisibleClient = windowClients.some(
        (c) => c.focused && c.visibilityState === 'visible',
      );
      if (hasFocusedVisibleClient && tag && tag.startsWith('timer-')) {
        // Foreground tab handles live timer completion directly without double OS chime
        return undefined;
      }
      return self.registration.showNotification(title, options);
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/hero';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate?.(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
