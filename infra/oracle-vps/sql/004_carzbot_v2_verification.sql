-- =============================================================================
-- CarzBot 2.0 — Phase 1 Verification & Quarantine Governance Migration
-- Idempotent migration adding explicit active / verification_status /
-- quarantine_reason / source_proof columns to carzbot_v2.part_groups.
-- Nightly ingestion (ingest_carzbot_v2.py) MUST preserve active = FALSE
-- quarantined rows and MUST filter WHERE pg.active = TRUE when syncing search.
-- =============================================================================

ALTER TABLE carzbot_v2.part_groups
  ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'verified_primary',
  ADD COLUMN IF NOT EXISTS quarantine_reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS source_proof TEXT NOT NULL DEFAULT '';

-- Constrain verification_status to known governance states (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_part_groups_verification_status'
      AND conrelid = 'carzbot_v2.part_groups'::regclass
  ) THEN
    ALTER TABLE carzbot_v2.part_groups
      ADD CONSTRAINT chk_part_groups_verification_status
      CHECK (verification_status IN ('verified_primary', 'admin_verified', 'quarantined', 'pending_review'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_pg_active_fam_cat
  ON carzbot_v2.part_groups (active, family_slug, category);

CREATE INDEX IF NOT EXISTS idx_pg_verification_status
  ON carzbot_v2.part_groups (verification_status);

CREATE INDEX IF NOT EXISTS idx_vf_pg_egypt_rank
  ON carzbot_v2.vehicle_fitments (part_group_id, egypt_rank_score DESC)
  WHERE is_egypt_market = TRUE;

CREATE INDEX IF NOT EXISTS idx_vf_brand_lower_egypt
  ON carzbot_v2.vehicle_fitments (lower(brand_en), part_group_id)
  WHERE is_egypt_market = TRUE;

CREATE INDEX IF NOT EXISTS idx_pn_pg_rank
  ON carzbot_v2.part_numbers (part_group_id, brand_rank DESC);

-- Relax guest_search_sessions cap from 3 to 100 to support GUEST_SEARCH_LIMIT = 20 cleanly
ALTER TABLE public.guest_search_sessions
  DROP CONSTRAINT IF EXISTS guest_search_sessions_searches_check;
ALTER TABLE public.guest_search_sessions
  ADD CONSTRAINT guest_search_sessions_searches_check CHECK (searches >= 0 AND searches <= 100);
