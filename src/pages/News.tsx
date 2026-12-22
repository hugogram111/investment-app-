import { AssetPicker } from '@/components/AssetPicker';
import { getAsset } from '@/lib/portfolio';
import { useState } from 'react';
import { useLang } from '@/lib/i18n';
import { NEWS_CATEGORIES } from '@/lib/marketData';
import { useResearch } from '@/lib/research';
import { NewsCard } from '@/components/NewsCard';

import type { Page } from '@/components/Shell';

export function News({ go, ticker }: { ticker?: string; go: (p: Page) => void }) {
  const { t, lang } = useLang();
  const asset = getAsset(ticker ?? '');
  const { news, loading, newsUnavailable } = useResearch(asset?.ticker ?? null);
  const [cat, setCat] = useState('All');
  const categories = [
    'All',
    ...NEWS_CATEGORIES.filter((c) => c !== 'All' && news.some((n) => n.category === c || n.region === c)),
    ...(news.some((n) => n.category === 'General') ? ['General'] : []),
  ];
  const effective = categories.includes(cat) ? cat : 'All';
  const filtered =
    effective === 'All' ? news : news.filter((n) => n.region === effective || n.category === effective);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{t('news.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('market.originalLanguage')}</p>
        <div className="mt-2">
          {loading && (
            <span role="status" className="ml-2 text-xs text-slate-500">
              {t('market.loading')}
            </span>
          )}
          {newsUnavailable && <p className="mt-1 text-xs text-amber-800">{t('market.newsUnavailable')}</p>}
        </div>
      </div>
      <div className="card p-4 space-y-3">
        <AssetPicker
          onFallback={(query, kind) => go({ name: 'portfolio', draft: { query, kind } })}
          onPick={(ticker) => {
            setCat('All');
            go({ name: 'news', ticker });
          }}
        />
        <div className="flex items-center flex-wrap gap-3">
          <button
            className={asset ? 'btn-secondary' : 'btn-primary'}
            onClick={() => {
              setCat('All');
              go({ name: 'news' });
            }}
          >
            {lang === 'da' ? 'Hele markedet' : 'All markets'}
          </button>
          {asset && (
            <strong className="text-sm">
              {asset.name} · {asset.ticker}
            </strong>
          )}
        </div>
      </div>
      {asset?.kind === 'fund' && (
        <p className="text-sm text-slate-600">
          {lang === 'da'
            ? 'Fondsnyheder fra de seneste 180 dage. Nyeste artikler vises først.'
            : 'Fund news from the last 180 days, newest first.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            aria-pressed={effective === c}
            onClick={() => setCat(c)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${effective === c ? 'bg-blue-600 text-white shadow-pop' : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'}`}
          >
            {t('news.category.' + c)}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {filtered.map((n) => (
          <NewsCard key={n.id} article={n} go={go} />
        ))}
      </div>
      {!loading && !newsUnavailable && !filtered.length && (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          {t('news.noStories')}
        </p>
      )}
    </div>
  );
}
