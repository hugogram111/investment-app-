export type Rating = 'Buy' | 'Hold' | 'Sell';

export interface PricePoint {
  date: string; // ISO date
  price: number;
}

export interface AnalystRecommendation {
  firm: string;
  analyst: string;
  rating: Rating;
  priceTarget: number;
  date: string; // ISO date
}

export interface StockNewsItem {
  id: string;
  title: string;
  summary: string;
  aiSummary: string;
  category: string;
  source: string;
  url: string;
  publishedAt: string;
  tickers: string[];
  region?: string;
  dataSource?: 'demo' | 'market';
}

export interface Stock {
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  currency: string;
  price: number;
  previousClose: number;
  dayChangePct: number;
  marketCapB: number; // in billions
  description: string;
  beginnerNote: string;
  history: PricePoint[];
  source?: string;
  dataSource: 'unavailable' | 'market';
  quoteAt?: string;
  historySource?: 'demo' | 'market' | 'unavailable';
}

export interface WatchlistItem {
  id: string;
  ticker: string;
  created_at: string;
}

export interface PriceAlert {
  id: string;
  ticker: string;
  direction: 'up' | 'down';
  threshold_pct: number | null;
  target_price?: number | null;
  target_currency?: string | null;
  triggered_at: string | null;
  created_at: string;
}

export interface IndexQuote {
  symbol: string;
  name: string;
  value: number;
  changePct: number;
}
