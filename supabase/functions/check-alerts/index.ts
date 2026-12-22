import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import webpush from 'npm:web-push@3.6.7';

// Called exclusively by a trusted server scheduler. All account access is
// through the service role. Never put these credentials in frontend variables.
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a),
    y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
import listings from '../_shared/listings.json' with { type: 'json' };
import catalog from '../_shared/catalog.json' with { type: 'json' };
import extras from '../_shared/assets.json' with { type: 'json' };
const metadata: Record<string, { is_manual?: boolean; currency: string }> = catalog;
function currency(t: string) {
  if (Object.hasOwn(listings, t)) return (listings as Record<string, string[]>)[t][2];
  if (Object.hasOwn(extras, t) && !metadata[t]?.is_manual) return metadata[t]?.currency ?? 'USD';
}
function validEndpoint(value: string) {
  try {
    const url = new URL(value);
    const hosts = [
      'fcm.googleapis.com',
      'updates.push.services.mozilla.com',
      'web.push.apple.com',
      'wns.windows.com',
    ];
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      hosts.some((h) => url.hostname === h || (h === 'wns.windows.com' && url.hostname.endsWith('.' + h)))
    );
  } catch {
    return false;
  }
}
Deno.serve(async (req: Request) => {
  const secret = Deno.env.get('ALERT_CHECK_SECRET');
  if (
    req.method !== 'POST' ||
    !secret ||
    !sameSecret(req.headers.get('x-alert-secret') ?? '', secret) ||
    Deno.env.get('ENABLE_BACKGROUND_ALERTS') !== 'true'
  )
    return new Response('Not found', { status: 404 });
  const url = Deno.env.get('SUPABASE_URL'),
    serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return new Response('Not configured', { status: 503 });
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY'),
    vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY'),
    contact = Deno.env.get('VAPID_SUBJECT');
  const pushEnabled = !!(vapidPublic && vapidPrivate && contact);
  try {
    if (pushEnabled) webpush.setVapidDetails(contact!, vapidPublic!, vapidPrivate!);
    let processed = 0,
      fired = 0,
      delivered = 0;

    async function send(
      sub: { endpoint: string; p256dh: string; auth: string },
      owner: string,
      payload: unknown,
    ) {
      if (!validEndpoint(sub.endpoint)) return 'invalid';
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload),
          { TTL: 300, timeout: 5000 },
        );
        delivered++;
        return 'sent';
      } catch (e) {
        failures++;
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 410 || status === 404) {
          await db.from('push_subscriptions').delete().eq('user_id', owner).eq('endpoint', sub.endpoint);
          return 'invalid';
        }
        return 'retry';
      }
    }
    if (pushEnabled) {
      const { data: jobs, error } = await db.rpc('take_push_retries');
      if (error) failures++;
      for (const job of jobs ?? []) {
        const { data: sub, error: lookup } = await db
          .from('push_subscriptions')
          .select('endpoint,p256dh,auth')
          .eq('user_id', job.user_id)
          .eq('endpoint', job.endpoint)
          .maybeSingle();
        if (lookup) {
          failures++;
          continue;
        }
        if (!sub || (await send(sub, job.user_id, job.payload)) !== 'retry') {
          const { error } = await db
            .from('push_retry')
            .delete()
            .eq('alert_id', job.alert_id)
            .eq('endpoint', job.endpoint);
          if (error) failures++;
        }
      }
    }
    const symbols = new Set<string>();
    let cursor = '';
    for (;;) {
      let query = db
        .from('price_alerts')
        .select('id,ticker')
        .is('triggered_at', null)
        .not('user_id', 'is', null)
        .order('id')
        .limit(500);
      if (cursor) query = query.gt('id', cursor);
      const { data, error } = await query;
      if (error) throw error;
      if (!data?.length) break;
      for (const row of data) if (currency(row.ticker)) symbols.add(row.ticker);
      cursor = data[data.length - 1].id;
    }
    const allowed = [...symbols];
    let failures = 0;
    const quotes = new Map<string, { changePct: number; quoteAt: string; price: number; currency: string }>();
    for (let i = 0; i < allowed.length; i += 10) {
      const query = new URLSearchParams({
        tickers: allowed.slice(i, i + 10).join(','),
        range: '1d',
        interval: '5m',
      });
      let result;
      try {
        const response = await fetch(url + '/functions/v1/market-quotes?' + query, {
          headers: { Authorization: 'Bearer ' + serviceKey, apikey: serviceKey },
          signal: AbortSignal.timeout(25000),
        });
        if (!response.ok) throw Error('Quote batch unavailable');
        result = await response.json();
        if (!Array.isArray(result?.quotes)) throw Error('Invalid quote batch');
      } catch {
        failures++;
        continue;
      }
      for (const q of result.quotes ?? []) {
        const ms = Date.parse(q.quoteAt);
        if (
          Number.isFinite(q.price) &&
          q.price > 0 &&
          currency(q.ticker) === q.currency &&
          Number.isFinite(ms) &&
          Date.now() - ms <= 1800000 &&
          ms <= Date.now() + 60000
        )
          quotes.set(q.ticker, q);
      }
    }
    // Query only reached alerts; an untriggered backlog cannot starve the next run.
    for (const ticker of allowed) {
      const quote = quotes.get(ticker);
      if (!quote || !/^[A-Z]{3}$/.test(quote.currency)) continue;
      const rules = [
        `and(direction.eq.up,target_price.lte.${quote.price},target_currency.eq.${quote.currency})`,
        `and(direction.eq.down,target_price.gte.${quote.price},target_currency.eq.${quote.currency})`,
      ];
      if (Number.isFinite(quote.changePct) && quote.changePct !== 0)
        rules.push(
          `and(direction.eq.${quote.changePct > 0 ? 'up' : 'down'},threshold_pct.lte.${Math.abs(quote.changePct)})`,
        );
      let after = '';
      for (;;) {
        let matched = db
          .from('price_alerts')
          .select('id,user_id,ticker,direction,threshold_pct,target_price,target_currency,created_at')
          .eq('ticker', ticker)
          .or(rules.join(','))
          .lte('created_at', quote.quoteAt)
          .is('triggered_at', null)
          .not('user_id', 'is', null)
          .order('id')
          .limit(100);
        if (after) matched = matched.gt('id', after);
        const { data: alerts, error } = await matched;
        if (error) throw error;
        if (!alerts?.length) break;
        after = alerts[alerts.length - 1].id;
        for (const alert of alerts) {
          if (Date.now() - Date.parse(quote.quoteAt) > 1800000) break;
          processed++;
          const { data: subscriptions, error: subscriptionError } = pushEnabled
            ? await db.from('push_subscriptions').select('endpoint,p256dh,auth').eq('user_id', alert.user_id)
            : { data: [], error: null };
          if (subscriptionError) {
            failures++;
            continue;
          }

          const { data: winner, error: updateError } = await db
            .from('price_alerts')
            .update({ triggered_at: new Date().toISOString() })
            .eq('id', alert.id)
            .is('triggered_at', null)
            .select('id');
          if (updateError) {
            failures++;
            continue;
          }
          if (!winner?.length) continue;
          fired++;
          if (!pushEnabled) continue;
          for (const sub of subscriptions ?? []) {
            if (!validEndpoint(sub.endpoint)) continue;
            const payload = {
              id: alert.id,
              ticker: alert.ticker,
              direction: alert.direction,
              threshold: Number(alert.target_price ?? alert.threshold_pct),
              currency: alert.target_currency,
            };
            const outcome = await send(sub, alert.user_id, payload);
            if (outcome === 'retry') {
              const { error } = await db
                .from('push_retry')
                .upsert({ alert_id: alert.id, user_id: alert.user_id, endpoint: sub.endpoint, payload });
              if (error) failures++;
            }
          }
        }
        if (Date.now() - Date.parse(quote.quoteAt) > 1800000) break;
      }
    }
    return Response.json({ processed, fired, delivered, failures });
  } catch {
    return new Response('Alert check failed', { status: 500 });
  }
});
