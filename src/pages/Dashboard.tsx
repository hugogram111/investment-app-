import { TranslateNews } from '@/components/TranslateNews';
import { trend } from '@/lib/trend';
import { useLang } from '@/lib/i18n';
import { HeroChart } from '@/components/PriceChart';
import { StockSearch } from '@/components/StockSearch';
import { ArrowRight, Bell, Clock, Newspaper, Star, TrendingDown, TrendingUp } from 'lucide-react';
import { useMarket } from '@/lib/market';
import { useResearch } from '@/lib/research';

import { useFormat } from '@/lib/format';
import type { Page } from '@/components/Shell';
import type { Stock, WatchlistItem } from '@/lib/types';
import { SourceBadge } from '@/components/ui';

interface DashboardProps {
  go: (p: Page) => void;
  watchlist: WatchlistItem[];
}

function StockRow({ stock, onClick }: { stock: Stock; onClick: () => void }) {
  const { formatPct, formatPrice } = useFormat();
  return (
    <button
      onClick={onClick}
      className="flex w-full min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-slate-900">{stock.name}</span>
        <span className="text-xs text-slate-500">
          {stock.ticker} <SourceBadge source={stock.dataSource} quoteAt={stock.quoteAt} compact />
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-0.5 text-right ">
        <span className="text-sm font-semibold">
          <span style={{ color: trend(stock.dayChangePct) }}>{formatPrice(stock.price, stock.currency)}</span>
        </span>
        <span
          className={`w-16 text-right text-xs font-bold ${
            stock.dayChangePct >= 0 ? 'text-emerald-600' : 'text-red-600'
          }`}
        >
          <span style={{ color: trend(stock.dayChangePct) }}>{formatPct(stock.dayChangePct)}</span>
        </span>
      </span>
    </button>
  );
}

