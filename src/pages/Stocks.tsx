import { trend } from '@/lib/trend';
import { matchStocks } from '@/lib/marketData';
import { useQuotes } from '@/lib/market';
import { useLang } from '@/lib/i18n';
import { Star } from 'lucide-react';
import { useMarket } from '@/lib/market';
import { useMemo } from 'react';
import { Search } from 'lucide-react';
import { SourceBadge } from '@/components/ui';
import { useFormat } from '@/lib/format';
import type { Page as PageType } from '@/components/Shell';

type SearchState = { query: string; limit: number };
interface StocksProps {
  search: SearchState;
  setSearch: (state: SearchState) => void;
  go: (p: PageType) => void;
  isWatched: (ticker: string) => boolean;
  toggleWatch: (ticker: string) => void;
}

export function Stocks({ search, setSearch, go, isWatched, toggleWatch }: StocksProps) {
  const { t } = useLang();
  const { stocks } = useMarket();
  const { query, limit } = search;
  const matches = useMemo(() => matchStocks(query, stocks), [query, stocks]);
  const filtered = matches.slice(0, limit);
  useQuotes(
    'search',
    filtered.map((s) => s.ticker),
  );
  const { formatDateTime, formatPct, formatPrice } = useFormat();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{t('stocks.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('stocks.sub')}</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input
          value={query}
          onChange={(e) => {
            setSearch({ limit: 10, query: e.target.value });
          }}
          type="search"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim() && filtered.length && !e.nativeEvent.isComposing)
              go({ name: 'stock', ticker: filtered[0].ticker });
          }}
          maxLength={200}
          className="input pl-10"
          placeholder={t('search.ph')}
          aria-label={t('search.ph')}
        />
      </div>
      <p className="text-xs text-slate-500" aria-live="polite">
        {filtered.length} / {matches.length}
      </p>
      <div className="card overflow-hidden">
        <div className="hidden grid-cols-12 gap-4 border-b border-slate-100 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400 sm:grid">
          <span className="col-span-5">{t('stocks.colCompany')}</span>
          <span className="col-span-2 text-right">{t('stocks.colPrice')}</span>
          <span className="col-span-2 text-right">{t('stocks.colToday')}</span>
          <span className="col-span-2 text-right">{t('common.updated')}</span>
          <span className="col-span-1 text-right">{t('stocks.colFollow')}</span>
        </div>
        <div className="divide-y divide-slate-100">
          {!filtered.length && (
            <p className="p-6 text-center text-sm text-slate-500">{t('search.noResults')}</p>
          )}
          {filtered.map((s) => (
            <div key={s.ticker} className="grid grid-cols-12 items-center gap-2 px-4 py-3.5 sm:px-5 sm:gap-4">
              <button
                onClick={() => go({ name: 'stock', ticker: s.ticker })}
                className="col-span-7 min-w-0 text-left sm:col-span-5"
              >
                <span className="block truncate text-sm font-semibold text-navy-900 hover:text-blue-700">
                  {s.name}
                </span>
                <span className="text-xs text-slate-500">
                  {s.ticker} · {s.exchange}
                </span>
              </button>
              <span className="col-span-5 text-right text-sm font-semibold sm:col-span-2">
                <span style={{ color: trend(s.dayChangePct) }}>{formatPrice(s.price, s.currency)}</span>
                <span className="mt-1 block">
                  <SourceBadge source={s.dataSource} quoteAt={s.quoteAt} compact />
                </span>
              </span>
              <span
                className={`col-span-7 self-center text-left sm:text-right text-xs font-bold sm:col-span-2 ${
                  !Number.isFinite(s.dayChangePct) || s.dayChangePct === 0
                    ? 'text-slate-500'
                    : s.dayChangePct > 0
                      ? 'text-emerald-600'
                      : 'text-red-600'
                }`}
              >
                <span style={{ color: trend(s.dayChangePct) }}>{formatPct(s.dayChangePct)}</span>
              </span>
              <span className="hidden text-right text-sm text-slate-600 sm:col-span-2 sm:block">
                {s.quoteAt ? formatDateTime(s.quoteAt) : '—'}
              </span>
              <span className="col-span-5 flex justify-end sm:col-span-1">
                <button
                  onClick={() => toggleWatch(s.ticker)}
                  aria-pressed={isWatched(s.ticker)}
                  aria-label={
                    t(isWatched(s.ticker) ? 'common.removeWatch' : 'common.addWatch') + ' · ' + s.name
                  }
                  className={`rounded-full p-2 transition ${
                    isWatched(s.ticker)
                      ? 'text-amber-500 hover:bg-amber-50'
                      : 'text-slate-300 hover:bg-slate-50 hover:text-slate-400'
                  }`}
                >
                  <Star className={`h-4.5 w-4.5 ${isWatched(s.ticker) ? 'fill-amber-400' : ''}`} />
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>

      {limit < matches.length && (
        <button className="btn-secondary" onClick={() => setSearch({ query, limit: limit + 10 })}>
          + 10
        </button>
      )}
      <p className="text-xs leading-relaxed text-slate-400">{t('market.quote')}</p>
    </div>
  );
}
