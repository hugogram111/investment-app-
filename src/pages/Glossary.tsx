import { glossaryTranslation } from '@/lib/glossaryTranslations';
import { useLang } from '@/lib/i18n';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';

interface Term {
  term: string;
  simple: string;
  detail: string;
  group: string;
}

const TERMS: Term[] = [
  {
    term: 'Share (stock)',
    group: 'Basics',
    simple: 'A tiny piece of ownership in a company.',
    detail:
      'When you buy a share, you own a small part of that company. If the company does well, your piece becomes more valuable. If it struggles, it can lose value.',
  },
  {
    term: 'Ticker',
    group: 'Basics',
    simple: 'A short code that identifies a stock.',
    detail:
      'Every listed company has a unique abbreviation, like NVDA for NVIDIA or MSFT for Microsoft. It\'s how stocks are identified on exchanges.',
  },
  {
    term: 'Stock price',
    group: 'Basics',
    simple: 'What one share costs right now.',
    detail:
      'The price changes constantly while the market is open, based on how many people want to buy versus sell. News, results and expectations all influence it.',
  },
  {
    term: 'Market capitalisation (market cap)',
    group: 'Basics',
    simple: 'The total value of all a company\'s shares.',
    detail:
      'Share price × number of shares. It tells you how big a company is. Large-cap companies (like Apple) are usually more stable; small-caps tend to swing more.',
  },
  {
    term: 'Previous close',
    group: 'Price movements',
    simple: 'The price when the market last closed.',
    detail:
      'Daily changes are measured against this number. If a stock closed at 100 yesterday and trades at 105 today, it is up 5%.',
  },
  {
    term: 'Volatility',
    group: 'Price movements',
    simple: 'How much a price jumps around.',
    detail:
      'A volatile stock moves up and down a lot in short periods. It offers bigger potential gains but also bigger potential losses.',
  },
  {
    term: 'Bull market / Bear market',
    group: 'Price movements',
    simple: 'Rising markets vs. falling markets.',
    detail:
      '"Bull" describes a period when prices are rising and optimism is high. "Bear" describes falling prices and pessimism. Neither lasts forever.',
  },
  {
    term: 'Index (e.g. S&P 500)',
    group: 'Markets',
    simple: 'A basket that tracks many stocks at once.',
    detail:
      'An index measures the combined performance of a group of companies. The S&P 500 tracks 500 large US companies, so it gives a quick read on the US market.',
  },
  {
    term: 'Exchange',
    group: 'Markets',
    simple: 'The marketplace where a stock is traded.',
    detail:
      'Examples: NASDAQ and NYSE in the US, Euronext Amsterdam in Europe, Nasdaq Copenhagen in Denmark. Each has opening hours and rules.',
  },
  {
    term: 'Analyst rating (Buy / Hold / Sell)',
    group: 'Analysts',
    simple: 'An expert\'s opinion on a stock.',
    detail:
      'Analysts at banks study companies and publish opinions: Buy (expected to do well), Hold (keep, don\'t rush to buy more) or Sell (may fall). These are opinions, not guarantees — and analysts can be wrong.',
  },
  {
    term: 'Price target',
    group: 'Analysts',
    simple: 'An analyst\'s estimate of what a share is worth.',
    detail:
      'Usually a 12-month guess based on the company\'s earnings and outlook. Targets differ between analysts and often change. Treat them as one input, never a promise.',
  },
  {
    term: 'Upgrade / Downgrade',
    group: 'Analysts',
    simple: 'When an analyst changes their opinion.',
    detail:
      'An upgrade means the analyst became more positive (e.g. Hold → Buy). A downgrade means less positive. Markets often react, but the effect is usually short-lived.',
  },
  {
    term: 'Earnings report',
    group: 'Company results',
    simple: 'The company\'s regular financial report card.',
    detail:
      'Every 3 months, public companies publish revenue and profit. Investors compare the numbers to expectations, which often causes sharp price moves on the day.',
  },
  {
    term: 'Revenue / Profit',
    group: 'Company results',
    simple: 'Money in vs. money kept.',
    detail:
      'Revenue is everything a company earns from sales. Profit is what remains after all costs. Growing profit is usually what drives share prices up over time.',
  },
  {
    term: 'Dividend',
    group: 'Company results',
    simple: 'A cash payment some companies give shareholders.',
    detail:
      'Profitable, mature companies often share part of their profit with owners. Not all companies pay dividends — many fast-growing ones reinvest instead.',
  },
  {
    term: 'P/E ratio',
    group: 'Valuation',
    simple: 'How expensive a stock is compared to its profit.',
    detail:
      'Share price divided by profit per share. A high P/E can mean high growth expectations — or an expensive stock. Compare within the same industry.',
  },
  {
    term: 'Diversification',
    group: 'Risk',
    simple: 'Don\'t put all your eggs in one basket.',
    detail:
      'Spreading money across many companies, industries and countries lowers the risk that one bad investment hurts you badly.',
  },
  {
    term: 'Risk tolerance',
    group: 'Risk',
    simple: 'How much ups and downs you can stomach.',
    detail:
      'Only invest in a way that lets you sleep at night. Money you may need soon generally shouldn\'t be in the stock market.',
  },
  {
    term: 'Interest rate',
    group: 'Economy',
    simple: 'The price of money, set by central banks.',
    detail:
      'When central banks raise rates, borrowing becomes costlier, which can cool the economy and often weighs on share prices. Lower rates usually help.',
  },
  {
    term: 'Inflation',
    group: 'Economy',
    simple: 'Prices rising over time.',
    detail:
      'When inflation is high, money buys less than before. Central banks fight it with higher interest rates, which affects stocks.',
  },
];

