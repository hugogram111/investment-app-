import { alertReached } from '@/lib/alertRules';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { useMarket } from './market';
import type { PriceAlert, WatchlistItem } from './types';

function readLocal<T>(key: string): T[] {
  const raw = localStorage.getItem(key) ?? '[]';
  const data: unknown = JSON.parse(raw);
  if (Array.isArray(data) && !localStorage.getItem(key + '-v3')) {
    for (const row of data) if (row?.ticker === 'ASML') row.ticker = 'ASML.AS';
    if (data.length) localStorage.setItem(key, JSON.stringify(data));
    localStorage.setItem(key + '-v3', '1');
  }
  if (!Array.isArray(data) || data.some(row => !row || typeof row.id !== 'string' || typeof row.ticker !== 'string')) {
    throw new Error('Invalid local records');
  }
  return data as T[];
}
function writeLocal<T>(key: string, items: T[]): void {
  localStorage.setItem(key, JSON.stringify(items));
}
const WATCH_KEY = 'iw-private-watchlist-v2';
const ALERTS_KEY = 'iw-private-alerts-v2';
const id = () => crypto.randomUUID();

function usePrivateRows<T extends { id: string }>(table: string, key: string, ascending = true) {
  const { user, loading: authLoading } = useAuth();
  const owner = user?.id ?? null;
  const [state, setState] = useState<{ owner: string | null; items: T[] }>({ owner: null, items: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const sequence = useRef({ value: 0 }).current;
  const refresh = useCallback(async () => {
    if (authLoading || currentOwner.current !== owner) return;
    const request = ++sequence.value;
    const latest = () => currentOwner.current === owner && sequence.value === request;
    setLoading(true);
    try {
      if (owner && supabase) {
        const items: T[] = [];
        while (latest()) {
          const { data, error: dbError, count } = await supabase.from(table)
            .select('*', { count: 'exact' }).eq('user_id', owner)
            .order('created_at', { ascending }).order('id')
            .range(items.length, items.length + 499);
          if (dbError) throw dbError;
          if (!data?.length) break;
          items.push(...(data as T[]));
          if (count === null || items.length >= count) break;
        }
        if (latest()) setState({ owner, items });
      } else {
        const items = readLocal<T>(key);
        if (latest()) setState({ owner, items });
      }
      if (latest()) setError(false);
    } catch {
      if (latest()) setError(true);
    } finally {
      if (latest()) setLoading(false);
    }
  }, [owner, authLoading, table, key, ascending, sequence]);
  useEffect(() => {
    void refresh();
    const onStorage = (event: StorageEvent) => {
      if (!owner && (event.key === key || event.key === null)) void refresh();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      sequence.value++;
      window.removeEventListener('storage', onStorage);
    };
  }, [refresh, owner, key, sequence]);
  const change = useCallback(
    async (db: () => PromiseLike<{ error: unknown }>, guest: (items: T[]) => T[]) => {
      if (authLoading) throw new Error('Account loading');
      try {
        if (owner && supabase) {
          const result = await db();
          if (result.error) throw result.error;
        } else writeLocal(key, guest(readLocal<T>(key)));
        await refresh();
      } catch (e) {
        if (currentOwner.current === owner) setError(true);
        throw e;
      }
    },
    [owner, key, authLoading, refresh],
  );
  const items = state.owner === owner && !authLoading ? state.items : [];
  return { items, loading: loading || authLoading || state.owner !== owner, error, refresh, change, owner };
}

export function useWatchlist() {
  const { items, loading, error, refresh, change, owner } = usePrivateRows<WatchlistItem>(
    'watchlist_items',
    WATCH_KEY,
  );
  const add = useCallback(
    async (ticker: string) => {
      await change(
        () =>
          supabase!
            .from('watchlist_items')
            .upsert({ ticker, user_id: owner }, { onConflict: 'user_id,ticker', ignoreDuplicates: true }),
        (rows) =>
          rows.some((r) => r.ticker === ticker)
            ? rows
            : [...rows, { id: id(), ticker, created_at: new Date().toISOString() }],
      );
    },
    [change, owner],
  );
  const remove = useCallback(
    async (ticker: string) => {
      await change(
        () => supabase!.from('watchlist_items').delete().eq('user_id', owner).eq('ticker', ticker),
        (rows) => rows.filter((r) => r.ticker !== ticker),
      );
    },
    [change, owner],
  );
  const has = useCallback((ticker: string) => items.some((i) => i.ticker === ticker), [items]);
  return { items, loading, error, add, remove, has, refresh };
}

export function useAlerts() {
  const {
    items: alerts,
    loading,
    error,
    refresh,
    change,
    owner,
  } = usePrivateRows<PriceAlert>('price_alerts', ALERTS_KEY, false);
  useEffect(() => {
    if (!owner) return;
    const timer = window.setInterval(() => {
      void refresh();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [owner, refresh]);
  const add = useCallback(
    async (ticker: string, up: number | null, down: number | null, currency?: string) => {
      const entries: TriggeredInput[] = [];
      for (const [direction, n] of [
        ['up', up],
        ['down', down],
      ] as const) {
        if (n === null) continue;
        if (!Number.isFinite(n) || n <= 0 || (!currency && n > 1000)) throw Error('Invalid threshold');
        entries.push(
          currency
            ? { ticker, direction, threshold_pct: null, target_price: n, target_currency: currency }
            : { ticker, direction, threshold_pct: n },
        );
      }
      if (!entries.length) throw Error('Missing threshold');
      const created_at = new Date().toISOString();
      await change(
        () => supabase!.from('price_alerts').insert(entries.map((row) => ({ ...row, user_id: owner }))),
        (rows) => [...entries.map((row) => ({ ...row, id: id(), created_at, triggered_at: null })), ...rows],
      );
    },
    [change, owner],
  );
  const remove = useCallback(
    async (rowId: string) => {
      await change(
        () => supabase!.from('price_alerts').delete().eq('user_id', owner).eq('id', rowId),
        (rows) => rows.filter((r) => r.id !== rowId),
      );
    },
    [change, owner],
  );
  const markTriggered = useCallback(
    async (rowId: string) => {
      const time = new Date().toISOString();
      if (owner && supabase) {
        // Only the first tab or background worker to update an active alert wins.
        const { data, error: dbError } = await supabase
          .from('price_alerts')
          .update({ triggered_at: time })
          .eq('user_id', owner)
          .eq('id', rowId)
          .is('triggered_at', null)
          .select('id');
        if (dbError) throw dbError;
        await refresh();
        return !!data?.length;
      }
      const rows = readLocal<PriceAlert>(ALERTS_KEY);
      if (!rows.some((a) => a.id === rowId && !a.triggered_at)) return false;
      writeLocal(
        ALERTS_KEY,
        rows.map((a) => (a.id === rowId ? { ...a, triggered_at: time } : a)),
      );
      await refresh();
      return true;
    },
    [owner, refresh],
  );
  return { alerts, loading, error, add, remove, markTriggered, refresh };
}

type TriggeredInput = Pick<
  PriceAlert,
  'ticker' | 'direction' | 'threshold_pct' | 'target_price' | 'target_currency'
>;
export type TriggeredAlert = TriggeredInput & { id: string };
export function thresholdText(a: TriggeredInput) {
  return a.target_price != null
    ? (a.direction === 'up' ? '≥ ' : '≤ ') + a.target_price + ' ' + a.target_currency
    : (a.direction === 'up' ? '+' : '−') + a.threshold_pct + '%';
}

export function useAlertNotifications(alerts: PriceAlert[], markTriggered: (id: string) => Promise<boolean>) {
  const { user } = useAuth();
  const { getStock } = useMarket();
  const [triggered, setTriggered] = useState<TriggeredAlert[]>([]);
  const pending = useRef(new Set<string>());
  const ownerRef = useRef(user?.id);
  ownerRef.current = user?.id;
  useEffect(() => {
    setTriggered([]);
    pending.current.clear();
    ownerRef.current = user?.id;
    return () => { ownerRef.current = '__unmounted__'; };
  }, [user?.id]);
  useEffect(() => {
    const owner = user?.id;
    async function evaluate() {
      for (const a of alerts) {
        if (ownerRef.current !== owner) return;
        if (a.triggered_at || pending.current.has(a.id)) continue;
        const stock = getStock(a.ticker);
        if (!alertReached(a, stock)) continue;
        pending.current.add(a.id);
        try {
          if ((await markTriggered(a.id)) && ownerRef.current === owner) {
            setTriggered((rows) => [...rows, a]);
            if ('Notification' in window && Notification.permission === 'granted') {
              // A symbol and the user's threshold are language-independent.
              try {
                new Notification('Klarsyn · ' + a.ticker, { body: thresholdText(a) });
              } catch {
                /* mobile browsers may require a service worker */
              }
            }
          }
        } catch {
          /* retry on the next quote */
        } finally {
          pending.current.delete(a.id);
        }
      }
    }
    void evaluate();
  }, [alerts, getStock, markTriggered, user?.id]);
  const dismiss = useCallback(
    (rowId: string) => setTriggered((rows) => rows.filter((x) => x.id !== rowId)),
    [],
  );
  return { triggered, dismiss };
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied';
  if (Notification.permission === 'granted' || Notification.permission === 'denied')
    return Notification.permission;
  return Notification.requestPermission();
}
