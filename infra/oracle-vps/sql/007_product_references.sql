-- Manufacturer identities only. No vehicle foreign keys or inherited fitment claims.
BEGIN;
SET LOCAL lock_timeout='3s';
CREATE TABLE IF NOT EXISTS carzbot_v2.product_references (
  supplier text NOT NULL,
  mpn text NOT NULL,
  code text GENERATED ALWAYS AS (regexp_replace(upper(mpn),'[^A-Z0-9]','','g')) STORED,
  category text NOT NULL,
  specs text NOT NULL CHECK (length(specs)>10),
  primary_source text NOT NULL CHECK(primary_source ~ '^https://[a-z0-9.-]+/[^ ]+'),
  secondary_source text NOT NULL CHECK(secondary_source ~ '^https://[a-z0-9.-]+/[^ ]+'),
  verification_status text NOT NULL DEFAULT 'pending',
  active boolean NOT NULL DEFAULT false,
  PRIMARY KEY(code,supplier),
  CHECK (NOT active OR verification_status='verified_primary'),
  CHECK (regexp_replace(split_part(primary_source,'/',3),'^www[.]','') <>
         regexp_replace(split_part(secondary_source,'/',3),'^www[.]',''))
);

-- Reviewed product specifications. Application and OE matches remain quarantined.
INSERT INTO carzbot_v2.product_references(supplier,mpn,category,specs,primary_source,secondary_source,verification_status,active)
VALUES ('Brembo','P 83 106','brake_pad','Akebono · WVA 24451 · 123 × 50 × 16 mm',
  'https://www.bremboparts.com/europe/en/catalogue/pad/P_83_106',
  'https://www.autodoc.co.uk/brembo/1661847','verified_primary',true),
 ('KYB','3458002','shock_absorber','Excel-G · Rear · Twin-tube gas',
  'https://kyb-europe.com/portugal/wp-content/uploads/sites/49/2022/06/KYB-Shock-Absorber-Catalogue-2022-Version-E-ENG.pdf#page=125',
  'https://www.autodoc.co.uk/kyb/18110327','verified_primary',true)
ON CONFLICT DO NOTHING;
COMMIT;
