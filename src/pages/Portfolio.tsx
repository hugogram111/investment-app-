import { useMarket, useQuotes } from '@/lib/market';
import { valuation } from '@/lib/valuation';
import { supabase } from '@/lib/supabase';
import { useEffect, useState } from 'react';
import { Bell, BriefcaseBusiness, Newspaper, Trash2, Undo2 } from 'lucide-react';
import { AssetPicker } from '@/components/AssetPicker';
import type { Page } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { useFormat } from '@/lib/format';
import { feed } from '@/lib/feed';
import { analyse, amount, positionAsset, displayTicker, type Mix, type Position } from '@/lib/portfolio';
type Props = { draft?: { query: string; kind: import('@/lib/portfolio').Kind }; go: (p: Page) => void };
type Lists = { current: Position[]; plan: Position[] };
const colors = [
  '#255ab9',
  '#0d9385',
  '#e59e24',
  '#7751be',
  '#cd516e',
  '#2a8ebd',
  '#b95522',
  '#638333',
  '#956247',
  '#aa509e',
  '#47468d',
  '#e57a24',
  '#94a3b8',
];
function read(key: string, cloud?: string): Lists | null {
  try {
    const data = JSON.parse(cloud ?? localStorage.getItem(key) ?? '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const rename: Record<string, string> = {
      'SPVUSGKL.CO': 'SPIUSGKL.CO',
      'SPVEMIKL.CO': 'SPIEMIKL.CO',
      'BTC-USD': 'BTC-DKK',
      'ETH-USD': 'ETH-DKK',
      'XRP-USD': 'XRP-DKK',
      'SOL-USD': 'SOL-DKK',
      'ADA-USD': 'ADA-DKK',
      'DOGE-USD': 'DOGE-DKK',
    };
    const valid = (v: unknown) =>
      Array.isArray(v)
        ? (v
            .map((r) =>
              r && Object.prototype.hasOwnProperty.call(rename, r.ticker)
                ? { ...r, ticker: rename[r.ticker] }
                : r,
            )
            .filter((r) => r && positionAsset(r) && typeof r.amount === 'string') as Position[])
        : [];
    const current = valid(data.current),
      plan = valid(data.plan);
    if (
      (data.current !== undefined &&
        (!Array.isArray(data.current) || current.length !== data.current.length)) ||
      (data.plan !== undefined && (!Array.isArray(data.plan) || plan.length !== data.plan.length))
    )
      return null;
    return { current, plan };
  } catch {
    return null;
  }
}
export function Portfolio({ go, draft }: Props) {
  const { user, loading } = useAuth();
  const key = 'klarsyn-portfolios-v1-' + (user?.id ?? 'guest');
  return loading ? null : <Editor draft={draft} key={key} storage={key} go={go} />;
}
function Editor({ storage, go, draft }: Props & { storage: string }) {
  const { lang, t } = useLang(),
    da = lang === 'da';
  const { number } = useFormat();
  const txt = (a: string, b: string) => (da ? a : b);
  const [initialDraft, setInitialDraft] = useState(draft);
  const [initial] = useState(() => read(storage));
  const [lists, setLists] = useState<Lists>(initial ?? { current: [], plan: [] });
  const [mode, setMode] = useState<keyof Lists>(() => {
    try {
      return sessionStorage.getItem(storage) === 'plan' ? 'plan' : 'current';
    } catch {
      return 'current';
    }
  });
  const [undo, setUndo] = useState<Lists | null>(null);
  const [error, setError] = useState(!initial);
  const [mix, setMix] = useState<Record<string, Mix | null>>({});
  const rows = lists[mode];
  const { user } = useAuth();
  const { getStock } = useMarket();
  const [sync, setSync] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(() => { try {return Number(localStorage.getItem(storage+'-revision'))||0} catch {return 0} });
  async function transfer(upload: boolean) {
    if (!user || !supabase || busy) return;
    if (
      !upload &&
      !window.confirm(
        txt(
          'Erstat begge lokale lister med den gemte kopi?',
          'Replace both local lists with the saved copy?',
        ),
      )
    )
      return;
    setBusy(true);
    try {
      const before = localStorage.getItem(storage);
      const table = supabase.from('portfolios');
      const result = await (upload
        ? (revision
            ? table
                .update({ payload: lists, revision: revision + 1 })
                .eq('user_id', user.id)
                .eq('revision', revision)
            : table.insert({ user_id: user.id, payload: lists })
          )
            .select('payload,revision')
            .maybeSingle()
        : table.select('payload,revision').eq('user_id', user.id).maybeSingle());
      if (result.error || !result.data) {
        setSync(
          result.error?.code === '23505' || (!result.error && upload)
            ? txt(
                'Der findes en nyere kopi. Hent den før næste upload.',
                'Newer copy exists. Download before uploading.',
              )
            : result.error
              ? t('account.storageError')
              : txt('Ingen gemt kopi', 'No saved copy'),
        );
        return;
      }
      if (!upload) {
        const next = read(storage, JSON.stringify(result.data.payload));
        if (!next || localStorage.getItem(storage) !== before) throw Error();
        setUndo(lists);
        save(next);
      }
      localStorage.setItem(storage+'-revision',String(result.data.revision));setRevision(result.data.revision);
      setSync(txt('Seneste overførsel gennemført', 'Last transfer complete') + ' · v' + result.data.revision);
    } catch {
      setSync(t('account.storageError'));
    } finally {
      setBusy(false);
    }
  }
  const symbols = new Set<string>();
  for (const row of rows)
    if (row.quantity !== undefined && !positionAsset(row)?.is_manual) {
      symbols.add(row.ticker);
      const c = positionAsset(row)?.currency;
      if (c === 'EUR' || c === 'USD') symbols.add(c + 'DKK=X');
    }
  useQuotes('valuation', [...symbols]);
  const valuations = rows.map((row) => {
    const asset = positionAsset(row),
      q = getStock(row.ticker);
    if (row.quantity === undefined || !q || q.dataSource !== 'market' || q.currency !== asset?.currency)
      return null;
    const fx = q.currency === 'DKK' ? 1 : (getStock(q.currency + 'DKK=X')?.price ?? NaN);
    return valuation(row.quantity, row.basis ?? '', q.price, fx);
  });
  const valued = rows.map((r, i) => ({ ...r, amount: valuations[i]?.amount ?? r.amount }));
  const other = mode === 'current' ? 'plan' : 'current';
  const funds = rows
    .filter((r) => !positionAsset(r)?.is_manual && ['fund', 'ETF'].includes(positionAsset(r)!.kind))
    .map((r) => r.ticker);
  const key = funds.join(',');
  useEffect(() => {
    let active = true;
    const tickers = key.split(',').filter(Boolean);
    async function load() {
      for (const symbol of tickers) {
        if (!active) return;
        const data = await feed<Mix | null>('market-research', new URLSearchParams({ mix: symbol })).catch(
          () => null,
        );
        if (active) setMix((old) => ({ ...old, [symbol]: data?.symbol === symbol ? data : null }));
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [key]);
  function save(next: Lists) {
    if (!initial) return;
    setLists(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setError(false);
    } catch {
      setError(true);
    }
  }
  function update(next: Position[], remember = true) {
    setUndo(remember ? lists : null);
    save({ ...lists, [mode]: next });
  }
  if (!initial)
    return (
      <p role="alert" className="card p-4">
        {t('account.storageError')}
      </p>
    );
  const pct = (x: number) => number(x, { style: 'percent', maximumFractionDigits: 2 });
  const names = da
    ? [
        'Teknologi',
        'Sundhed og medicinal',
        'Finans',
        'Industri',
        'Cyklisk forbrug',
        'Stabilt forbrug',
        'Energi',
        'Forsyning',
        'Ejendomme',
        'Råvarer',
        'Kommunikation',
        'Krypto',
        'Øvrigt / ukendt',
      ]
    : [
        'Technology',
        'Health care',
        'Financials',
        'Industrials',
        'Consumer discretionary',
        'Consumer staples',
        'Energy',
        'Utilities',
        'Real estate',
        'Materials',
        'Communication',
        'Crypto',
        'Other / unknown',
      ];
  const types = { stock: t('nav.stocks'), ETF: 'ETF', fund: t('asset.funds'), crypto: t('nav.crypto') };
  const { total, sectors, positions, top3, effective, overlaps, types: weights } = analyse(valued, mix);
  const leader = positions[0];
  const slices = sectors
    .map((value, i) => ({ value, i }))
    .filter((s) => s.value > 0.00000001)
    .sort((a, b) => b.value - a.value);
  let end = 0;
  const gradient = slices
    .map(({ value, i }) => {
      const start = end;
      end += value * 100;
      return colors[i] + ' ' + start + '% ' + end + '%';
    })
    .join(',');
  const loading = funds.some((k) => mix[k] === undefined);
  const add = (ticker: string) => {
    if (!rows.some((r) => r.ticker === ticker)) update([{ ticker, amount: '' }, ...rows], false);
    requestAnimationFrame(() => {
      const el = document.getElementById('value-' + ticker) as HTMLInputElement | null;
      el?.focus();
      el?.select();
    });
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <div>
          <h1 className="font-bold text-2xl text-navy-900">{txt('Min portefølje', 'My portfolio')}</h1>
          <p className="text-sm text-slate-600 mt-1">
            {txt(
              'Indtast værdien af hver position i kroner. Beløbene gemmes i denne browser.',
              'Enter each position’s value in DKK. Values are saved in this browser.',
            )}
          </p>
        </div>
        <div className="flex bg-slate-200/80 rounded-full p-1">
          {(['current', 'plan'] as const).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setInitialDraft(undefined);
                setUndo(null);
                try {
                  sessionStorage.setItem(storage, m);
                } catch {
                  /* memory only */
                }
              }}
              className="rounded-full px-4 py-2 text-sm font-semibold aria-pressed:bg-white aria-pressed:shadow-sm"
            >
              {m === 'current' ? txt('Nuværende', 'Current') : txt('Planlagt', 'Planned')}
            </button>
          ))}
        </div>
      </div>
      {user && (
        <div className="card p-3 flex flex-wrap gap-2 items-center text-xs">
          <button className="btn-secondary" disabled={busy} onClick={() => void transfer(true)}>
            {txt('Gem begge lister på konto', 'Save both lists to account')}
          </button>
          <button className="btn-secondary" disabled={busy} onClick={() => void transfer(false)}>
            {txt('Hent fra konto', 'Load from account')}
          </button>
          <span role="status">{sync}</span>
        </div>
      )}
      {error && <p role="alert">{t('account.storageError')}</p>}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] items-start">
        <div className="min-w-0 space-y-4">
          <section className="card p-4 sm:p-5">
            <h2 className="font-bold mb-3">{txt('Tilføj en position', 'Add a position')}</h2>
            <AssetPicker
              initialDraft={initialDraft}
              key={mode}
              onPick={add}
              onManual={(row) => update([row, ...rows])}
            />
            <div className="flex justify-between gap-2 flex-wrap py-4 border-b mt-2">
              <strong>{txt('Samlet værdi', 'Total value')}</strong>
              <b>{number(total, { maximumFractionDigits: 2 })} DKK</b>
            </div>
            {!rows.length && (
              <div className="py-7 text-center text-sm text-slate-500">
                <BriefcaseBusiness className="mx-auto mb-2 text-blue-600" />
                {txt(
                  'Søg efter et navn eller symbol, og skriv beløbet.',
                  'Find a name or symbol and enter its value.',
                )}
                {lists[other].length > 0 && (
                  <button
                    className="btn-secondary mt-4 mx-auto block"
                    onClick={() => update([...lists[other]])}
                  >
                    {txt('Kopiér fra den anden liste', 'Copy from the other list')}
                  </button>
                )}
              </div>
            )}
            {rows.map((r, i) => {
              const a = positionAsset(r)!;
              return (
                <div key={a.ticker} className="py-3 border-b border-slate-100">
                  <div className="flex gap-2 items-center">
                    <div className="flex-1 min-w-0">
                      <b className="text-sm">{displayTicker(a)}</b>{' '}
                      <span className="text-xs text-slate-500">{types[a.kind]}</span>
                      <p className="truncate text-xs text-slate-600" title={a.name}>
                        {a.is_manual
                          ? t('asset.value')
                          : [a.name, a.isin, a.currency].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {!a.is_manual && (
                      <button
                        className="text-blue-700 p-2"
                        aria-label={t('alerts.title') + ' ' + displayTicker(a)}
                        onClick={() => go({ name: 'alerts', ticker: a.ticker })}
                      >
                        <Bell size={17} />
                      </button>
                    )}
                    {!a.is_manual && (
                      <button
                        className="text-blue-700 p-2"
                        aria-label={t('nav.news') + ' ' + a.ticker}
                        title={t('nav.news')}
                        onClick={() => go({ name: 'news', ticker: a.ticker })}
                      >
                        <Newspaper size={17} />
                      </button>
                    )}
                    <button
                      className="text-slate-500 hover:text-red-600 p-2"
                      aria-label={txt('Fjern ', 'Remove ') + displayTicker(a)}
                      onClick={() => update(rows.filter((x) => x.ticker !== r.ticker))}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                  {!a.is_manual && ['DKK', 'USD', 'EUR'].includes(a.currency ?? '') && (
                    <div className="text-xs mt-2 text-slate-600">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={r.quantity !== undefined}
                          onChange={(e) =>
                            update(
                              rows.map((x, j) =>
                                i === j ? { ...x, quantity: e.target.checked ? '' : undefined } : x,
                              ),
                            )
                          }
                        />
                        {txt('Beregn ud fra antal', 'Calculate from units')}
                      </label>
                      {r.quantity !== undefined && (
                        <>
                          <div className="grid grid-cols-2 gap-2 my-2">
                            {(['quantity', 'basis'] as const).map((field) => (
                              <label key={field}>
                                {field === 'quantity'
                                  ? txt('Antal', 'Units')
                                  : txt('Købspris pr. stk.', 'Cost per unit') + ' · ' + a.currency}
                                <input
                                  className="input"
                                  inputMode="decimal"
                                  value={r[field] ?? ''}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    if (/^\d{0,12}([.,]\d{0,12})?$/.test(v))
                                      update(
                                        rows.map((x, j) => (i === j ? { ...x, [field]: v } : x)),
                                        false,
                                      );
                                  }}
                                />
                              </label>
                            ))}
                          </div>
                          {valuations[i] ? (
                            <b>
                              {txt('Seneste værdi', 'Latest value')} · {number(Number(valued[i].amount))} DKK{' '}
                              {valuations[i]?.performance != null &&
                                ' · ' +
                                  txt('Kursafkast', 'Price return') +
                                  ' ' +
                                  pct(valuations[i]!.performance!) +
                                  ' (' +
                                  a.currency +
                                  ')'}
                            </b>
                          ) : (
                            <span className="text-amber-700">
                              {txt(
                                'Antal eller kurs mangler. Bruger manuelt beløb.',
                                'Missing units or quote. Using manual amount.',
                              )}
                            </span>
                          )}
                          <p>{txt('Manuelt reservebeløb', 'Manual fallback')}</p>
                        </>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    <input
                      className="input max-w-40 py-2"
                      inputMode="decimal"
                      id={'value-' + a.ticker}
                      aria-label={displayTicker(a) + ' DKK'}
                      placeholder="0,00"
                      value={r.amount}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\s/g, '');
                        if (/^\d{0,12}([.,]\d{0,2})?$/.test(value))
                          update(
                            rows.map((x, j) => (i === j ? { ...x, amount: value } : x)),
                            false,
                          );
                      }}
                    />
                    <span className="text-xs text-slate-500">DKK</span>
                    <strong className="ml-auto text-sm text-blue-800">
                      {pct(total ? amount(valued[i].amount) / total : 0)}
                    </strong>
                  </div>
                </div>
              );
            })}
            {undo && (
              <button
                className="mt-3 text-xs text-blue-700 inline-flex gap-1"
                onClick={() => {
                  save(undo);
                  setUndo(null);
                }}
              >
                <Undo2 size={14} />
                {txt('Fortryd ændring af listen', 'Undo list change')}
              </button>
            )}
          </section>
          {!!total && (
            <section className="card p-5">
              <h2 className="font-bold">{txt('Aktivtyper', 'Asset types')}</h2>
              {Object.entries(weights)
                .filter(([, v]) => v > 0)
                .map(([k, v]) => (
                  <div key={k} className="mt-3 text-sm">
                    <div className="flex justify-between">
                      <span>{types[k as keyof typeof types]}</span>
                      <b>{pct(v)}</b>
                    </div>
                    <div className="bg-blue-50 mt-1 rounded h-2">
                      <div className="h-full rounded bg-blue-600" style={{ width: v * 100 + '%' }} />
                    </div>
                  </div>
                ))}
            </section>
          )}
        </div>
        <div className="space-y-4 min-w-0">
          <section className="card p-5">
            <h2 className="font-bold">{txt('Sektorfordeling', 'Sector breakdown')}</h2>
            <div className="grid sm:grid-cols-[150px_1fr] items-center gap-5 py-5">
              <div
                className="mx-auto w-36 h-36 rounded-full grid place-items-center"
                style={{ background: gradient ? 'conic-gradient(' + gradient + ')' : '#e2e8f0' }}
              >
                <div className="bg-white rounded-full w-28 h-28 flex flex-col items-center justify-center">
                  <b className="text-2xl">{positions.length}</b>
                  <span className="text-xs text-slate-500">{txt('positioner', 'positions')}</span>
                </div>
              </div>
              <div className="space-y-2">
                {slices.map(({ value, i }) => (
                  <div className="flex items-center gap-2 text-sm" key={i}>
                    <span className="w-2.5 h-2.5 shrink-0 rounded-full" style={{ background: colors[i] }} />
                    {names[i]}
                    <strong className="ml-auto">{pct(value)}</strong>
                  </div>
                ))}
                {!total && (
                  <p className="text-sm text-slate-500">
                    {txt(
                      'Når du angiver et beløb, kan du se, hvor stor en del der ligger i fx teknologi og sundhed.',
                      'Enter a value to see your exposure to sectors such as technology and health care.',
                    )}
                  </p>
                )}
              </div>
            </div>
            {loading && (
              <p role="status" className="text-sm text-blue-700">
                {txt('Henter fondenes sektorfordeling…', 'Loading fund sectors…')}
              </p>
            )}
            {total > 0 && (
              <p className="text-xs text-slate-600">
                {txt('Kendt aktiesektor', 'Known equity sector')} ·{' '}
                {pct(sectors.slice(0, 11).reduce((a, b) => a + b, 0))}
              </p>
            )}
            {funds.map((k) => (
              <div className="text-xs mt-2" key={k}>
                <a
                  href={'https://finance.yahoo.com/quote/' + k + '/holdings/'}
                  target="_blank"
                  rel="noreferrer"
                  className="underline text-blue-700"
                >
                  {k} ↗
                </a>{' '}
                ·{' '}
                {mix[k]
                  ? txt('Hentet ', 'Retrieved ') +
                    new Date(mix[k]!.checked).toLocaleDateString(da ? 'da-DK' : 'en-GB')
                  : mix[k] === null
                    ? txt('Ingen sektorfordeling', 'No breakdown available')
                    : '…'}
              </div>
            ))}
            <p className="text-xs leading-relaxed mt-3 text-slate-500">
              {txt(
                'Sektorer er estimater. Kontanter, obligationer og manglende data indgår i øvrigt / ukendt. Fondsdata kan være forsinkede.',
                'Sector estimates include cash, bonds and missing data in other / unknown. Fund data may lag.',
              )}
            </p>
          </section>
          <section className="rounded-2xl bg-navy-900 text-white p-5">
            <h2 className="font-bold">{txt('Spredning mellem positioner', 'Position concentration')}</h2>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {[
                [
                  txt('Største position', 'Largest position'),
                  leader ? displayTicker(positionAsset(leader)!) + ' · ' + pct(leader.weight) : '—',
                ],
                [txt('Tre største', 'Top three'), total ? pct(top3) : '—'],
                [
                  txt('Effektivt antal', 'Effective count'),
                  total ? number(effective, { maximumFractionDigits: 2 }) : '—',
                ],
                [
                  txt('Aktiesektorer', 'Equity sectors'),
                  String(sectors.slice(0, 11).filter((x) => x > 0).length),
                ],
              ].map(([label, v]) => (
                <div key={label} className="bg-white/10 rounded-xl p-3">
                  <p className="text-xs text-blue-100">{label}</p>
                  <p className="font-bold mt-1">{v}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-blue-100">
              {txt(
                'Effektivt antal viser, hvor mange lige store positioner der svarer til din fordeling. Hver fond tæller som én position, selv om den kan rumme mange selskaber.',
                'Effective count expresses concentration as an equivalent number of equally weighted positions. Each fund counts as one position regardless of its holdings.',
              )}
            </p>
          </section>
          {funds.length > 0 && (
            <section className="card p-5">
              <h2 className="font-bold">{txt('Muligt overlap', 'Possible overlap')}</h2>
              {overlaps.map(([key, v]) => (
                <div key={key} className="mt-3 text-sm">
                  <b>
                    {key} · {pct(v.sum)}
                  </b>
                  <p className="text-slate-500 text-xs">{v.via.join(' + ')}</p>
                </div>
              ))}
              <p className="mt-3 text-xs text-slate-600">
                {txt(
                  'Viser selskaber med samme symbol flere steder. Kun direkte aktier og fondenes tilgængelige topbeholdninger tælles med. Der kan være mere overlap.',
                  'Matches repeated symbols across direct stocks and available top fund holdings only. Actual overlap may be larger.',
                )}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
