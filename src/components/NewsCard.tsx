import { TranslateNews } from '@/components/TranslateNews';
import { getAsset } from '@/lib/portfolio';
import { CalendarDays, ExternalLink } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { useFormat } from '@/lib/format';

import type { StockNewsItem } from '@/lib/types';
import type { Page } from './Shell';

export function NewsCard({
  article: n,
  go,
  compact = false,
}: {
  article: StockNewsItem;
  go: (p: Page) => void;
  compact?: boolean;
}) {
  const { t } = useLang();
  const { formatDate, timeAgo } = useFormat();

  return (
    <article
      className={`flex flex-col rounded-xl border border-slate-200 transition hover:border-blue-200 ${compact ? 'p-4' : 'bg-white p-5 hover:shadow-pop'}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
          {t('news.category.' + n.category)}
        </span>
        {n.region && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
            {t('news.category.' + n.region)}
          </span>
        )}

        <span className="flex items-center gap-1 text-xs text-slate-500">
          <CalendarDays className="h-3 w-3" />
          {formatDate(n.publishedAt)}
        </span>
      </div>
      <h3 className="mt-2 text-base font-semibold leading-snug text-navy-900">{n.title}</h3>
      {n.summary && <p className="mt-2 text-sm leading-relaxed text-slate-600">{n.summary}</p>}
      <TranslateNews article={n} />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <div className="flex flex-wrap gap-2">
          {n.tickers.map((ticker) => (
            <button
              key={ticker}
              onClick={() => go({ name: getAsset(ticker)?.kind === 'stock' ? 'stock' : 'news', ticker })}
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-blue-50 hover:text-blue-700"
            >
              {ticker}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">{timeAgo(n.publishedAt)}</span>
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-2 text-xs text-slate-500">
        {
          <>
            {t('detail.sourceLabel')} {n.source} ·{' '}
            <a
              href={n.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
            >
              {t('market.readSource')} <ExternalLink className="h-3 w-3" />
            </a>
          </>
        }
      </p>
    </article>
  );
}
