-- V2 ASML was the Amsterdam listing. V3 uses ASML for the Nasdaq listing.
update public.watchlist_items set ticker='ASML.AS' where ticker='ASML';
update public.price_alerts set ticker='ASML.AS' where ticker='ASML';
