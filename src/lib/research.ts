import { useEffect, useState } from 'react';

import { feed } from './feed';
import type { StockNewsItem } from './types';

export type AnalystFeed = {
  source: string;
  checkedAt?: string;
  counts: { buy: number; hold: number; sell: number; period: string } | null;
  targets: {
    averageTarget: number;
    highTarget: number;
    lowTarget: number;
    currency: string;
    updated: string;
  } | null;
};
type Research = { news: StockNewsItem[] | null; analyst: AnalystFeed | null };
const enabled = true;
const cache = new Map<string, { until: number; data: Research }>();
const pending = new Map<string, Promise<Research>>();
async function getResearch(ticker: string | null): Promise<Research> {
  const key = ticker ?? 'general';
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.data;
  const existing = pending.get(key);
  if (existing) return existing;
  const request = (async () => {
    const data = await feed<Research>('market-research', new URLSearchParams(ticker ? { ticker } : {}));
    for (const [k, item] of cache) if (item.until <= Date.now()) cache.delete(k);
    cache.set(key, { data, until: Date.now() + 55000 });
    return data;
  })();
  pending.set(key, request);
  try {
    return await request;
  } finally {
    pending.delete(key);
  }
}

export function useResearch(ticker: string | null = null) {
  const key = ticker ?? 'general';
  const [state, setState] = useState<{ key: string; data: Research | null; loading: boolean }>({
    key: '',
    data: null,
    loading: enabled,
  });
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const load = () => {
      if (document.hidden) return;
      getResearch(ticker)
        .then((data) => {
          if (active) setState({ key, data, loading: false });
        })
        .catch(() => {
          if (active) setState({ key, data: null, loading: false });
        });
    };
    load();
    document.addEventListener('visibilitychange', load);
    const timer = window.setInterval(load, 60_000);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', load);
      window.clearInterval(timer);
    };
  }, [ticker, key]);
  const data = state.key === key ? state.data : null;

  return {
    news: (data?.news ?? []).filter((n) => n.dataSource === 'market' && /^https?:\/\//i.test(n.url)),
    analyst: data?.analyst ?? null,
    loading: enabled && (state.key !== key || state.loading),
    newsUnavailable: enabled && state.key === key && !data?.news,

    researchEnabled: enabled,
  };
}
