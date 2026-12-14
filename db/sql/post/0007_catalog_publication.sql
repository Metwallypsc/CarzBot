-- Separate catalog schema. Apply on test database before production. No user table replacement.
CREATE SCHEMA IF NOT EXISTS carzbot_catalog;
CREATE TABLE IF NOT EXISTS carzbot_catalog.releases (
 sha text PRIMARY KEY CHECK (sha ~ '^[0-9a-f]{64}$'), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS carzbot_catalog.claims (
 sha text NOT NULL REFERENCES carzbot_catalog.releases(sha), id text NOT NULL,
 product_id text NOT NULL, kind text NOT NULL CHECK (kind IN ('fitment','oe_reference')),
 manufacturer text NOT NULL, mpn text NOT NULL, category text NOT NULL,
 source text NOT NULL, claim jsonb NOT NULL, egypt_variant text NOT NULL,
 search_text text NOT NULL, number_key text NOT NULL,
 PRIMARY KEY(sha,id)
);
CREATE INDEX IF NOT EXISTS catalog_product_idx ON carzbot_catalog.claims(sha,product_id);
CREATE INDEX IF NOT EXISTS catalog_number_idx ON carzbot_catalog.claims(sha,number_key);
CREATE TABLE IF NOT EXISTS carzbot_catalog.active_release(slot integer PRIMARY KEY CHECK(slot=1),sha text REFERENCES carzbot_catalog.releases(sha));
INSERT INTO carzbot_catalog.active_release(slot,sha) VALUES (1,NULL) ON CONFLICT DO NOTHING;
