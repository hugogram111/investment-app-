import { ManualPosition } from './ManualPosition';
import { useQuotes, useMarket } from '@/lib/market';
import { useFormat } from '@/lib/format';
import { useState, useId, useMemo } from 'react';
import { Search } from 'lucide-react';
import { findAssets, displayTicker, type Position, type Kind } from '@/lib/portfolio';
import { useLang } from '@/lib/i18n';
export function AssetPicker({
  onPick,
  onManual,
  onFallback,
  initialDraft,
  initialKind = '',
  onlyKind = false,
}: {
  initialDraft?: { query: string; kind: Kind };
  onFallback?: (query: string, kind: Kind) => void;
  initialKind?: Kind | '';
  onlyKind?: boolean;
  onManual?: (row: Position) => void;
  onPick: (ticker: string) => void;
}) {
  const { t } = useLang();
  const [q, setQ] = useState(initialDraft?.query || ''),
    [kind, setKind] = useState<Kind | ''>(initialDraft?.kind || initialKind),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(0);
  const results = useMemo(() => findAssets(q, kind || undefined), [q, kind]);
  const id = useId();
  const [manual, setManual] = useState(!!initialDraft);
  const { getStock } = useMarket();
  const { formatPrice } = useFormat();
  useQuotes(id, open ? results.filter((a) => a.coinId).map((a) => a.ticker) : []);
  const names = { stock: t('nav.stocks'), ETF: 'ETF', fund: t('asset.funds'), crypto: t('nav.crypto') };
  const pick = (ticker: string) => {
    onPick(ticker);
    setOpen(false);
    setQ('');
    setActive(0);
  };
  const label = t('asset.search');
  const visible = open && !!q.trim() && !manual;
  return (
    <div
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      className="relative min-w-0"
    >
      {!onlyKind && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {(['', 'stock', 'ETF', 'fund', 'crypto'] as const).map((k) => (
            <button
              key={k}
              className="rounded-full px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-600 aria-pressed:bg-navy-900 aria-pressed:text-white"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setActive(0);
                setOpen(true);
                document.getElementById(id)?.focus();
              }}
            >
              {k ? names[k] : t('news.category.All')}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
        <input
          id={id}
          type="search"
          role="combobox"
          aria-expanded={visible}
          aria-controls={id + '-list'}
          aria-activedescendant={visible && results.length ? id + '-' + active : undefined}
          autoComplete="off"
          aria-label={label}
          placeholder={label}
          value={q}
          className="input pl-10"
          maxLength={100}
          onChange={(e) => {
            setManual(false);
            setQ(e.target.value);
            document.getElementById(id + '-list')?.scrollTo(0, 0);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            if (manual) return;
            if (e.nativeEvent.isComposing || !results.length) return;
            if (e.key === 'Enter' && visible && results[active]) pick(results[active].ticker);
            if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
              e.preventDefault();
              setOpen(true);
              const n = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
              setActive(n);
              document.getElementById(id + '-' + n)?.scrollIntoView({ block: 'nearest' });
            }
          }}
        />
      </div>
      <div hidden={!visible} className="absolute z-30 w-full mt-1 rounded-xl bg-white border shadow-xl">
        <div id={id + '-list'} role="listbox" className="max-h-60 overflow-auto rounded-xl">
          {!results.length && <div className="p-3 text-sm text-slate-500">{t('search.noResults')}</div>}
          {results.map((a, i) => (
            <button
              type="button"
              key={a.ticker}
              id={id + '-' + i}
              role="option"
              aria-selected={i === active}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(a.ticker)}
              className="block text-left px-4 py-2 w-full aria-selected:bg-blue-50 text-sm"
            >
              <b>{displayTicker(a)}</b> · {names[a.kind]}
              <span className="block text-xs text-slate-600">
                {a.is_manual ? t('asset.value') : [a.name, a.isin, a.currency].filter(Boolean).join(' · ')}
              </span>
              {a.coinId && (
                <span className="text-xs text-blue-700">
                  CoinGecko · {formatPrice(getStock(a.ticker)?.price ?? NaN, 'DKK')}
                </span>
              )}
            </button>
          ))}
        </div>
        {(onManual || onFallback) && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setOpen(false);
              if (onFallback) onFallback(q.trim(), kind || 'stock');
              else setManual(true);
            }}
            className="rounded-b-xl w-full border-t bg-white p-3 text-left text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            {t('asset.manual')}
          </button>
        )}
      </div>
      {manual && onManual && (
        <ManualPosition
          query={q.trim()}
          category={kind || 'stock'}
          save={onManual}
          close={() => {
            setManual(false);
            setQ('');
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
