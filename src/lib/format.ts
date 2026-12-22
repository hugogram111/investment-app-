import { useLang } from './i18n';

export function useFormat() {
  const { locale } = useLang();
  const number = (value: number, options?: Intl.NumberFormatOptions) =>
    Number.isFinite(value) ? new Intl.NumberFormat(locale, options).format(value) : '—';
  const formatPrice = (price: number, currency: string) => {
    try {
      return number(price, {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        minimumFractionDigits: 2,
        maximumFractionDigits: Math.abs(price) < 1 ? 12 : 2,
      });
    } catch {
      return number(price, { maximumFractionDigits: 2 }) + ' ' + currency;
    }
  };
  const formatPct = (pct: number) =>
    number(pct / 100, {
      style: 'percent',
      signDisplay: 'exceptZero',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const formatMarketCap = (capB: number, currency: string) => {
    try {
      return number(capB * 1e9, {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        notation: 'compact',
        maximumFractionDigits: 1,
      });
    } catch {
      return formatPrice(capB * 1e9, currency);
    }
  };
  const formatDate = (iso: string) =>
    Number.isFinite(Date.parse(iso))
      ? new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          ...(iso.length === 10 ? { timeZone: 'UTC' } : {}),
        }).format(new Date(iso))
      : '—';
  const formatDateTime = (iso: string) =>
    Number.isFinite(Date.parse(iso))
      ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
      : '—';
  const formatDateShort = (iso: string) =>
    Number.isFinite(Date.parse(iso))
      ? new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'short',
          ...(iso.length === 10 ? { timeZone: 'UTC' } : {}),
        }).format(new Date(iso))
      : '—';
  const timeAgo = (iso: string) => {
    const diff = (Date.parse(iso) - Date.now()) / 1000;
    if (!Number.isFinite(diff)) return '—';
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    if (Math.abs(diff) < 60) return rtf.format(Math.round(diff), 'second');
    if (Math.abs(diff) < 3600) return rtf.format(Math.round(diff / 60), 'minute');
    if (Math.abs(diff) < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
    if (Math.abs(diff) < 7 * 86400) return rtf.format(Math.round(diff / 86400), 'day');
    return formatDate(iso);
  };
  return {
    number,
    formatPrice,
    formatPct,
    formatMarketCap,
    formatDate,
    formatDateTime,
    formatDateShort,
    timeAgo,
    locale,
  };
}
