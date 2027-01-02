-- Isolated staff research. No rows here can activate groups, verify fitments or feed the index.
BEGIN;
SET LOCAL lock_timeout='3s';
CREATE TABLE IF NOT EXISTS carzbot_v2.source_checks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  checked_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL CHECK (source IN ('registry','kyb_pdf','vpic','recalls','meta','dealgo')),
  state text NOT NULL CHECK (state IN ('ready','blocked','failed')),
  reason text NOT NULL CHECK (reason IN ('ok','no_access','no_export','no_scope','invalid','unavailable','rate_limit','incomplete')),
  source_at timestamptz,
  scanned integer NOT NULL DEFAULT 0 CHECK (scanned >= 0),
  omitted integer NOT NULL DEFAULT 0 CHECK (omitted BETWEEN 0 AND scanned),
  digest text CHECK (digest ~ '^[0-9a-f]{64}$'),
  snapshot bigint REFERENCES carzbot_v2.source_checks(id),
  CHECK ((state='ready') = (digest IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS source_checks_latest ON carzbot_v2.source_checks (source, id DESC);
CREATE TABLE IF NOT EXISTS carzbot_v2.source_observations_review (
  check_id bigint NOT NULL REFERENCES carzbot_v2.source_checks(id),
  kind text NOT NULL CHECK(kind IN ('number','page','model','campaign','topic')),
  brand varchar(28) NOT NULL,
  code varchar(64) NOT NULL,
  context varchar(168) NOT NULL,
  mentions int NOT NULL CHECK (mentions > 0),
  PRIMARY KEY (check_id,kind,brand,code,context)
);
REVOKE ALL ON carzbot_v2.source_checks,carzbot_v2.source_observations_review FROM PUBLIC;
CREATE OR REPLACE VIEW carzbot_v2.source_latest AS
  SELECT DISTINCT ON (source) * FROM carzbot_v2.source_checks ORDER BY source,id DESC;
-- Only successful current snapshots. A failed refresh cannot be mistaken for a fresh result.
CREATE OR REPLACE VIEW carzbot_v2.source_review AS
WITH number_index AS (
  SELECT DISTINCT CASE
    WHEN upper(brand) IN ('VGV / SINOTRUK GENUINE','VGV OEM','VGV') THEN 'VGV'
    WHEN upper(brand) IN ('MANN FILTER','MANN-FILTER') THEN 'MANN-FILTER'
    ELSE upper(brand) END AS brand,mpn_norm AS code
  FROM carzbot_v2.part_numbers
)
SELECT s.source,s.checked_at,s.source_at,o.kind,o.brand,o.code,o.context,o.mentions,
  CASE WHEN o.kind IN ('number','page') THEN
    CASE WHEN n.code IS NOT NULL THEN 'known' ELSE 'candidate' END
    WHEN o.kind='topic' THEN 'signal' ELSE 'us_only' END AS disposition
FROM carzbot_v2.source_latest s JOIN carzbot_v2.source_observations_review o
  ON o.check_id=coalesce(s.snapshot,s.id)
LEFT JOIN number_index n ON o.kind IN ('number','page') AND n.brand=o.brand AND n.code=o.code
WHERE s.state='ready';
COMMIT;
