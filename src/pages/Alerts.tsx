import { trend } from '@/lib/trend';
import { alertReached } from '@/lib/alertRules';
import { useLang } from '@/lib/i18n';
import { getAsset, findAssets } from '@/lib/portfolio';
import { useQuotes } from '@/lib/market';
import { thresholdText } from '@/lib/hooks';
import { useState } from 'react';
import { Bell, BellRing, Check, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { useMarket } from '@/lib/market';
import { SourceBadge } from '@/components/ui';
import { useFormat } from '@/lib/format';
import type { PriceAlert } from '@/lib/types';
import type { Page } from '@/components/Shell';
import { InfoTip } from '@/components/ui';

interface AlertsProps {
  initialTicker?: string;
  alerts: PriceAlert[];
  loading: boolean;
  addAlert: (ticker: string, up: number | null, down: number | null, currency?: string) => Promise<void>;
  removeAlert: (id: string) => Promise<void>;
  go: (p: Page) => void;
  notifPermission: NotificationPermission;
  onEnableNotifications: () => void;
}

export function Alerts({
  initialTicker,
  alerts,
  loading,
  addAlert,
  removeAlert,
  go,
  notifPermission,
  onEnableNotifications,
}: AlertsProps) {
  const { t, lang } = useLang();

  const [fixed, setFixed] = useState(false);
  const [upper, setUpper] = useState(''),
    [lower, setLower] = useState('');
  const eligible = (k: string) => {
    const a = getAsset(k);
    return a && !a.is_manual && a.currency ? a : undefined;
  };
  const { stocks: STOCKS, getStock } = useMarket();
  const { formatPct, formatPrice, formatDateTime, timeAgo } = useFormat();
  const [ticker, setTicker] = useState(initialTicker && eligible(initialTicker) ? initialTicker : '');
  const [upPct, setUpPct] = useState('5');
  const [downPct, setDownPct] = useState('3');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [filter, setFilter] = useState('');
  const selectable = filter.trim()
    ? findAssets(filter).filter((a) => !a.is_manual)
    : STOCKS.slice(0, 100).map((s) => getAsset(s.ticker)!);
  const selected = eligible(ticker);
  if (selected && !selectable.some((a) => a.ticker === ticker)) selectable.unshift(selected);
  useQuotes('alert-preview', selected ? [ticker] : []);
  const current = getStock(ticker);
  const isCoin = selected?.kind === 'crypto';
  const unit = selected?.currency ?? '';
  const resetTargets = () => {
    setUpper('');
    setLower('');
    setError('');
  };

  const create = async () => {
    setError('');
    const parse = (value: string) =>
      value.trim() === ''
        ? null
        : /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value.trim())
          ? Number(value.trim().replace(',', '.'))
          : NaN;
    const up = parse(fixed ? upper : upPct),
      down = parse(fixed ? lower : downPct);
    if (!ticker || !selected) {
      setError('asset.pick');
      return;
    }
    if (
      (up === null && down === null) ||
      (fixed && up !== null && down !== null && up <= down) ||
      [up, down].some((v) => v !== null && (!Number.isFinite(v) || v <= 0 || (!fixed && v > 1000)))
    ) {
      setError('alerts.invalid');
      return;
    }
    setSaving(true);
    try {
      await addAlert(ticker, up, down, fixed ? unit : undefined);
      resetTargets();
      setUpPct('');
      setDownPct('');
    } catch {
      setError('account.storageError');
    } finally {
      setSaving(false);
    }
  };

  const active = alerts.filter((a) => !a.triggered_at);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{t('alerts.title')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('asset.rule')}</p>
      </div>

      {notifPermission === 'default' && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-blue-200 bg-blue-50/70 p-4">
          <p className="text-sm text-navy-800">
            <span className="font-semibold">{t('alerts.notifBanner')}</span> {t('alerts.permissionNote')}
          </p>
          <button onClick={onEnableNotifications} className="btn-primary">
            <Bell className="h-4 w-4" />
            {t('alerts.enableBrowser')}
          </button>
        </div>
      )}

      {/* Create */}
      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
          <Plus className="h-4 w-4 text-blue-600" />
          {t('alerts.newAlert')}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="alert-stock">
              {t('asset.label')}
            </label>
            <input
              aria-label={t('asset.search')}
              maxLength={200}
              className="input mb-2"
              placeholder={t('asset.search')}
              value={filter}
              onChange={(e) => {
                setTicker('');
                resetTargets();
                setFilter(e.target.value);
              }}
            />
            <select
              id="alert-stock"
              style={{ maxWidth: '100%' }}
              value={ticker}
              onChange={(e) => {
                setTicker(e.target.value);
                resetTargets();
              }}
              className="input"
            >
              <option value="">{t('asset.pick')}</option>
              {selectable.map((s) => (
                <option key={s.ticker} value={s.ticker}>
                  {s.name} ({s.ticker}) {s.isin} · {s.currency}
                </option>
              ))}
            </select>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
            <div className="flex flex-wrap gap-2">
              {[false, true].map((f) => (
                <button
                  key={String(f)}
                  className="px-3 py-2 text-sm rounded-full font-semibold bg-white aria-pressed:bg-navy-900 aria-pressed:text-white"
                  aria-pressed={fixed === f}
                  onClick={() => {
                    setFixed(f);
                    setError('');
                  }}
                >
                  {f ? t('asset.fixed') : '%'}
                </button>
              ))}
            </div>
            <p className="mt-2 text-slate-600">
              {fixed ? t('asset.limits') : isCoin ? 'CoinGecko · 24 h' : t('alerts.exampleBody')}
            </p>
            {selected && (
              <p className="mt-2 font-semibold">
                {ticker} ·{' '}
                {current?.dataSource === 'market'
                  ? formatPrice(current.price, unit)
                  : unit + ' · ' + t('feed.none')}
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="alert-up">
              {fixed ? t('asset.upper') + unit : t('alerts.notifyUp')}
              {!fixed && !isCoin && <InfoTip text={t('alerts.notifyUpTip')} />}
            </label>
            <div className="relative">
              <TrendingUp className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-500" />
              <input
                id="alert-up"
                type="text"
                inputMode="decimal"
                value={fixed ? upper : upPct}
                onChange={(e) => (fixed ? setUpper : setUpPct)(e.target.value)}
                className="input pl-9"
                placeholder={fixed ? unit : '5'}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="alert-down">
              {fixed ? t('asset.lower') + unit : t('alerts.notifyDown')}
              {!fixed && !isCoin && <InfoTip text={t('alerts.notifyDownTip')} />}
            </label>
            <div className="relative">
              <TrendingDown className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-red-500" />
              <input
                id="alert-down"
                type="text"
                inputMode="decimal"
                value={fixed ? lower : downPct}
                onChange={(e) => (fixed ? setLower : setDownPct)(e.target.value)}
                className="input pl-9"
                placeholder={fixed ? unit : '3'}
              />
            </div>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-600">
            {fixed && error === 'alerts.invalid' ? t('asset.invalid') : t(error)}
          </p>
        )}
        <button onClick={create} disabled={saving} className="btn-primary mt-4">
          <Bell className="h-4 w-4" /> {saving ? t('alerts.creating') : t('alerts.create')}
        </button>
      </section>

      {/* Active alerts */}
      <section className="card p-5">
        <h2 className="text-base font-bold text-navy-900">
          {t('alerts.yourAlerts')}
          {active.length > 0 && (
            <span className="ml-2 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
              {active.length} {t('alerts.active')}
            </span>
          )}
        </h2>
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-400">{t('common.loading')}</p>
        ) : alerts.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
            <Bell className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm text-slate-500">{t('alerts.empty')}</p>
          </div>
        ) : (
          <div className="mt-3 space-y-2.5">
            {alerts.map((al) => {
              const stock = getStock(al.ticker);
              const triggered = Boolean(al.triggered_at);
              const hit = alertReached(al, stock);
              return (
                <div
                  key={al.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    triggered
                      ? 'border-slate-200 bg-slate-50'
                      : hit
                        ? 'border-blue-300 bg-blue-50/60'
                        : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy-900">
                      {getAsset(al.ticker)?.name ?? al.ticker}
                      <span className="ml-2 text-xs font-normal text-slate-400">{al.ticker}</span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                      {al.direction === 'up' ? (
                        <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5 text-red-500" />
                      )}
                      {thresholdText(al)}{' '}
                      {al.target_price == null
                        ? getAsset(al.ticker)?.coinId
                          ? '24 h'
                          : t('alerts.fromPrev')
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {stock && (
                      <span className="text-xs text-slate-500">
                        {t('alerts.now')}
                        <span style={{ color: trend(stock.dayChangePct) }}>
                          {formatPct(stock.dayChangePct)}
                        </span>{' '}
                        (
                        <span style={{ color: trend(stock.dayChangePct) }}>
                          {formatPrice(stock.price, stock.currency)}
                        </span>
                        ) <SourceBadge source={stock.dataSource} compact />
                        {stock.quoteAt && (
                          <span className="block mt-1">
                            {stock.source} · {formatDateTime(stock.quoteAt)} · {timeAgo(stock.quoteAt)}
                            {Date.now() - Date.parse(stock.quoteAt) > 1800000 && (
                              <b className="block text-amber-700">
                                {lang === 'da'
                                  ? 'Kurs over 30 min. gammel · alarm afventer ny kurs'
                                  : 'Quote over 30 min old · awaiting update'}
                              </b>
                            )}
                          </span>
                        )}
                      </span>
                    )}
                    {triggered && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600">
                        <Check className="h-3 w-3" />
                        {t('alerts.fired')}
                      </span>
                    )}
                    {!triggered && hit && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-xs font-bold text-white">
                        <BellRing className="h-3 w-3" />
                        {t('alerts.reached')}
                      </span>
                    )}
                    <button
                      onClick={() =>
                        go({
                          name: getAsset(al.ticker)?.kind === 'stock' ? 'stock' : 'news',
                          ticker: al.ticker,
                        })
                      }
                      className="rounded-full px-3 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                    >
                      {getAsset(al.ticker)?.kind === 'stock' ? t('alerts.viewStock') : t('nav.news')}
                    </button>
                    <button
                      onClick={() => void removeAlert(al.id).catch(() => setError('account.storageError'))}
                      className="rounded-full p-2 text-slate-300 transition hover:bg-red-50 hover:text-red-500"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-4 text-xs leading-relaxed text-slate-400">{t('alerts.openOnly')}</p>
        {active.length > 0 && active.every((a) => getStock(a.ticker)?.dataSource !== 'market') && (
          <p className="mt-2 text-xs text-amber-800">{t('alerts.noMarket')}</p>
        )}
      </section>
    </div>
  );
}
