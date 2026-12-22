import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
test('push displays correct price units and recovers when the old tab disappears', async () => {
  const handlers = {};
  const origin = 'https://example.test';
  let notification, opened;
  const self = {
    location: { origin },
    addEventListener: (key, fn) => { handlers[key] = fn; },
    registration: { showNotification: async (_, data) => { notification = data; } },
  };
  const clients = {
    matchAll: async () => [{url:origin, navigate:async () => { throw Error('closed'); }}],
    openWindow: async url => { opened = url; },
  };
  runInNewContext(readFileSync('public/sw.js','utf8'), { self, clients, URL });
  let task;
  const waitUntil = promise => { task = promise; };
  for (const [currency, expected] of [['DKK','≤ 12 DKK'],[null,'−12%']]) {
    handlers.push({waitUntil,data:{json:()=>({ticker:'BTC-DKK',threshold:12,direction:'down',currency})}});
    await task;
    assert.equal(notification.body,expected);
  }
  handlers.notificationclick({waitUntil,notification:{...notification,close(){}}});
  await task;
  assert.equal(opened,origin+'/#alerts/BTC-DKK');
});
