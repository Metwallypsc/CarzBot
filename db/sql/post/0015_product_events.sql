-- Additive. No account ID, IP, raw agent, URLs, free text or VINs.
CREATE TABLE IF NOT EXISTS product_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  visitor uuid NOT NULL,
  visit uuid NOT NULL,
  member char(64),
  kind text NOT NULL CHECK (kind IN ('view','click','feature','brand','model','search','registration','login','failure')),
  page varchar(30) NOT NULL,
  label varchar(110),
  brand varchar(64),
  model varchar(100),
  source varchar(24) NOT NULL,
  country char(2),
  region varchar(4),
  device varchar(10) NOT NULL,
  browser varchar(12) NOT NULL
);
CREATE INDEX IF NOT EXISTS product_events_time ON product_events(occurred_at DESC);
CREATE INDEX IF NOT EXISTS product_events_returning ON product_events(visitor, occurred_at);
CREATE INDEX IF NOT EXISTS product_events_visit ON product_events(visit, occurred_at);
CREATE INDEX IF NOT EXISTS users_created_idx ON users(created_at);
-- Retention runs in small batches alongside ingestion of new activity.
CREATE OR REPLACE FUNCTION expire_product_events() RETURNS void LANGUAGE sql AS $$
  DELETE FROM product_events WHERE id IN (
    SELECT id FROM product_events WHERE occurred_at < now() - interval '180 days'
    ORDER BY occurred_at LIMIT 1000
  )
$$;
