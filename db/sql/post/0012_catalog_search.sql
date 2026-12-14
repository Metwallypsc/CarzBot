-- Only the active reviewed release is visible to catalog searches.
CREATE INDEX IF NOT EXISTS catalog_vehicle_scope_idx
 ON carzbot_catalog.claims(sha, (claim->>'brand'), (claim->>'model'), category, product_id)
 WHERE kind='fitment';
CREATE INDEX IF NOT EXISTS catalog_category_product_idx
 ON carzbot_catalog.claims(sha, category, product_id);
CREATE INDEX IF NOT EXISTS catalog_mpn_lookup_idx
 ON carzbot_catalog.claims(sha, upper(regexp_replace(mpn,'[^a-zA-Z0-9]','','g')),product_id);
CREATE INDEX IF NOT EXISTS catalog_number_lookup_idx
 ON carzbot_catalog.claims(sha, upper(regexp_replace(number_key,'[^a-zA-Z0-9]','','g')),product_id);
CREATE INDEX IF NOT EXISTS catalog_issuer_reference_idx
 ON carzbot_catalog.claims(sha, category, lower(trim(claim->>'issuer')), number_key, product_id)
 WHERE kind='oe_reference';
