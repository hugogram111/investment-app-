import { lazy, Suspense } from 'react';
import { thresholdText } from './lib/hooks';
import { getAsset } from './lib/portfolio';
import { useQuotes } from './lib/market';
import { useLang } from '@/lib/i18n';
import { useCallback, useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { Shell } from '@/components/Shell';
import type { Page } from '@/components/Shell';
import { Dashboard } from '@/pages/Dashboard';
const Stocks = lazy(() => import('@/pages/Stocks').then((m) => ({ default: m.Stocks })));
const StockDetail = lazy(() => import('@/pages/StockDetail').then((m) => ({ default: m.StockDetail })));
const Crypto = lazy(() => import('@/pages/Crypto').then((m) => ({ default: m.Crypto })));
const Portfolio = lazy(() => import('@/pages/Portfolio').then((m) => ({ default: m.Portfolio })));
const News = lazy(() => import('@/pages/News').then((m) => ({ default: m.News })));
const Watchlist = lazy(() => import('@/pages/Watchlist').then((m) => ({ default: m.Watchlist })));
const Alerts = lazy(() => import('@/pages/Alerts').then((m) => ({ default: m.Alerts })));
const Glossary = lazy(() => import('@/pages/Glossary').then((m) => ({ default: m.Glossary })));
const Profile = lazy(() => import('@/pages/Profile').then((m) => ({ default: m.Profile })));
import { useAlertNotifications, useAlerts, useWatchlist, requestNotificationPermission } from '@/lib/hooks';

const pages = [
  'home',
  'stocks',
  'crypto',
  'portfolio',
  'news',
  'watchlist',
  'alerts',
  'profile',
  'glossary',
] as const;
function readPage(): Page {
  const [name, ticker] = window.location.hash.slice(1).split('/');
  if (name === 'news' && /^[A-Z0-9.-]{1,15}$/i.test(ticker ?? ''))
    return { name: 'news', ticker: ticker.toUpperCase() };
  if (name === 'alerts' && ticker) return { name: 'alerts', ticker: ticker.toUpperCase() };
  if (name === 'stock' && /^[A-Z0-9.-]{1,15}$/i.test(ticker ?? ''))
    return { name: 'stock', ticker: ticker.toUpperCase() };
  return pages.includes(name as (typeof pages)[number])
    ? { name: name as (typeof pages)[number] }
    : { name: 'home' };
}
function App() {
  const { t } = useLang();
  const [search, setSearch] = useState({ query: '', limit: 10 });
  const [page, setPage] = useState<Page>(readPage);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'denied',
  );

  const watchlistCtl = useWatchlist();
  const alertsCtl = useAlerts();
  useQuotes('active', [
    ...(page.name === 'stock' ? [page.ticker] : []),
    ...alertsCtl.alerts.filter((a) => !a.triggered_at).map((a) => a.ticker),
    ...watchlistCtl.items.map((w) => w.ticker),
    ...(page.name === 'profile'
      ? ['NVDA']
      : page.name === 'home'
        ? ['NVDA', 'MSFT', 'AAPL', 'AMZN', 'TSLA', 'META']
        : []),
  ]);
  const { triggered, dismiss } = useAlertNotifications(alertsCtl.alerts, alertsCtl.markTriggered);

  const go = useCallback((p: Page) => {
    const path =
      p.name === 'stock' || ((p.name === 'alerts' || p.name === 'news') && p.ticker)
        ? '#' + p.name + '/' + p.ticker
        : '#' + p.name;
    if (location.hash !== path) history.pushState(null, '', path);
    setPage(p);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const read = () => {
      setPage(readPage());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', read);
    window.addEventListener('hashchange', read);
    return () => {
      window.removeEventListener('popstate', read);
      window.removeEventListener('hashchange', read);
    };
  }, []);
  const toggleWatch = useCallback(
    (ticker: string) => {
      if (watchlistCtl.has(ticker)) {
        void watchlistCtl.remove(ticker).catch(() => undefined);
      } else {
        void watchlistCtl.add(ticker).catch(() => undefined);
      }
    },
    [watchlistCtl],
  );

  const enableNotifications = useCallback(async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
  }, []);

  const activeAlertCount = alertsCtl.alerts.filter((a) => !a.triggered_at).length;

  return (
    <Shell page={page} go={go} activeAlertCount={activeAlertCount}>
      {(watchlistCtl.error || alertsCtl.error) && (
        <div
          role="alert"
          className="card mb-4 flex flex-wrap items-center justify-between gap-2 border-amber-200 p-3 text-sm text-amber-900"
        >
          {t('account.storageError')}{' '}
          <button
            className="btn-secondary"
            onClick={() => {
              void watchlistCtl.refresh();
              void alertsCtl.refresh();
            }}
          >
            {t('market.retry')}
          </button>
        </div>
      )}
      {/* Triggered alert toasts */}
      {triggered.length > 0 && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
        >
          {triggered.map((alert) => (
            <div
              key={alert.id}
              className="flex items-start gap-3 rounded-xl border border-blue-200 bg-white p-4 shadow-pop"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600">
                <BellRing className="h-4 w-4 text-white" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-navy-900">
                  {alert.ticker} · {t('alerts.reachedToast')}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{thresholdText(alert)}</p>
                <button
                  onClick={() =>
                    go(
                      getAsset(alert.ticker)?.kind === 'stock'
                        ? { name: 'stock', ticker: alert.ticker }
                        : { name: 'alerts', ticker: alert.ticker },
                    )
                  }
                  className="mt-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  {t('common.view')} {alert.ticker}
                </button>
              </div>
              <button
                onClick={() => dismiss(alert.id)}
                className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label={t('common.close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Suspense fallback={<p role="status">{t('common.loading')}</p>}>
        {page.name === 'home' && <Dashboard go={go} watchlist={watchlistCtl.items} />}
        {page.name === 'stocks' && (
          <Stocks
            search={search}
            setSearch={setSearch}
            go={go}
            isWatched={watchlistCtl.has}
            toggleWatch={toggleWatch}
          />
        )}
        {page.name === 'stock' && (
          <StockDetail
            key={page.ticker}
            ticker={page.ticker}
            go={go}
            isWatched={watchlistCtl.has}
            toggleWatch={toggleWatch}
          />
        )}
        {page.name === 'crypto' && <Crypto go={go} />}
        {page.name === 'portfolio' && <Portfolio draft={page.draft} go={go} />}
        {page.name === 'news' && <News ticker={page.ticker} go={go} />}
        {page.name === 'watchlist' && (
          <Watchlist
            go={go}
            watchlist={watchlistCtl.items}
            loading={watchlistCtl.loading}
            toggleWatch={toggleWatch}
          />
        )}
        {page.name === 'alerts' && (
          <Alerts
            key={page.ticker}
            initialTicker={page.ticker}
            alerts={alertsCtl.alerts}
            loading={alertsCtl.loading}
            addAlert={alertsCtl.add}
            removeAlert={alertsCtl.remove}
            go={go}
            notifPermission={notifPermission}
            onEnableNotifications={enableNotifications}
          />
        )}
        {page.name === 'glossary' && <Glossary />}
        {page.name === 'profile' && (
          <Profile
            watchlist={watchlistCtl.items}
            alerts={alertsCtl.alerts}
            notifPermission={notifPermission}
            onEnableNotifications={enableNotifications}
          />
        )}
      </Suspense>
    </Shell>
  );
}

export default App;
