-- CarzBot 2.0 Phase 4 — Complete 100% Dynamic Database & Agent Control Plane Schema
-- Deployed into isolated `carzbot_v2` schema (zero impact on `public` auth or legacy `carzbot_catalog`).
-- Safe & idempotent: can be re-run cleanly on staging or production Neon `main`.

CREATE SCHEMA IF NOT EXISTS carzbot_v2;

-- 1. Dynamic Car Families (replaces static FAMILY_SPECS so new Egypt families go live without code deploys)
CREATE TABLE IF NOT EXISTS carzbot_v2.families (
  slug TEXT PRIMARY KEY,                          -- e.g. 'hyundai-kia', 'vgv', 'stellantis', 'bmw-mini'
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  parent_company TEXT NOT NULL DEFAULT '',
  origin_en TEXT NOT NULL DEFAULT '',
  origin_ar TEXT NOT NULL DEFAULT '',
  platform_en TEXT NOT NULL DEFAULT '',
  platform_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  brands TEXT[] NOT NULL DEFAULT '{}',
  photo_slug TEXT NOT NULL DEFAULT '',
  accent TEXT NOT NULL DEFAULT 'from-teal-700 to-emerald-800',
  models_preview TEXT NOT NULL DEFAULT '',
  display_order SMALLINT NOT NULL DEFAULT 100,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v2_families_active_order
  ON carzbot_v2.families (active, display_order ASC, slug ASC);

-- 2. Dynamic Vehicle & Search Aliases (Arabic / English / Franco / Typesense Synonyms — zero hardcoded alias dicts!)
CREATE TABLE IF NOT EXISTS carzbot_v2.vehicle_aliases (
  id BIGSERIAL PRIMARY KEY,
  alias_kind TEXT NOT NULL CHECK (alias_kind IN ('brand', 'model', 'synonym_group')),
  canonical_key TEXT NOT NULL,                    -- e.g. 'hyundai', 'elantra', 'syn_oil_filter'
  alias_value TEXT NOT NULL,                      -- e.g. 'هيونداي', 'النترا', 'فلتر زيت'
  family_slug TEXT NOT NULL DEFAULT '',
  vehicle_id TEXT REFERENCES carzbot_v2.egypt_vehicles(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'seed',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (alias_kind, canonical_key, alias_value)
);

CREATE INDEX IF NOT EXISTS idx_v2_aliases_kind_active
  ON carzbot_v2.vehicle_aliases (alias_kind, active);
CREATE INDEX IF NOT EXISTS idx_v2_aliases_value_lower
  ON carzbot_v2.vehicle_aliases (lower(alias_value));

-- 3. Dynamic Egyptian Symptom Diagnostic Rules (editable in Admin without code deploys)
CREATE TABLE IF NOT EXISTS carzbot_v2.diagnostic_rules (
  id TEXT PRIMARY KEY,                            -- e.g. 'rattling_scraping', 'clicking_turning'
  patterns TEXT[] NOT NULL DEFAULT '{}',          -- regex patterns (case-insensitive Unicode)
  symptom_ar TEXT NOT NULL,
  symptom_en TEXT NOT NULL,
  summary_ar TEXT NOT NULL DEFAULT '',
  summary_en TEXT NOT NULL DEFAULT '',
  causes JSONB NOT NULL DEFAULT '[]'::jsonb,      -- [{titleAr, titleEn, whyAr, whyEn, category, searchAr, searchEn}]
  tip_ar TEXT NOT NULL DEFAULT '',
  tip_en TEXT NOT NULL DEFAULT '',
  priority SMALLINT NOT NULL DEFAULT 100,
  source TEXT NOT NULL DEFAULT 'curated',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v2_diagnostics_active_prio
  ON carzbot_v2.diagnostic_rules (active, priority ASC);

-- 4. Dynamic Data Sources Registry (tracks EVERY S3 Bronze feed, S3 Inbox, Public API, Community form, & Telemetry source)
CREATE TABLE IF NOT EXISTS carzbot_v2.data_sources (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  agent_name TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('s3_bronze', 's3_inbox', 'public_api', 'community_form', 'supplier_feed', 'telemetry')),
  target_uri TEXT NOT NULL DEFAULT '',
  schedule_cron TEXT NOT NULL DEFAULT '',
  trust_tier TEXT NOT NULL DEFAULT 'manufacturer_catalog',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_run_at TIMESTAMPTZ,
  last_status TEXT NOT NULL DEFAULT 'idle',
  last_records_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Oracle Agent Execution & Provenance Audit Log (full run history, durations, counts & errors queryable in /admin/agents)
CREATE TABLE IF NOT EXISTS carzbot_v2.ingestion_runs (
  id BIGSERIAL PRIMARY KEY,
  agent_name TEXT NOT NULL,                       -- e.g. 'nightly-egypt-sync', 's3-inbox-ai-extractor', 'public-egypt-harvester', 'daily-flywheel-and-backup'
  source_slug TEXT REFERENCES carzbot_v2.data_sources(slug) ON DELETE SET NULL,
  flow_run_id TEXT NOT NULL DEFAULT '',
  trigger_kind TEXT NOT NULL DEFAULT 'scheduled' CHECK (trigger_kind IN ('scheduled', 'manual', 'admin_ui', 'webhook')),
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'failed', 'skipped')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  records_read INTEGER NOT NULL DEFAULT 0,
  records_written INTEGER NOT NULL DEFAULT 0,
  records_quarantined INTEGER NOT NULL DEFAULT 0,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_v2_ingestion_runs_started
  ON carzbot_v2.ingestion_runs (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_v2_ingestion_runs_agent_started
  ON carzbot_v2.ingestion_runs (agent_name, started_at DESC);
