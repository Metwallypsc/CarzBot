-- Engine schema only. Decisions are independent of publication and survive a source reload.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS carzbot_v2.evidence_reviews (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  group_id text NOT NULL,
  revision text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('pending','verified','rejected','conflict')),
  reviewer bigint NOT NULL,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 10 AND 600),
  refs text[] NOT NULL CHECK (cardinality(refs) <= 2 AND (decision <> 'verified' OR cardinality(refs)=2)),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE carzbot_v2.evidence_reviews ADD COLUMN IF NOT EXISTS previous_id bigint NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS one_review_per_version ON carzbot_v2.evidence_reviews(group_id,previous_id);
CREATE INDEX IF NOT EXISTS evidence_recent ON carzbot_v2.evidence_reviews(group_id,id DESC);
CREATE OR REPLACE FUNCTION carzbot_v2.protect_evidence_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Review history is append only';
END $$;
CREATE OR REPLACE TRIGGER immutable_reviews BEFORE UPDATE OR DELETE ON carzbot_v2.evidence_reviews
FOR EACH ROW EXECUTE FUNCTION carzbot_v2.protect_evidence_history();

CREATE OR REPLACE VIEW carzbot_v2.evidence_queue AS
WITH numbers AS (
  SELECT part_group_id, string_agg(DISTINCT concat_ws(' ',brand,mpn),', ' ORDER BY concat_ws(' ',brand,mpn)) AS codes,
    array_agg(DISTINCT source_url ORDER BY source_url) FILTER (WHERE source_url LIKE 'https://%') AS urls,
    md5(string_agg(row(brand,mpn,kind,source_url)::text,',' ORDER BY id)) AS version
  FROM carzbot_v2.part_numbers GROUP BY 1
), cars AS (
  SELECT part_group_id, string_agg(DISTINCT concat_ws(' ',brand_en,model_en),', ' ORDER BY concat_ws(' ',brand_en,model_en)) AS vehicles,
    array_agg(DISTINCT source_url ORDER BY source_url) FILTER (WHERE source_url LIKE 'https://%') AS urls,
    md5(string_agg(row(vehicle_id,brand_en,model_en,year_from,year_to,engine_spec,shared_number,is_egypt_market,source_url)::text,',' ORDER BY id)) AS version
  FROM carzbot_v2.vehicle_fitments GROUP BY 1
), details AS (
  SELECT g.id,g.family_slug,g.category,g.name_en,g.source_kind,g.source_proof,g.active,g.verification_status,
    n.codes,c.vehicles,ARRAY(SELECT DISTINCT u FROM unnest(n.urls || c.urls) u ORDER BY u) AS links,
    md5(row(g.id,g.name_en,g.category,g.specs,g.position,g.source_proof,g.active,g.verification_status,n.version,c.version)::text) AS revision,
    (SELECT count(DISTINCT lower(m[1])) FROM regexp_matches(g.source_proof,
      'https?://(?:www[.])?([a-z0-9.-]+[.][a-z]{2,})/[^[:space:]]+', 'gi') AS m) AS domains
  FROM carzbot_v2.part_groups g LEFT JOIN numbers n ON n.part_group_id=g.id
  LEFT JOIN cars c ON c.part_group_id=g.id
)
SELECT d.*,coalesce(r.id,0) AS last_id, r.created_at AS reviewed_at,
  CASE WHEN r.id IS NOT NULL THEN CASE WHEN r.revision=d.revision THEN r.decision ELSE 'pending' END
       WHEN d.source_kind='ws2_reverified' AND d.active AND d.domains>=2 AND d.verification_status='verified_primary' THEN 'verified'
       ELSE 'pending' END AS state
FROM details d LEFT JOIN LATERAL (
  SELECT * FROM carzbot_v2.evidence_reviews WHERE group_id=d.id ORDER BY id DESC LIMIT 1
) r ON true;

-- One entry per identity, even after a rebuild or removal. Historical arrival times are unknown.
CREATE TABLE IF NOT EXISTS carzbot_v2.part_arrivals (
  brand text NOT NULL, code text NOT NULL, first_seen timestamptz, PRIMARY KEY(brand,code)
);
CREATE OR REPLACE FUNCTION carzbot_v2.record_arrival() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO carzbot_v2.part_arrivals(brand,code,first_seen)
    SELECT DISTINCT brand,mpn_norm,now() FROM new_numbers WHERE btrim(brand)<>'' AND btrim(mpn_norm)<>''
    ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
CREATE OR REPLACE TRIGGER part_arrivals AFTER INSERT ON carzbot_v2.part_numbers
REFERENCING NEW TABLE AS new_numbers FOR EACH STATEMENT EXECUTE FUNCTION carzbot_v2.record_arrival();
INSERT INTO carzbot_v2.part_arrivals(brand,code,first_seen)
SELECT brand,mpn_norm,CASE WHEN count(*)=count(collected_at) THEN min(collected_at) END
FROM carzbot_v2.part_numbers WHERE btrim(brand)<>'' AND btrim(mpn_norm)<>'' GROUP BY 1,2
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS carzbot_v2.source_observations (
  observed_at timestamptz NOT NULL, prefix text NOT NULL, latest timestamptz NOT NULL,
  objects int NOT NULL CHECK(objects>0), consumed int NOT NULL CHECK(consumed BETWEEN 0 AND objects),
  PRIMARY KEY(observed_at,prefix)
);
COMMIT;
