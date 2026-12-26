// Notifications only. Nothing is cached and no request passes through here, so the app is always the live one.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let m; try { m = e.data.json(); } catch { return; }
  const open = await self.clients.matchAll({ type: 'window' });
  if (m.tag !== 'test' && open.some((c) => c.focused)) return;  // they are looking at the app: it says so itself
  await self.registration.showNotification(m.title, { body: m.body, tag: m.tag, renotify: true, icon: '/icons/192.png', badge: '/icons/badge.png', data: { path: m.path } });
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const path = e.notification.data?.path; const url = new URL(typeof path === 'string' && /^\/[^/\\]/.test(path) ? path : '/', self.location.origin).href;
  e.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = open.find((x) => x.url === url) ?? open[0]; if (!c) return self.clients.openWindow(url);
    await c.focus(); if (c.url !== url) c.postMessage({ go: new URL(url).pathname });  // the app moves by itself, so a running room keeps playing
  })());
});