const GROUPS = ['Basics', 'Price movements', 'Markets', 'Analysts', 'Company results', 'Valuation', 'Risk', 'Economy'];

export function Glossary() {
  const { t, lang } = useLang();
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const query = q.trim().toLocaleLowerCase();
    return TERMS.map((term,index) => {
      const localized = glossaryTranslation(lang,index);
      return localized ? { ...term, term: localized[0], simple: localized[1], detail: '', original: term.term } : { ...term, original: term.term };
    }).filter(term => [term.term,term.original,term.simple,term.detail].some(v=>v.toLocaleLowerCase().includes(query)));
  }, [q,lang]);
  const groupKeys = ['gBasics','gMoves','gMarkets','gAnalysts','gResults','gValuation','gRisk','gEconomy'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{t("glossary.title")}</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">{t("glossary.sub")}</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("glossary.searchPh")}
          className="input pl-10"
          aria-label={t("glossary.searchPh")}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {GROUPS.map((g) => {
          const items = filtered.filter((t) => t.group === g);
          if (items.length === 0) return null;
          return (
            <section key={g} className="card p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">{t("glossary." + groupKeys[GROUPS.indexOf(g)])}</h2>
              <dl className="mt-3 space-y-4">
                {items.map((t) => (
                  <div key={t.term} className="border-l-2 border-blue-100 pl-4">
                    <dt className="text-sm font-bold text-navy-900">{t.term}{lang !== "en" && <span className="ml-1 text-xs font-normal text-slate-400" lang="en">({t.original})</span>}</dt>
                    <dd className="mt-0.5 text-sm text-slate-600">
                      <span className="font-medium">{t.simple}</span> {t.detail}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">{t("glossary.noMatch")}</p>
      )}

      <div className="rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 p-6 text-white">
        <h2 className="text-lg font-bold">{t("glossary.threeTitle")}</h2>
        <ol className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300">
          <li>{t("glossary.t1")}</li>
          <li>{t("glossary.t2")}</li>
          <li>{t("glossary.t3")}</li>
        </ol>
      </div>
    </div>
  );
}
