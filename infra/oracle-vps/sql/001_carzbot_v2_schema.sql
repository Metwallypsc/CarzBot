-- CarzBot 2.0 Unified Egypt-First Automotive Parts & Fitment Graph Schema
-- Deployed into isolated `carzbot_v2` schema (zero impact on `public` auth or legacy `carzbot_catalog`).
-- Safe & idempotent: can be re-run cleanly on staging or production.

CREATE SCHEMA IF NOT EXISTS carzbot_v2;

CREATE TABLE IF NOT EXISTS carzbot_v2.egypt_vehicles (
  id TEXT PRIMARY KEY,                          -- e.g. 'vgv:u70-pro', 'hyundai-kia:hyundai-elantra-ad'
  family_slug TEXT NOT NULL,                    -- e.g. 'vgv', 'hyundai-kia', 'chery-jetour'
  brand_en TEXT NOT NULL,
  brand_ar TEXT NOT NULL DEFAULT '',
  model_en TEXT NOT NULL,
  model_ar TEXT NOT NULL DEFAULT '',
  model_slug TEXT NOT NULL,
  generation_code TEXT NOT NULL DEFAULT '',
  years_label TEXT NOT NULL DEFAULT '',
  year_from SMALLINT,
  year_to SMALLINT,
  engine_codes TEXT[] NOT NULL DEFAULT '{}',
  powertrain TEXT NOT NULL DEFAULT 'ice' CHECK (powertrain IN ('ice', 'hybrid', 'phev', 'ev')),
  egypt_popularity SMALLINT NOT NULL DEFAULT 50 CHECK (egypt_popularity BETWEEN 0 AND 100),
  photo_url TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v2_vehicles_family ON carzbot_v2.egypt_vehicles (family_slug);
CREATE INDEX IF NOT EXISTS idx_v2_vehicles_brand_model ON carzbot_v2.egypt_vehicles (lower(brand_en), lower(model_en));
CREATE INDEX IF NOT EXISTS idx_v2_vehicles_popularity ON carzbot_v2.egypt_vehicles (egypt_popularity DESC);

CREATE TABLE IF NOT EXISTS carzbot_v2.part_groups (
  id TEXT PRIMARY KEY,                          -- e.g. 'vgv:oil-filter-15t', 'denso:IK20TT'
  family_slug TEXT NOT NULL,
  system_slug TEXT NOT NULL,
  category TEXT NOT NULL,
  photo_category TEXT NOT NULL DEFAULT '',
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  position TEXT NOT NULL DEFAULT '',
  specs TEXT NOT NULL DEFAULT '',
  warnings TEXT NOT NULL DEFAULT '',
  safety_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  best_tier TEXT NOT NULL DEFAULT 'shared_oe_cross_ref',
  source_kind TEXT NOT NULL DEFAULT 'master_family',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v2_part_groups_family_cat ON carzbot_v2.part_groups (family_slug, category);
CREATE INDEX IF NOT EXISTS idx_v2_part_groups_category ON carzbot_v2.part_groups (category);

CREATE TABLE IF NOT EXISTS carzbot_v2.part_numbers (
  id BIGSERIAL PRIMARY KEY,
  part_group_id TEXT NOT NULL REFERENCES carzbot_v2.part_groups(id) ON DELETE CASCADE,
  brand TEXT NOT NULL,
  mpn TEXT NOT NULL,
  mpn_norm TEXT NOT NULL,                       -- uppercase alphanumeric only (fast exact B-tree lookup!)
  kind TEXT NOT NULL DEFAULT 'aftermarket' CHECK (kind IN ('oem', 'aftermarket')),
  confidence_tier TEXT NOT NULL DEFAULT 'manufacturer_catalog',
  brand_rank SMALLINT NOT NULL DEFAULT 50 CHECK (brand_rank BETWEEN 0 AND 100),
  source_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE (part_group_id, brand, mpn_norm, kind)
);

CREATE INDEX IF NOT EXISTS idx_v2_part_numbers_mpn_norm ON carzbot_v2.part_numbers (mpn_norm);
CREATE INDEX IF NOT EXISTS idx_v2_part_numbers_group_rank ON carzbot_v2.part_numbers (part_group_id, brand_rank DESC);

CREATE TABLE IF NOT EXISTS carzbot_v2.vehicle_fitments (
  id BIGSERIAL PRIMARY KEY,
  part_group_id TEXT NOT NULL REFERENCES carzbot_v2.part_groups(id) ON DELETE CASCADE,
  vehicle_id TEXT REFERENCES carzbot_v2.egypt_vehicles(id) ON DELETE SET NULL,
  brand_en TEXT NOT NULL,
  model_en TEXT NOT NULL,
  years_label TEXT NOT NULL DEFAULT '',
  year_from SMALLINT,
  year_to SMALLINT,
  engine_spec TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT 'Japanese_Korean',
  shared_number TEXT NOT NULL DEFAULT '',
  confidence_tier TEXT NOT NULL DEFAULT 'shared_oe_cross_ref',
  is_egypt_market BOOLEAN NOT NULL DEFAULT TRUE,
  fitment_role TEXT NOT NULL DEFAULT 'donor' CHECK (fitment_role IN ('native', 'donor')),
  egypt_rank_score SMALLINT NOT NULL DEFAULT 50 CHECK (egypt_rank_score BETWEEN 0 AND 100),
  source_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE (part_group_id, brand_en, model_en, years_label, fitment_role)
);

CREATE INDEX IF NOT EXISTS idx_v2_fitments_group_rank
  ON carzbot_v2.vehicle_fitments (part_group_id, is_egypt_market DESC, egypt_rank_score DESC);
CREATE INDEX IF NOT EXISTS idx_v2_fitments_brand_model
  ON carzbot_v2.vehicle_fitments (lower(brand_en), lower(model_en));
CREATE INDEX IF NOT EXISTS idx_v2_fitments_vehicle
  ON carzbot_v2.vehicle_fitments (vehicle_id);

CREATE TABLE IF NOT EXISTS carzbot_v2.curated_overrides (
  id BIGSERIAL PRIMARY KEY,
  part_group_id TEXT NOT NULL REFERENCES carzbot_v2.part_groups(id) ON DELETE CASCADE,
  override_type TEXT NOT NULL CHECK (override_type IN ('pin_top', 'suppress', 'edit_arabic', 'verify_fitment')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL DEFAULT '',
  author_email TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v2_overrides_group_active
  ON carzbot_v2.curated_overrides (part_group_id) WHERE active = TRUE;

CREATE TABLE IF NOT EXISTS carzbot_v2.llm_extractions (
  id BIGSERIAL PRIMARY KEY,
  source_name TEXT NOT NULL,                    -- 'whatsapp_owner_group', 'hatla2ee', 'contactcars', 'kyb_pdf', etc.
  source_ref TEXT NOT NULL DEFAULT '',
  raw_text_hash TEXT NOT NULL UNIQUE,           -- SHA-256 for 100% idempotent ingestion
  raw_snippet TEXT NOT NULL,
  extracted_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_id TEXT NOT NULL DEFAULT 'amazon.nova-lite-v1:0',
  confidence_score REAL NOT NULL DEFAULT 0.0 CHECK (confidence_score BETWEEN 0.0 AND 1.0),
  safety_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'auto_promoted')),
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v2_extractions_status
  ON carzbot_v2.llm_extractions (status, created_at DESC);
