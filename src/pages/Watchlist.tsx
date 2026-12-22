import { trend } from '@/lib/trend';
import { useLang } from '@/lib/i18n';
import { Star, ArrowRight } from 'lucide-react';
import { useMarket } from '@/lib/market';
import { useAuth } from '@/lib/auth';
import { SourceBadge } from '@/components/ui';
import { useFormat } from '@/lib/format';
import { ChangeBadge } from '@/components/ui';
import type { Page } from '@/components/Shell';
import type { WatchlistItem } from '@/lib/types';

interface WatchlistProps {
  go: (p: Page) => void;
  watchlist: WatchlistItem[];
  loading: boolean;
  toggleWatch: (ticker: string) => void;
}

export function Watchlist({ go, watchlist, loading, toggleWatch }: WatchlistProps) {
  const { t } = useLang();
  const { stocks: STOCKS, getStock } = useMarket();
  const { user } = useAuth();
  const { formatPct, formatPrice, formatDateTime } = useFormat();
  const watched = watchlist
    .map((w) => getStock(w.ticker))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));
  const notWatched = STOCKS.filter((s) => !watchlist.some((w) => w.ticker === s.ticker));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{t('watch.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t(user ? 'account.cloud' : 'account.local')}</p>
      </div>

      <section className="card p-5">
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-400">{t('common.loading')}</p>
        ) : watched.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
            <Star className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm text-slate-500">{t('watch.empty')}</p>
            <button onClick={() => go({ name: 'stocks' })} className="btn-primary mt-4">
              {t('watch.browse')}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {watched.map((s) => (
              <div key={s.ticker} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <button
                  onClick={() => go({ name: 'stock', ticker: s.ticker })}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-sm font-semibold text-navy-900 hover:text-blue-700">
                    {s.name}
                  </span>
                  <span className="text-xs text-slate-500">
                    {s.ticker} · {s.exchange}{' '}
                    <SourceBadge source={s.dataSource} quoteAt={s.quoteAt} compact />
                  </span>
                  {s.quoteAt && (
                    <span className="block text-xs text-slate-500">{formatDateTime(s.quoteAt)}</span>
                  )}
                </button>
                <span className="text-sm font-semibold">
                  <span style={{ color: trend(s.dayChangePct) }}>{formatPrice(s.price, s.currency)}</span>
                </span>
                <ChangeBadge pct={s.dayChangePct} size="sm" />
                <button
                  onClick={() => toggleWatch(s.ticker)}
                  className="rounded-full p-2 text-slate-300 transition hover:bg-red-50 hover:text-red-500"
                  aria-label={t('common.removeWatch') + ' · ' + s.name}
                >
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {watched.length > 0 && notWatched.length > 0 && (
        <section className="card p-5">
          <h2 className="text-sm font-bold text-navy-900">{t('watch.addMore')}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {notWatched.slice(0, 8).map((s) => (
              <button
                key={s.ticker}
                onClick={() => toggleWatch(s.ticker)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-700"
              >
                <Star className="h-3 w-3" />
                {s.name} <SourceBadge source={s.dataSource} compact />
                <span
                  className={
                    !s.dayChangePct
                      ? 'text-slate-500'
                      : s.dayChangePct > 0
                        ? 'text-emerald-600'
                        : 'text-red-600'
                  }
                >
                  <span style={{ color: trend(s.dayChangePct) }}>{formatPct(s.dayChangePct)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