export function Dashboard({ go, watchlist }: DashboardProps) {
  const { t } = useLang();
  const { formatPct, formatPrice, timeAgo, locale, formatDateTime } = useFormat();
  const { stocks, state } = useMarket();
  const { news, newsUnavailable } = useResearch();
  const real = stocks.filter((s) => s.dataSource === 'market');
  const movers = real
    .filter((s) => ['NVDA', 'MSFT', 'AAPL', 'AMZN', 'TSLA', 'META'].includes(s.ticker))
    .sort((a, b) => Math.abs(b.dayChangePct) - Math.abs(a.dayChangePct))
    .slice(0, 4);
  const topNews = news.slice(0, 5);
  // Fixed examples, in the same order as the research hooks.
  const research1 = useResearch('NVDA');
  const research2 = useResearch('MSFT');
  const research3 = useResearch('AAPL');
  const research = [research1, research2, research3];
  const researchEnabled = research1.researchEnabled;
  const interesting = stocks.slice(0, 3).map((stock, i) => ({ stock, result: research[i] }));
  const watched = watchlist
    .map((w) => stocks.find((s) => s.ticker === w.ticker))
    .filter((s): s is Stock => Boolean(s));

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative rounded-3xl bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 px-6 py-8 text-white sm:px-10 sm:py-12">
        <HeroChart />
        <div className="relative max-w-2xl">
          <p className="text-sm font-medium text-blue-300">
            {new Date().toLocaleDateString(locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>
          <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">{t('hero.title')}</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">{t('hero.sub')}</p>
          <StockSearch onPick={(ticker) => go({ name: 'stock', ticker })} />
          <div className="mt-5 flex flex-wrap gap-3">
            <button onClick={() => go({ name: 'stocks' })} className="btn-primary shadow-glow">
              {t('watch.browse')}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => go({ name: 'alerts' })}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
            >
              <Bell className="w-4 h-4" />
              {t('hero.alert')}
            </button>
          </div>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-blue-500/20 px-3 py-1 text-xs text-amber-200 ring-1 ring-blue-400/30">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            {t(state === 'connected' ? 'market.quote' : state === 'loading' ? 'market.loading' : 'feed.none')}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {['NVDA', 'MSFT', 'AAPL', 'AMZN', 'TSLA', 'META']
          .map((ticker) => stocks.find((s) => s.ticker === ticker)!)
          .map((s) => (
            <button
              key={s.ticker}
              onClick={() => go({ name: 'stock', ticker: s.ticker })}
              className="card p-3 text-left"
            >
              <strong>{s.ticker}</strong>
              <p className="text-sm">
                <span style={{ color: trend(s.dayChangePct) }}>{formatPrice(s.price, s.currency)}</span>
              </p>
              <p className="text-xs font-semibold text-slate-600">
                <span style={{ color: trend(s.dayChangePct) }}>{formatPct(s.dayChangePct)}</span>
              </p>
              {s.quoteAt && (
                <p className="mt-1 text-[11px] text-slate-500">
                  {t('market.asof', { date: formatDateTime(s.quoteAt) })}
                </p>
              )}
            </button>
          ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Watchlist */}
        <section className="card min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
              <Star className="w-4 h-4 text-amber-500" />
              {t('home.watchTitle')}
            </h2>
            <button
              onClick={() => go({ name: 'watchlist' })}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              {t('home.manage')}
            </button>
          </div>
          {watched.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center">
              <p className="text-sm text-slate-500">{t('home.watchEmpty')}</p>
              <button
                onClick={() => go({ name: 'stocks' })}
                className="mt-3 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                {t('home.watchEmptyCta')}
              </button>
            </div>
          ) : (
            <div className="mt-2 divide-y divide-slate-100">
              {watched.map((s) => (
                <StockRow key={s.ticker} stock={s} onClick={() => go({ name: 'stock', ticker: s.ticker })} />
              ))}
            </div>
          )}
        </section>

        {/* Biggest movers */}
        <section className="card min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              {t('home.moversTitle')}
            </h2>
            <SourceBadge source={movers.length ? 'market' : 'unavailable'} compact />
          </div>
          <div className="mt-2 divide-y divide-slate-100">
            {!movers.length && <p className="py-3 text-sm text-slate-500">{t('feed.none')}</p>}
            {movers.map((s) => (
              <StockRow key={s.ticker} stock={s} onClick={() => go({ name: 'stock', ticker: s.ticker })} />
            ))}
          </div>
          <p className="mt-3 flex items-center gap-1 text-xs text-slate-400">
            <TrendingDown className="w-3.5 h-3.5" />
            {t('home.moversNote')}
          </p>
        </section>

        {/* Interesting analyst predictions */}
        <section className="card min-w-0 p-5">
          <h2 className="text-base font-bold text-navy-900">
            {t(researchEnabled ? 'market.sourceOpinion' : 'market.demoAnalysts')}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {t(researchEnabled ? 'detail.disclaimer' : 'market.demoAnalystsNote')}
          </p>
          <div className="mt-3 space-y-3">
            {interesting.map(({ stock, result }) => {
              const actual = result.analyst?.targets;
              const count = result.analyst?.counts;
              return (
                <button
                  key={stock.ticker}
                  onClick={() => go({ name: 'stock', ticker: stock.ticker })}
                  className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
                >
                  <span>
                    <span className="block text-sm font-semibold text-navy-900">{stock.name}</span>
                    <span
                      className="text-xs text-slate-500"
                      style={
                        actual && stock.currency === actual.currency && Number.isFinite(stock.price)
                          ? { color: trend(actual.averageTarget - stock.price) }
                          : undefined
                      }
                    >
                      {actual
                        ? t('home.target') +
                          ' ' +
                          formatPrice(actual.averageTarget, actual.currency) +
                          ' · ' +
                          result.analyst?.source
                        : researchEnabled
                          ? t(result.loading ? 'market.loading' : 'market.noTarget')
                          : t('market.noTarget')}
                      {count ? ' · ' + (count.buy + count.hold + count.sell) + ' ' + t('home.analysts') : ''}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">{t('home.impliedNote')}</p>
        </section>
      </div>

      {/* Latest news */}
      <section className="card min-w-0 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
            <Newspaper className="w-4 h-4 text-blue-600" />
            {t('home.newsTitle')}
          </h2>
          <button
            onClick={() => go({ name: 'news' })}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            {t('home.newsAll')}
          </button>
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {topNews.map((n) => (
            <article
              key={n.id}
              className="group flex flex-col rounded-xl border border-slate-100 p-3.5 transition hover:border-blue-200 hover:shadow-pop"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                  {t('news.category.' + n.category)}
                </span>
                <span className="text-[11px] text-slate-400">{timeAgo(n.publishedAt)}</span>
                <span className="text-xs text-slate-600">{n.source}</span>
              </div>
              <h3 className="mt-2 text-sm font-semibold leading-snug text-navy-900 group-hover:text-blue-700">
                {n.dataSource === 'market' ? (
                  <a href={n.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {n.title}
                  </a>
                ) : (
                  n.title
                )}
              </h3>
              <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-500">{n.summary}</p>
              <TranslateNews article={n} />
              {n.tickers[0] && (
                <button
                  onClick={() => go({ name: 'stock', ticker: n.tickers[0] })}
                  className="mt-auto pt-2 text-left text-xs font-semibold text-blue-600"
                >
                  {t('common.view')} {n.tickers[0]} →
                </button>
              )}
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-400">
          {t(newsUnavailable ? 'market.newsUnavailable' : 'market.originalLanguage')}
        </p>
      </section>
    </div>
  );
}
