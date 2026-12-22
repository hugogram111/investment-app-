import { useState } from 'react';
import { amount, type Kind, type Position } from '@/lib/portfolio';
import { useLang } from '@/lib/i18n';
export function ManualPosition({
  query,
  category,
  save,
  close,
}: {
  query: string;
  category: Kind;
  save: (r: Position) => void;
  close: () => void;
}) {
  const { t } = useLang();
  const [name, setName] = useState(query),
    [value, setValue] = useState(''),
    [kind, setKind] = useState(category);
  return (
    <form
      className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || amount(value) <= 0) return;
        const ticker = 'USER-' + crypto.randomUUID();
        save({
          ticker,
          amount: value,
          manual: { name: name.trim(), ticker, kind, is_manual: true, currency: 'DKK' },
        });
        close();
      }}
    >
      <label className="label">
        {t('asset.name')}
        <input
          autoFocus
          required
          maxLength={100}
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="label">
        {t('asset.amount')}
        <input
          required
          className="input"
          inputMode="decimal"
          placeholder="1250,50"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {value && !amount(value) && (
        <p role="alert" className="text-sm text-red-600">
          {t('asset.badAmount')}
        </p>
      )}
      <label className="label">
        {t('asset.kind')}
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          <option value="stock">{t('asset.stock')}</option>
          <option>ETF</option>
          <option value="fund">{t('asset.fund')}</option>
          <option value="crypto">{t('nav.crypto')}</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button disabled={!name.trim() || !amount(value)} className="btn-primary">
          {t('asset.add')}
        </button>
        <button type="button" className="btn-secondary" onClick={close}>
          {t('asset.cancel')}
        </button>
      </div>
    </form>
  );
}
