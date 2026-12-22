import { trend } from '@/lib/trend';
import { useLang } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { Disclaimer } from './ui';
import type { AnalystFeed } from '@/lib/research';
import type { Stock, PricePoint } from '@/lib/types';

export function ResearchPanel({
  stock,
  analyst,
  loading,
  points,
}: {
  stock: Stock;
  analyst: AnalystFeed | null;
  loading: boolean;
  points: PricePoint[];
}) {
  const { t } = useLang();
  const { number, formatPrice, formatPct, formatDate, formatDateTime } = useFormat();
  const target = analyst?.targets,
    counts = analyst?.counts;
  const values = target ? [target.highTarget, target.averageTarget, target.lowTarget] : [];
  const valid =
    target &&
    values.every((x) => Number.isFinite(x) && x > 0) &&
    values[0] >= values[1] &&
    values[1] >= values[2];
  const comparable = valid && stock.dataSource === 'market' && stock.currency === target.currency;
  const past = points.filter((p) => p.date < (stock.quoteAt || '').slice(0, 10)).slice(-65);
  const min = Math.min(...values, stock.price, ...past.map((p) => p.price)),
    max = Math.max(...values, stock.price, ...past.map((p) => p.price));
  const y = (v: number) => (max === min ? 110 : 20 + ((max - v) / (max - min)) * 180);
  const mid = Math.min(175, Math.max(45, y(values[1])));
  const positions = [Math.min(mid - 26, y(values[0])), mid, Math.max(mid + 26, y(values[2]))];
  const labels = ['detail.high', 'detail.avgTarget', 'detail.low'];
  const colors = ['#168466', '#275db6', '#ad5d41'];
  const total = counts ? counts.buy + counts.hold + counts.sell : 0;
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-xl font-bold text-navy-900">{t('detail.analystTitle')}</h2>
      {analyst && (
        <p className="mt-1 text-xs text-slate-500">
          {analyst.source === 'Nasdaq' ? (
            <a
              className="text-blue-700 underline"
              target="_blank"
              rel="noopener noreferrer"
              href={
                'https://www.nasdaq.com/market-activity/stocks/' +
                stock.ticker.toLowerCase() +
                '/analyst-research'
              }
            >
              Nasdaq
            </a>
          ) : (
            analyst.source
          )}{' '}
          {analyst.checkedAt && ' · ' + t('feed.checked') + ' ' + formatDateTime(analyst.checkedAt)}{' '}
          {target?.updated && ' · ' + t('common.updated') + ' ' + formatDate(target.updated)}
        </p>
      )}
      {!valid ? (
        <p role="status" className="my-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          {t(loading ? 'common.loading' : 'market.analystUnavailable')}
        </p>
      ) : (
        <>
          {comparable && (
            <div className="my-4 rounded-xl border border-blue-100 bg-slate-50 p-3">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-semibold text-navy-900">
                  {t('feed.last')} ·{' '}
                  <span style={{ color: trend(stock.dayChangePct) }}>
                    {formatPrice(stock.price, stock.currency)}
                  </span>
                </span>
                <span className="text-xs text-slate-500">
                  {stock.quoteAt && formatDateTime(stock.quoteAt)}
                </span>
              </div>
              <svg
                className="my-3 w-full"
                viewBox="0 0 640 220"
                role="img"
                aria-label={[
                  t('feed.last') + ' ' + formatPrice(stock.price, stock.currency),
                  ...values.map((v, i) => t(labels[i]) + ' ' + formatPrice(v, target.currency)),
                ].join(', ')}
              >
                {[20, 65, 110, 155, 200].map((h) => (
                  <line key={h} x1="8" x2="632" y1={h} y2={h} stroke="#dce4ef" />
                ))}
                {past.length > 0 && (
                  <polyline
                    points={[
                      ...past.map((p, i) => 8 + (346 * i) / past.length + ',' + y(p.price)),
                      '354,' + y(stock.price),
                    ].join(' ')}
                    stroke="#71839c"
                    strokeOpacity=".72"
                    strokeWidth="2.6"
                    fill="none"
                  />
                )}
                <path
                  d={'M354 6 V214 M8 ' + y(stock.price) + ' H632'}
                  stroke="#64748b"
                  strokeOpacity=".55"
                  strokeDasharray="5 5"
                  strokeWidth="1.8"
                />
                {values.map((v, i) => (
                  <g key={labels[i]}>
                    <line
                      x1="354"
                      y1={y(stock.price)}
                      x2="525"
                      y2={y(v)}
                      stroke={colors[i]}
                      strokeWidth="2.8"
                      strokeDasharray="8 5"
                    />
                    <circle cx="525" cy={y(v)} r="5" fill={colors[i]} />
                    <path d={'M531 ' + y(v) + ' L544 ' + positions[i]} stroke="#94a3b8" fill="none" />
                    <text x="550" y={positions[i] + 6} fill="#52657d" fontSize="19" fontWeight="500">
                      {number(v, { maximumFractionDigits: 2, notation: v >= 10000 ? 'compact' : 'standard' })}
                    </text>
                  </g>
                ))}
                <circle cx="354" cy={y(stock.price)} r="7" stroke="white" strokeWidth="3" fill="#16386e" />
              </svg>
              <div className="flex justify-between gap-3 text-xs text-slate-500">
                <span>{past.length ? formatDate(past[0].date) : ''}</span>
                <span>{t('feed.guide')}</span>
              </div>
            </div>
          )}
          <div className="my-4 grid gap-3 sm:grid-cols-3">
            {values.map((v, i) => (
              <div
                key={labels[i]}
                className={
                  i === 1
                    ? 'rounded-xl bg-gradient-to-br from-blue-600 to-navy-800 p-4 text-white'
                    : 'rounded-xl border border-slate-200 p-4 text-navy-900'
                }
              >
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: i === 1 ? '#bfdbfe' : colors[i] }}
                  />
                  {t(labels[i])}
                </div>
                <p className="mt-2 text-lg font-bold">{formatPrice(v, target.currency)}</p>
                {comparable && (
                  <p
                    className="inline-block rounded bg-white px-1 text-sm font-bold"
                    style={{ color: trend(v - stock.price) }}
                  >
                    {formatPct((v / stock.price - 1) * 100)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      {counts && total > 0 && (
        <div className="my-5">
          <p className="text-sm font-semibold">
            {t('detail.recommendTitle')}
            {counts.period && ' · ' + formatDate(counts.period)}
          </p>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full">
            {(['buy', 'hold', 'sell'] as const).map((k, i) => (
              <div key={k} style={{ width: (100 * counts[k]) / total + '%', background: colors[i] }} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            {(['buy', 'hold', 'sell'] as const).map((k, i) => (
              <span key={k} style={{ color: colors[i] }}>
                {counts[k]} {t('common.' + k)}
              </span>
            ))}
          </div>
        </div>
      )}
      <Disclaimer />
    </section>
  );
}
