-- Preserve old demo records without exposing them to visitors or claiming
-- they belong to the first person who signs in. Legacy rows have NULL owner.
ALTER TABLE public.watchlist_items ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.price_alerts ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

REVOKE ALL ON public.watchlist_items, public.price_alerts FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.watchlist_items, public.price_alerts TO authenticated;

DROP POLICY IF EXISTS watchlist_select ON public.watchlist_items;
DROP POLICY IF EXISTS watchlist_insert ON public.watchlist_items;
DROP POLICY IF EXISTS watchlist_update ON public.watchlist_items;
DROP POLICY IF EXISTS watchlist_delete ON public.watchlist_items;
DROP POLICY IF EXISTS alerts_select ON public.price_alerts;
DROP POLICY IF EXISTS alerts_insert ON public.price_alerts;
DROP POLICY IF EXISTS alerts_update ON public.price_alerts;
DROP POLICY IF EXISTS alerts_delete ON public.price_alerts;

CREATE POLICY watchlist_owner ON public.watchlist_items FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY alerts_owner ON public.price_alerts FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

CREATE UNIQUE INDEX IF NOT EXISTS watchlist_owner_ticker_unique ON public.watchlist_items(user_id, ticker);
CREATE INDEX IF NOT EXISTS alerts_owner_created ON public.price_alerts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS alerts_active ON public.price_alerts(ticker) WHERE triggered_at IS NULL AND user_id IS NOT NULL;
ALTER TABLE public.price_alerts ADD CONSTRAINT price_alerts_threshold_limit CHECK (threshold_pct <= 1000) NOT VALID;
