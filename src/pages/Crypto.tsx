import { useState, useEffect } from 'react';
import { AssetPicker } from '@/components/AssetPicker';
import { getAsset } from '@/lib/portfolio';
import { requestQuotes, useMarket, useQuotes } from '@/lib/market';
import { useLang } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { trend } from '@/lib/trend';
import { PriceChart, line } from '@/components/PriceChart';

const coins = {
  BTC: 'Bitcoin',
  ETH: 'Ethereum',
  SOL: 'Solana',
  XRP: 'XRP',
  DOGE: 'Dogecoin',
  ADA: 'Cardano',
};
type Coin = keyof typeof coins;
const keys = Object.keys(coins) as Coin[];

import type { Page } from '@/components/Shell';
export function Crypto({ go }: { go: (page: Page) => void }) {
  const { t } = useLang();
  const [focus, setFocus] = useState('BTC-DKK');
  const { getStock } = useMarket();
  useQuotes('crypto-dkk', [focus, ...keys.map((k) => k + '-DKK')]);
  const live = getStock(focus);
  const asset = getAsset(focus);
  const { formatDateTime, formatPrice, formatPct } = useFormat();
  const [selected, select] = useState<Coin>('BTC');
  const [market, setMarket] = useState<Awaited<ReturnType<typeof requestQuotes>>>();
  useEffect(() => {
    let active = true,
      busy = false;
    const load = async () => {
      if (document.hidden || busy) return;
      busy = true;
      const data = await requestQuotes(
        keys.map((k) => k + '-USD'),
        true,
        '1d',
      ).catch(() => ({ quotes: [] }));
      if (active) setMarket(data);
      busy = false;
    };
    void load();
    const timer = setInterval(load, 30000);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);
  const quote = (k: Coin) =>
    market?.quotes.find(
      (q) => q.ticker === k + '-USD' && q.currency === 'USD' && q.price > 0 && Number.isFinite(q.changePct),
    );
  const current = quote(selected);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{t('nav.crypto')}</h1>
        <p className="mt-1 text-sm text-slate-500">DKK · CoinGecko · 24 h</p>
      </div>
      <div className="card p-4">
        <AssetPicker
          initialKind="crypto"
          onlyKind
          onFallback={(query, kind) => go({ name: 'portfolio', draft: { query, kind } })}
          onPick={(ticker) => {
            setFocus(ticker);
            const code = ticker.split('-')[0] as Coin;
            if (keys.includes(code)) select(code);
          }}
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <strong>
              {asset?.name} ·{' '}
              {live?.dataSource === 'market' ? formatPrice(live.price, 'DKK') : t('feed.none')}
            </strong>
            <p className="text-xs text-slate-500">
              <a href="https://www.coingecko.com/" target="_blank" rel="noreferrer">
                CoinGecko
              </a>{' '}
              · DKK {live?.quoteAt && ' · ' + formatDateTime(live.quoteAt)}{' '}
              {Number.isFinite(live?.dayChangePct) && ' · 24 h ' + formatPct(live!.dayChangePct)}
            </p>
          </div>
          <button className="btn-secondary" onClick={() => go({ name: 'alerts', ticker: focus })}>
            {t('alerts.title')}
          </button>
          <button className="btn-secondary" onClick={() => go({ name: 'news', ticker: focus })}>
            {t('nav.news')}
          </button>
        </div>
      </div>
      <h2 className="font-semibold">{t('asset.charts')} · USD · Yahoo Finance</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {keys.map((k) => {
          const q = quote(k),
            color = trend(q?.changePct ?? 0);
          const series = market?.series?.[k + '-USD'];
          const points =
            series?.c.map((price, i) => ({ price, date: series.t[i] })).filter((p) => p.price > 0) ?? [];
          return (
            <button
              key={k}
              aria-pressed={selected === k}
              onClick={() => {
                select(k);
                setFocus(k + '-DKK');
              }}
              className="card min-w-0 p-3 text-left hover:border-blue-400 aria-pressed:border-blue-600 aria-pressed:ring-1 aria-pressed:ring-blue-600 sm:p-5"
            >
              <span className="flex flex-wrap items-baseline justify-between gap-1">
                <strong>{coins[k]}</strong>
                <span className="text-xs text-slate-500">{k}</span>
              </span>
              {getStock(k + '-DKK')?.dataSource === 'market' && (
                <span className="block text-sm mt-2">{formatPrice(getStock(k + '-DKK')!.price, 'DKK')}</span>
              )}
              {q ? (
                <>
                  <span
                    className="my-2 flex flex-wrap items-center justify-between gap-1 font-semibold"
                    style={{ color }}
                  >
                    {formatPrice(q.price, 'USD')} <span className="text-xs">{formatPct(q.changePct ?? NaN)}</span>
                  </span>
                  {points.length > 1 && (
                    <svg
                      aria-hidden
                      className="my-3 h-10 w-full overflow-visible"
                      viewBox="0 0 240 40"
                      preserveAspectRatio="none"
                    >
                      <path
                        d={line(points, 240, 40).path}
                        stroke={color}
                        fill="none"
                        strokeWidth="1.7"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                  )}
                  <span className="text-xs text-slate-500">{formatDateTime(q.quoteAt)}</span>
                </>
              ) : (
                <span className="block py-4 text-xs">{t(market ? 'feed.none' : 'market.loading')}</span>
              )}
            </button>
          );
        })}
      </div>
      <section className="card p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-bold">
          {coins[selected]} · {selected}/USD
        </h2>
        <button
          className="btn-secondary mb-4"
          onClick={() => go({ name: 'news', ticker: selected + '-USD' })}
        >
          {t('nav.news')} · {coins[selected]} →
        </button>
        <PriceChart
          key={selected}
          ticker={selected + '-USD'}
          currency="USD"
          previous={current?.previousClose ?? undefined}
        />
      </section>
    </div>
  );
}
