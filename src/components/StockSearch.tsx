import { useLang } from '@/lib/i18n';
import { useId, useState } from 'react';
import { Search } from 'lucide-react';
import { matchStocks } from '@/lib/marketData';

export function StockSearch({ onPick }: { onPick: (ticker: string) => void }) {
  const { t } = useLang();
  const id = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const results = query.trim() ? matchStocks(query).slice(0, 5) : [];
  const visible = open && !!query.trim();
  return (
    <div className="relative mt-5 max-w-lg text-slate-900" onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
    }}>
      <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-500" aria-hidden />
      <input role="combobox" aria-controls={id} aria-expanded={visible} aria-autocomplete="list"
        aria-activedescendant={visible && results[active] ? id + active : undefined}
        className="input h-12 border-0 pl-12" type="search" autoComplete="off"
        value={query} maxLength={100} placeholder={t('search.ph')} aria-label={t('search.ph')}
        onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') setOpen(false);
          if (!results.length) return;
          if (e.key === 'Enter' && visible) onPick(results[active].ticker);
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
            setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
          }
        }} />
      <div id={id} role="listbox" hidden={!visible} aria-label={t('search.ph')}
        className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-blue-100 bg-white shadow-pop">
        {!results.length && <div role="option" aria-selected={false} aria-disabled className="p-4 text-sm">{t('search.noResults')}</div>}
        {results.map((s, i) => <button key={s.ticker} role="option" id={id+i} tabIndex={-1}
          aria-selected={i === active} onMouseDown={e => e.preventDefault()}
          onMouseEnter={() => setActive(i)} onClick={() => onPick(s.ticker)}
          className="block w-full px-4 py-2 text-left aria-selected:bg-blue-50">
          <span className="block truncate text-sm font-semibold">{s.name}</span>
          <span className="block text-xs text-slate-600">{s.ticker} · {s.exchange} · {s.currency}</span>
        </button>)}
      </div>
    </div>
  );
}
