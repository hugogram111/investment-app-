import { LanguageSelect } from './LanguageSelect';
import { useId } from 'react';
import { useLang } from '@/lib/i18n';
import { useEffect, useState } from 'react';
import {
  BriefcaseBusiness,
  Bell,
  Coins,
  BookOpen,
  Home,
  LineChart,
  Newspaper,
  Star,
  User,
} from 'lucide-react';

export type Page =
  | { name: 'home' }
  | { name: 'stocks' }
  | { name: 'stock'; ticker: string }
  | { name: 'crypto' }
  | { name: 'news'; ticker?: string }
  | { name: 'portfolio'; draft?: { query: string; kind: import('@/lib/portfolio').Kind } }
  | { name: 'watchlist' }
  | { name: 'alerts'; ticker?: string }
  | { name: 'profile' }
  | { name: 'glossary' };

const NAV: { key: Page['name']; icon: typeof Home }[] = [
  { key: 'home', icon: Home },
  { key: 'stocks', icon: LineChart },
  { key: 'portfolio', icon: BriefcaseBusiness },
  { key: 'crypto', icon: Coins },
  { key: 'news', icon: Newspaper },
  { key: 'watchlist', icon: Star },
  { key: 'alerts', icon: Bell },
  { key: 'profile', icon: User },
];

interface ShellProps {
  page: Page;
  go: (p: Page) => void;
  children: React.ReactNode;
  activeAlertCount: number;
}

/* The Klarsyn mark: an eye whose iris is a rising price line —
   "watching the market" in one memorable shape. */
export function Logo({ size = 36 }: { size?: number }) {
  const gradient = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2a57ae" />
          <stop offset="100%" stopColor="#16294e" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="45" height="45" rx="13" fill={`url(#${gradient})`} />
      {/* eye outline */}
      <path
        d="M10 24c4.2-6.4 9-9.6 14-9.6S33.8 17.6 38 24c-4.2 6.4-9 9.6-14 9.6S14.2 30.4 10 24Z"
        stroke="#8fb3e6"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* iris disc */}
      <circle cx="24" cy="24" r="7" fill="#5b8dd9" />
      {/* rising trend line through the iris */}
      <path
        d="M19.5 26.5l3.4-3.6 2.3 1.9 4-4.6"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="29.2" cy="20.2" r="1.7" fill="#ffffff" />
    </svg>
  );
}

export function Shell({ page, go, children, activeAlertCount }: ShellProps) {
  const { t, lang } = useLang();
  const portfolioTitle = {
    da: 'Min portefølje',
    en: 'My portfolio',
    fr: 'Mon portefeuille',
    de: 'Mein Portfolio',
    es: 'Mi cartera',
    pl: 'Mój portfel',
    ru: 'Мой портфель',
    zh: '我的组合',
    pt: 'Minha carteira',
  }[lang];
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isActive = (key: Page['name']) => key === page.name || (key === 'stocks' && page.name === 'stock');

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className={`sticky top-0 z-40 bg-navy-950/95 backdrop-blur border-b transition-shadow ${
          scrolled ? 'border-blue-900/60 shadow-pop' : 'border-transparent'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-4">
            <button
              onClick={() => go({ name: 'home' })}
              className="flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
              aria-label={t('nav.home')}
            >
              <Logo />
              <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                Klar<span className="text-blue-300">syn</span>
              </span>
            </button>

            <nav aria-label={t('nav.home')} className="hidden xl:flex items-center gap-1">
              {NAV.map(({ key, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => go({ name: key } as Page)}
                  aria-current={isActive(key) ? 'page' : undefined}
                  className={`flex items-center gap-1 rounded-full px-2 py-2 text-xs font-medium transition ${
                    isActive(key)
                      ? 'bg-blue-600/25 text-blue-200 ring-1 ring-blue-500/40'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {key === 'portfolio' ? portfolioTitle : t('nav.' + key)}
                  {key === 'alerts' && activeAlertCount > 0 && (
                    <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-500 px-1.5 text-[10px] font-bold text-white">
                      {activeAlertCount}
                    </span>
                  )}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <LanguageSelect dark />
              <button
                onClick={() => go({ name: 'glossary' })}
                className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-blue-800 bg-blue-900/40 px-3.5 py-1.5 text-xs font-semibold text-blue-100 transition hover:border-blue-400 hover:bg-blue-800/50"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {t('nav.glossary')}
              </button>
            </div>
          </div>

          {/* Mobile nav */}
          <nav
            aria-label={t('nav.home')}
            className="xl:hidden flex items-center gap-1 overflow-x-auto pb-2 -mt-1"
          >
            {NAV.map(({ key, icon: Icon }) => (
              <button
                key={key}
                onClick={() => go({ name: key } as Page)}
                aria-current={isActive(key) ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  isActive(key)
                    ? 'bg-blue-600/30 text-blue-100 ring-1 ring-blue-500/40'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {key === 'portfolio' ? portfolioTitle : t('nav.' + key)}
                {key === 'alerts' && activeAlertCount > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white">
                    {activeAlertCount}
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={() => go({ name: 'glossary' })}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                page.name === 'glossary'
                  ? 'bg-blue-600/30 text-blue-100 ring-1 ring-blue-500/40'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              {t('nav.glossary')}
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      <footer className="border-t border-blue-900/40 bg-navy-950 text-slate-400">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="flex items-center gap-2.5 pb-4">
            <Logo size={28} />
            <span className="text-sm font-bold text-white">
              Klar<span className="text-blue-300">syn</span>
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-400">{t('common.footer')}</p>
          <p className="mt-2 text-xs text-slate-500">© {new Date().getFullYear()} Klarsyn</p>
        </div>
      </footer>
    </div>
  );
}
