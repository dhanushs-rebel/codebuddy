/* CodeBuddy service worker — handles Web Push notifications and deep-link opens. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'CodeBuddy', body: event.data ? event.data.text() : 'Time to solve today’s coding problem!' };
  }

  const title = data.title || 'CodeBuddy';
  const options = {
    body: data.body || 'Your coding streak is waiting. Complete one problem today!',
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: data.tag || 'codebuddy-reminder',
    renotify: true,
    requireInteraction: false,
    data: { url: data.url || '/' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
