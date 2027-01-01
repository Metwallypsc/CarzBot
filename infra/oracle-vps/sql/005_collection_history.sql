-- Apply to the engine database separately from public SQL patches.
-- Preserve NULL for records imported before measurement began.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE carzbot_v2.part_numbers ADD COLUMN IF NOT EXISTS collected_at timestamptz;
ALTER TABLE carzbot_v2.vehicle_fitments ADD COLUMN IF NOT EXISTS collected_at timestamptz;
ALTER TABLE carzbot_v2.part_numbers ALTER COLUMN collected_at SET DEFAULT now();
ALTER TABLE carzbot_v2.vehicle_fitments ALTER COLUMN collected_at SET DEFAULT now();
CREATE INDEX IF NOT EXISTS pn_collected ON carzbot_v2.part_numbers(collected_at) WHERE collected_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS vf_collected ON carzbot_v2.vehicle_fitments(collected_at) WHERE collected_at IS NOT NULL;

CREATE OR REPLACE VIEW carzbot_v2.collection_growth AS
  SELECT (collected_at AT TIME ZONE 'UTC')::date AS day, count(*) AS added
  FROM (
    SELECT collected_at FROM carzbot_v2.part_numbers WHERE collected_at IS NOT NULL
    UNION ALL
    SELECT collected_at FROM carzbot_v2.vehicle_fitments WHERE collected_at IS NOT NULL
  ) AS arrivals GROUP BY 1;

CREATE OR REPLACE VIEW carzbot_v2.collection_quality AS
  SELECT
    (SELECT count(*) FROM carzbot_v2.part_numbers) AS numbers,
    (SELECT count(DISTINCT (brand,mpn_norm)) FROM carzbot_v2.part_numbers) AS identities,
    (SELECT count(*) FROM carzbot_v2.vehicle_fitments) AS applications,
    (SELECT count(*) FROM carzbot_v2.vehicle_fitments WHERE vehicle_id IS NULL) AS unlinked,
    (SELECT count(*) FROM carzbot_v2.vehicle_fitments WHERE year_from>year_to) AS reversed_years,
    (SELECT count(*) FROM carzbot_v2.part_groups WHERE NOT active) AS inactive,
    (SELECT pg_database_size(current_database())) AS bytes,
    COALESCE((SELECT added FROM carzbot_v2.collection_growth WHERE day=(now() AT TIME ZONE 'UTC')::date),0) AS today;
COMMIT;
