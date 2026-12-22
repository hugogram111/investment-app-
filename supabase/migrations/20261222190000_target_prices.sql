alter table public.price_alerts
  alter column threshold_pct drop not null,
  add column target_price numeric,
  add column target_currency text,
  add constraint price_alerts_one_rule check (
    (threshold_pct is not null and target_price is null and target_currency is null)
    or (threshold_pct is null and target_price is not null and target_price > 0 and target_price < 'Infinity'::numeric
        and target_currency is not null and target_currency ~ '^[A-Z]{3}$')
  );
update public.price_alerts set ticker='SPIUSGKL.CO' where ticker='SPVUSGKL.CO';
update public.price_alerts set ticker='SPIEMIKL.CO' where ticker='SPVEMIKL.CO';
