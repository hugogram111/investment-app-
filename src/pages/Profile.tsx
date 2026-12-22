import { useEffect, useState } from 'react';
import { backgroundConfigured, registerPush, isPushRegistered, unregisterPush } from '@/lib/push';
import { useAuth } from '@/lib/auth';
import { cloudConfigured } from '@/lib/supabase';
import { useMarket } from '@/lib/market';
import { LanguageSelect } from '@/components/LanguageSelect';
import { useLang } from '@/lib/i18n';
import { AlertTriangle, Bell, Info, Star, ShieldCheck } from 'lucide-react';
import { GuestProfile } from '@/components/GuestProfile';
import type { PriceAlert, WatchlistItem } from '@/lib/types';

interface ProfileProps {
  watchlist: WatchlistItem[];
  alerts: PriceAlert[];
  notifPermission: NotificationPermission;
  onEnableNotifications: () => void;
}

export function Profile({ watchlist, alerts, notifPermission, onEnableNotifications }: ProfileProps) {
  const { t } = useLang();
  const { user, loading, requestLink, signOut } = useAuth();
  const { state } = useMarket();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sent' | 'error'>('idle');
  const [checkingPush, setCheckingPush] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    setPushEnabled(false);
    const userId = user?.id;
    if (userId) {
      setCheckingPush(true);
      void isPushRegistered(userId).then(v => { if(active) setPushEnabled(v); })
        .catch(() => { if(active) setStatus('error'); })
        .finally(() => { if(active) setCheckingPush(false); });
    }
    return () => { active = false; };
  },[user?.id]);
  async function togglePush() {
    if (!user) return;
    setBusy(true);setStatus('idle');
    try {
      if (pushEnabled) await unregisterPush(user.id); else await registerPush(user.id);
      setPushEnabled(!pushEnabled);
    } catch { setStatus('error'); }
    finally { setBusy(false); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setStatus('idle');
    try { await requestLink(email.trim()); setStatus('sent'); } catch { setStatus('error'); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try { await signOut(); setStatus('idle'); } catch { setStatus('error'); }
    finally { setBusy(false); }
  }
  const activeAlerts = alerts.filter((a) => !a.triggered_at).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{t("profile.title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("profile.sub")}</p>
      </div>

      {!user && !loading && <GuestProfile />}
      <section className="card p-6"><div className="flex items-center gap-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-navy-600 to-navy-900 text-lg font-bold text-white">
          <svg viewBox="0 0 48 48" className="h-7 w-7" fill="none" aria-hidden="true">
            <path d="M10 24c4.2-6.4 9-9.6 14-9.6S33.8 17.6 38 24c-4.2 6.4-9 9.6-14 9.6S14.2 30.4 10 24Z" stroke="#8fb3e6" strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx="24" cy="24" r="7" fill="#5b8dd9" />
            <path d="M19.5 26.5l3.4-3.6 2.3 1.9 4-4.6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div>
          <p className="text-base font-bold text-navy-900">{loading ? t("common.loading") : user?.email ?? t("profile.guest")}</p>
          <p className="text-sm text-slate-500">{t(user ? "account.cloud" : "account.local")}</p>
        </div></div>
        {cloudConfigured && !loading && (user ? <button className="btn-secondary mt-4" disabled={busy} onClick={() => void logout()}>{t("account.signOut")}</button> :
          <form onSubmit={submit} className="mt-4 max-w-md space-y-3">
            <label htmlFor="account-email" className="label">{t("account.email")}</label>
            <input id="account-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className="input" />
            <button type="submit" className="btn-primary" disabled={busy}>{t(busy ? "common.loading" : "account.sendLink")}</button>
          </form>)}
        {!cloudConfigured && <p className="mt-3 text-xs text-slate-500">{t("account.unconfigured")}</p>}
        {status !== 'idle' && <p role="status" className="mt-3 text-sm text-navy-900">{t(status === 'sent' ? 'account.sent' : 'account.error')}</p>}
      </section>
      <section className="card flex flex-wrap items-center justify-between gap-3 p-6">
        <h2 className="text-base font-bold text-navy-900">{t("profile.language")}</h2><LanguageSelect />
      </section>

      <section className="card p-6">
        <h2 className="text-base font-bold text-navy-900">{t("profile.notifications")}</h2>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Bell className="h-4 w-4 text-blue-600" />{t("profile.browserNotif")}</p>
          {notifPermission === 'granted' ? (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{t("common.enabled")}</span>
          ) : notifPermission === 'denied' ? (
            <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-600">{t("common.blocked")}</span>
          ) : (
            <button onClick={onEnableNotifications} className="btn-secondary !py-1.5 !px-4 text-xs">{t("common.enable")}</button>
          )}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">{t("alerts.permissionNote")}</p>
        {user && backgroundConfigured && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><span className="text-sm text-slate-600">{t('alerts.background')}</span><button className="btn-secondary" disabled={busy || checkingPush} onClick={() => void togglePush()}>{t(pushEnabled?'alerts.disableBackground':'alerts.enableBackground')}</button></div>}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <Star className="h-5 w-5 text-amber-500" />
          <p className="mt-2 text-2xl font-bold text-navy-900">{watchlist.length}</p>
          <p className="text-sm text-slate-500">{t("profile.watched")}</p>
        </div>
        <div className="card p-5">
          <Bell className="h-5 w-5 text-blue-600" />
          <p className="mt-2 text-2xl font-bold text-navy-900">{activeAlerts}</p>
          <p className="text-sm text-slate-500">{t("profile.alertsCount")}</p>
        </div>
        <div className="card p-5">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <p className="mt-2 text-2xl font-bold text-navy-900">{t(state === "connected" ? "market.quote" : state === "loading" ? "market.loading" : "feed.none")}</p>
          <p className="text-sm text-slate-500">{t("profile.source")}</p>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
          <Info className="h-4 w-4 text-blue-600" />{t("profile.about")}</h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">
          <p>{t("profile.about1")}</p>
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <p>
              <span className="font-semibold">{t("profile.important")}</span> {t("common.footer")}
            </p>
          </div>
          <p className="text-xs text-slate-400">{t("market.originalLanguage")}</p>
        </div>
      </section>
    </div>
  );
}
