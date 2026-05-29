-- ============================================================
-- Track It ZA — Supabase Schema
-- Run this in the Supabase SQL editor to set up your database.
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
-- PRODUCTS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  url         TEXT NOT NULL UNIQUE,
  title       TEXT,
  image_url   TEXT,
  current_price NUMERIC(10, 2),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------
-- PRICE HISTORY
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS price_history (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  price       NUMERIC(10, 2) NOT NULL,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_history_product_id ON price_history(product_id);
CREATE INDEX IF NOT EXISTS idx_price_history_recorded_at ON price_history(recorded_at DESC);

-- ------------------------------------------------------------
-- ALERTS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS alerts (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id   UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  target_price NUMERIC(10, 2) NOT NULL,
  email        TEXT NOT NULL,
  triggered    BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alerts_product_id ON alerts(product_id);
CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts(user_id);

-- ------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ------------------------------------------------------------
ALTER TABLE products      ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts        ENABLE ROW LEVEL SECURITY;

-- Products: publicly readable, anyone can insert/update (scrapers use service key)
CREATE POLICY "products_select" ON products FOR SELECT USING (true);
CREATE POLICY "products_insert" ON products FOR INSERT WITH CHECK (true);
CREATE POLICY "products_update" ON products FOR UPDATE USING (true);

-- Price history: publicly readable, service key handles inserts
CREATE POLICY "price_history_select" ON price_history FOR SELECT USING (true);
CREATE POLICY "price_history_insert" ON price_history FOR INSERT WITH CHECK (true);

-- Alerts: users can only manage their own alerts
CREATE POLICY "alerts_select" ON alerts FOR SELECT
  USING (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "alerts_insert" ON alerts FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "alerts_update" ON alerts FOR UPDATE
  USING (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "alerts_delete" ON alerts FOR DELETE
  USING (auth.uid() = user_id OR user_id IS NULL);

-- ------------------------------------------------------------
-- HELPER FUNCTION: get price stats for a product
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_price_stats(p_product_id UUID)
RETURNS TABLE(
  min_price  NUMERIC,
  max_price  NUMERIC,
  avg_price  NUMERIC,
  data_points BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    MIN(price)   AS min_price,
    MAX(price)   AS max_price,
    AVG(price)   AS avg_price,
    COUNT(*)     AS data_points
  FROM price_history
  WHERE product_id = p_product_id;
END;
$$ LANGUAGE plpgsql;
