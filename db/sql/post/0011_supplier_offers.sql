-- Opt-in listings. No legacy supplier contact details are made public.
CREATE TABLE IF NOT EXISTS carzbot_supplier_offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 supplier_id integer NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
 result_id text NOT NULL CHECK(length(result_id) BETWEEN 1 AND 256),
 price_egp numeric(12,2) NOT NULL CHECK(price_egp>0),
 district varchar(100) NOT NULL CHECK(length(trim(district))>0),
 public_phone varchar(22) CHECK(public_phone ~ '^[+]?[0-9]{8,15}$'),
 stock text NOT NULL CHECK(stock IN ('available','order','sold_out')),
 sponsored boolean NOT NULL DEFAULT false,
 active boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 UNIQUE(supplier_id,result_id,district)
);
CREATE INDEX IF NOT EXISTS carzbot_offer_lookup ON carzbot_supplier_offers(result_id,expires_at) WHERE active;
