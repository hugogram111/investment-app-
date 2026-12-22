import { useId, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { useHistory, periods, type Period } from '@/lib/market';
import { trend } from '@/lib/trend';
import type { PricePoint } from '@/lib/types';

export function line(points: PricePoint[], width: number, height: number) {
  const values = points.map((p) => p.price);
  const low = Math.min(...values),
    high = Math.max(...values);
  const x = (i: number) => (width * i) / Math.max(1, values.length - 1);
  const y = (v: number) => (high === low ? height / 2 : (height * (high - v)) / (high - low));
  const path = values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(v).toFixed(2)).join(' ');
  return { x, y, path, low, high };
}

export function HeroChart() {
  const { points } = useHistory('NVDA', true, '1mo');
  const { path, x, y } = line(points, 960, 205);
  const last = points.length - 1;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
      <svg
        viewBox="0 0 960 300"
        preserveAspectRatio="none"
        className="h-full w-full opacity-30 sm:opacity-70"
      >
        <defs>
          <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#38bdf8" stopOpacity=".4" />
            <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="shade">
            <stop stopColor="#102549" />
            <stop offset="1" stopColor="#102549" stopOpacity="0" />
          </linearGradient>
        </defs>
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} d={'M' + i * 64 + ' 0v300 M0 ' + i * 50 + 'h960'} stroke="#93c5fd" opacity=".09" />
        ))}
        {last > 0 && (
          <g transform="translate(0 42) scale(.98 1)">
            <path d={path + ' L960 260 H0 Z'} fill="url(#wash)" />
            <path d={path} fill="none" stroke="#67d5ff" strokeWidth="2" strokeLinejoin="round" />
            <path
              d={path}
              fill="none"
              stroke="#e0faff"
              strokeWidth="3"
              strokeDasharray="64 1936"
              pathLength="2000"
              className="sweep"
            />
            <circle
              cx={x(last)}
              cy={y(points[last].price)}
              r="5"
              fill="#9eeaff"
              className="motion-safe:animate-pulse"
            />
          </g>
        )}
        <rect width="875" height="300" fill="url(#shade)" />
      </svg>
    </div>
  );
}

export function PriceChart({
  ticker,
  currency,
  previous,
}: {
  ticker: string;
  currency: string;
  previous?: number;
}) {
  const [period, setPeriod] = useState<Period>('1d');
  const [hover, setHover] = useState<number | null>(null);
  const { points, loading, previousClose } = useHistory(ticker, true, period);
  const { t, lang } = useLang();
  const { formatPrice, formatPct, formatDateTime, formatDateShort, number, locale } = useFormat();
  const id = useId();
  const labels = {
    '1d': '1D',
    '5d': '5D',
    '1mo': t('market.month', { n: 1 }),
    '3mo': t('market.month', { n: 3 }),
    '6mo': t('market.month', { n: 6 }),
    '1y': t('chart.year'),
  };
  const last = points.length - 1;
  const i = Math.min(hover ?? last, last);
  const point = points[i];
  const base =
    period === '1d'
      ? previous && previous > 0
        ? previous
        : previousClose && previousClose > 0
          ? previousClose
          : NaN
      : points[0]?.price;
  const delta = point?.price - base;
  const color = trend(delta);
  const { path, x, y, low, high } = line(points, 660, 224);
  const stamp = (date: string) => (date.length === 10 ? formatDateShort(date) : formatDateTime(date));
  const tick = (date: string) =>
    period === '1d'
      ? new Date(date).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
      : formatDateShort(date);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
        {(Object.keys(periods) as Period[]).map((p) => (
          <button
            key={p}
            aria-pressed={period === p}
            onClick={() => {
              setPeriod(p);
              setHover(null);
            }}
            className="flex-1 whitespace-nowrap rounded-lg px-2 py-2 text-xs font-bold text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-800 aria-pressed:shadow-sm"
          >
            {labels[p]}
          </button>
        ))}
      </div>
      {last < 1 ? (
        <p role="status" className="py-12 text-center text-sm text-slate-500">
          {t(loading ? 'market.loading' : 'market.missingHistory')}
        </p>
      ) : (
        <>
          <div className="my-4 flex flex-wrap items-end justify-between gap-2 text-sm">
            <div>
              <p className="text-xs text-slate-500">{stamp(point.date)}</p>
              <strong className="text-lg" style={{ color }}>
                {formatPrice(point.price, currency)}
              </strong>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">{t('chart.range')}</p>
              <strong style={{ color }}>
                {delta > 0 ? '+' : ''}
                {formatPrice(Math.abs(base) >= 1 ? Math.round(delta * 100) / 100 : delta, currency)} · {formatPct((100 * delta) / base)}
              </strong>
            </div>
          </div>
          <div className="relative mr-16 mt-6">
            {[0, 1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="pointer-events-none absolute w-full border-t border-slate-100"
                style={{ top: n * 25 + '%' }}
              >
                <span className="absolute left-full ml-2 -translate-y-1/2 text-[10px] text-slate-500 sm:text-xs">
                  {number(high - ((high - low) * n) / 4, { maximumFractionDigits: high < 1 ? 5 : 2 })}
                </span>
              </div>
            ))}
            <svg
              role="slider"
              aria-label={ticker + ' · ' + labels[period]}
              aria-valuemin={0}
              aria-valuemax={last}
              aria-valuenow={i}
              aria-valuetext={stamp(point.date) + ' ' + formatPrice(point.price, currency)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                  e.preventDefault();
                  setHover(
                    e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? last
                        : Math.max(0, Math.min(last, i + (e.key === 'ArrowRight' ? 1 : -1))),
                  );
                }
              }}
              viewBox="0 0 660 224"
              preserveAspectRatio="none"
              className="relative focus-visible:outline-blue-400 cursor-crosshair h-52 w-full touch-pan-y overflow-visible sm:h-72"
              onPointerMove={(e) => {
                const b = e.currentTarget.getBoundingClientRect();
                setHover(Math.round(last * Math.min(1, Math.max(0, (e.clientX - b.left) / b.width))));
              }}
              onPointerLeave={() => setHover(null)}
              onBlur={() => setHover(null)}
            >
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor={trend(points[last].price - base)} stopOpacity=".2" />
                  <stop offset="1" stopColor="white" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={path + ' L660 224 H0 Z'} fill={'url(#' + id + ')'} />
              {base >= low && base <= high && (
                <path d={'M0 ' + y(base) + 'h660'} stroke="#94a3b8" strokeDasharray="4 5" />
              )}
              <path
                d={path}
                fill="none"
                stroke={trend(points[last].price - base)}
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {hover !== null && (
                <path
                  d={'M' + x(i) + ' 0v224 M0 ' + y(point.price) + 'h660'}
                  stroke="#64748b"
                  strokeDasharray="4 4"
                />
              )}
            </svg>
            <span
              className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
              style={{ left: x(i) / 6.6 + '%', top: y(point.price) / 2.24 + '%', background: color }}
            />
          </div>
          <div className="mr-12 mt-3 flex justify-between text-[10px] text-slate-500 sm:text-xs">
            {[0, 0.33, 0.67, 1].map((n) => (
              <span key={n}>{tick(points[Math.round(n * last)].date)}</span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {formatPrice(low, currency)} – {formatPrice(high, currency)}
            </span>
            <p>
              {t('market.source')} · {periods[period]} · {points.length} {lang === 'da' ? 'punkter' : 'pts'}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
