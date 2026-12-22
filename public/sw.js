/* Only notification handling; never caches account data or page content. */
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data?.json() || {};
  } catch {
    /* malformed message */
  }
  const ticker =
    typeof payload.ticker === 'string' && /^[A-Z0-9.-]{1,15}$/.test(payload.ticker) ? payload.ticker : '';
  const threshold =
    typeof payload.threshold === 'number' && Number.isFinite(payload.threshold) ? payload.threshold : null;
  const direction = payload.direction === 'down' ? '−' : '+';
  event.waitUntil(
    self.registration.showNotification('Klarsyn' + (ticker ? ' · ' + ticker : ''), {
      body:
        ticker && threshold !== null
          ? payload.currency
            ? (payload.direction === 'down' ? '≤ ' : '≥ ') + threshold + ' ' + payload.currency
            : direction + threshold + '%'
          : '',
      icon: '/favicon.svg',
      tag: typeof payload.id === 'string' ? payload.id : undefined,
      data: { ticker },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const ticker = event.notification.data?.ticker;
  const url = new URL(
    ticker && /^[A-Z0-9.-]{1,15}$/.test(ticker) ? '/#alerts/' + ticker : '/#alerts',
    self.location.origin,
  ).href;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        const target = await existing.navigate(url).catch(() => null);
        if (target) return target.focus();
      }
      return clients.openWindow(url);
    }),
  );
});
