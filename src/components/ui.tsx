import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useFormat } from '@/lib/format';
import { useLang } from '@/lib/i18n';
import { TrendingDown, TrendingUp } from 'lucide-react';

export function ChangeBadge({ pct, size = 'md' }: { pct: number; size?: 'sm' | 'md' }) {
  const { formatPct } = useFormat();
  if (!Number.isFinite(pct) || pct === 0)
    return <span className="text-sm font-medium text-slate-500">{formatPct(pct)}</span>;
  const up = pct > 0;
  const cls =
    size === 'sm'
      ? 'text-xs px-2 py-0.5 gap-1'
      : 'text-sm px-2.5 py-1 gap-1.5';
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ${cls} ${
        up ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
      }`}
    >
      {up ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
      {formatPct(pct)}
    </span>
  );
}

export function DemoBadge({ className = '' }: { className?: string }) {
  const { t } = useLang();
  return (
    <span
      className={`inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800 ${className}`}
      title={t("market.demoMode")}
    >{t("market.demo")}</span>
  );
}

export function InfoTip({ text }: { text: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [position,setPosition] = useState<{ left:number; top:number; width:number } | null>(null);
  const show = () => {
    const rect = button.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(256, window.innerWidth - 24);
    setPosition({ width, left: Math.max(12, Math.min(rect.left + rect.width/2 - width/2, window.innerWidth - width - 12)), top: Math.min(rect.bottom + 8, window.innerHeight - 140) });
  };
  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('resize',close); window.addEventListener('scroll',close,true); window.addEventListener('keydown',key);
    return () => { window.removeEventListener('resize',close); window.removeEventListener('scroll',close,true); window.removeEventListener('keydown',key); };
  },[position]);
  return <span className="inline-flex align-middle">
    <button ref={button} type="button" aria-label={text} aria-describedby={position ? id : undefined} onFocus={show} onBlur={()=>setPosition(null)} onMouseEnter={show} onMouseLeave={()=>setPosition(null)} onClick={e=>{e.preventDefault();e.stopPropagation();show();}}
      className="ml-1 inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-slate-400 text-[10px] font-bold text-slate-500 hover:border-blue-400 hover:text-blue-600">?</button>
    {position && createPortal(<span id={id} role="tooltip" className="pointer-events-none fixed z-50 rounded-lg bg-navy-950 px-3 py-2 text-xs font-normal leading-relaxed text-white shadow-pop ring-1 ring-blue-800" style={position}>{text}</span>,document.body)}
  </span>;
}

export function Disclaimer({ children }: { children?: React.ReactNode }) {
  const { t } = useLang();
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs leading-relaxed text-slate-500">
      {children ??
        t("detail.disclaimer")}
    </div>
  );
}

export function SourceBadge({ source, quoteAt, compact = false }: { source: 'unavailable' | 'market'; quoteAt?: string; compact?: boolean }) {
  const { t } = useLang();
  const { formatDateTime } = useFormat();
  if (source !== 'market') return null;
  return <span className="inline-flex max-w-full items-center rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-medium text-blue-800" title={t('market.quote') + (quoteAt ? ' · ' + t('market.asof', { date: formatDateTime(quoteAt) }) : '')}>{t(compact ? 'market.short' : 'market.source')}</span>;
}
