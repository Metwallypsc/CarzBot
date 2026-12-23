-- CarzBot 2.0 Phase 3 Flywheel Schema Extension (idempotent)
-- Adds `demand_backlog` (unmet Egypt searches & mismatch alerts) and `sold_in_egypt` strict gate column.

ALTER TABLE carzbot_v2.egypt_vehicles
  ADD COLUMN IF NOT EXISTS sold_in_egypt BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS carzbot_v2.demand_backlog (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('no_results', 'suspected_mismatch')),
  query_or_part TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE (kind, query_or_part)
);

CREATE INDEX IF NOT EXISTS idx_v2_demand_status_hits
  ON carzbot_v2.demand_backlog (status, hit_count DESC);
