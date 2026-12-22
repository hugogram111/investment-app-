import { trend } from '@/lib/trend';
import { Bell, Star, ArrowLeft } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useMarket, useHistory } from '@/lib/market';
import { useResearch } from '@/lib/research';
import { PriceChart } from '@/components/PriceChart';
import { ChangeBadge, InfoTip } from '@/components/ui';
import { NewsCard } from '@/components/NewsCard';
import { ResearchPanel } from '@/components/ResearchPanel';
import type { Page } from '@/components/Shell';

interface StockDetailProps {
  ticker: string;
  go: (p: Page) => void;
  isWatched: (t: string) => boolean;
  toggleWatch: (t: string) => void;
}

export function StockDetail({ ticker, go, isWatched, toggleWatch }: StockDetailProps) {
  const { t } = useLang();
  const { formatPrice, formatDateTime } = useFormat();
  const { getStock, state } = useMarket();
  const stock = getStock(ticker);
  const chart = useHistory(ticker, stock?.dataSource === 'market');
  const { news, analyst, loading, newsUnavailable } = useResearch(stock ? ticker : null);
  if (!stock)
    return (
      <div className="card p-8 text-center">
        <p className="text-slate-600">{t('common.notFound')}</p>
        <button onClick={() => go({ name: 'stocks' })} className="btn-primary mt-4">
          {t('detail.back')}
        </button>
      </div>
    );
  const market = stock.dataSource === 'market';
  return (
    <div className="space-y-6">
      <button
        onClick={() => go({ name: 'stocks' })}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('detail.back')}
      </button>
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-navy-900">{stock.name}</h1>
              <button
                onClick={() => toggleWatch(ticker)}
                aria-pressed={isWatched(ticker)}
                aria-label={t(isWatched(ticker) ? 'common.removeWatch' : 'common.addWatch')}
                className={`rounded-full p-2 transition ${isWatched(ticker) ? 'text-amber-500 hover:bg-amber-50' : 'text-slate-300 hover:bg-slate-50'}`}
              >
                <Star className={`h-5 w-5 ${isWatched(ticker) ? 'fill-amber-400' : ''}`} />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {ticker} · {stock.exchange}
            </p>
            <button className="btn-secondary mt-3" onClick={() => go({ name: 'alerts', ticker })}>
              <Bell className="h-4 w-4" /> {t('hero.alert')}
            </button>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-3xl font-bold tracking-tight text-navy-900">
              <span style={{ color: trend(stock.dayChangePct) }}>
                {formatPrice(stock.price, stock.currency)}
              </span>
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 sm:justify-end">
              <ChangeBadge pct={stock.dayChangePct} />
              {stock.quoteAt && (
                <span className="text-xs text-slate-600">
                  {t('market.asof', { date: formatDateTime(stock.quoteAt) })}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">
              {t('detail.prevClose')}
              <InfoTip text={t('detail.prevCloseTip')} />
            </p>
            <p className="mt-0.5 text-lg font-bold text-navy-900">
              {formatPrice(stock.previousClose, stock.currency)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">{t('detail.dataType')}</p>
            <div className="mt-1">
              {market
                ? stock.source + ' · ' + t('market.quote')
                : t(state === 'loading' ? 'market.loading' : 'feed.none')}
            </div>
          </div>
        </div>
        <div className="mt-6">
          <PriceChart ticker={ticker} currency={stock.currency} previous={stock.previousClose} />
        </div>
      </section>
      <ResearchPanel stock={stock} analyst={analyst} points={market ? chart.points : []} loading={loading} />
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-navy-900">
            {t('detail.newsFor')} {stock.name}
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {t(newsUnavailable ? 'market.newsUnavailable' : 'market.originalLanguage')}
        </p>
        {!news.length ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            {t(loading ? 'market.loading' : 'news.noStories')}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {news.map((n) => (
              <NewsCard key={n.id} article={n} go={go} compact />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
