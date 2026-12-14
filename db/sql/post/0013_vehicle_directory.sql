-- Model identity is independent of fitment, the legacy garage and editorial release state.
CREATE TABLE IF NOT EXISTS carzbot_catalog.vehicle_models (
  make_key text NOT NULL CHECK (length(trim(make_key)) BETWEEN 1 AND 150),
  model_key text NOT NULL CHECK (length(trim(model_key)) BETWEEN 1 AND 150),
  brand text NOT NULL CHECK (length(trim(brand)) BETWEEN 1 AND 150),
  model text NOT NULL CHECK (length(trim(model)) BETWEEN 1 AND 150),
  PRIMARY KEY(make_key,model_key)
);
CREATE TABLE IF NOT EXISTS carzbot_catalog.vehicle_sources (
  provider text PRIMARY KEY CHECK(provider ~ '^[a-z][a-z0-9_-]{1,39}$'),
  revision text NOT NULL CHECK (revision ~ '^[a-f0-9]{64}$'),
  synced_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS carzbot_catalog.vehicle_observations (
  make_key text NOT NULL, model_key text NOT NULL,
  provider text NOT NULL REFERENCES carzbot_catalog.vehicle_sources(provider),
  source text NOT NULL CHECK (source LIKE 'https://%' AND length(source)<=512),
  source_model text NOT NULL CHECK (length(trim(source_model)) BETWEEN 1 AND 150),
  model_year smallint CHECK(model_year BETWEEN 1886 AND 2100),
  FOREIGN KEY (make_key,model_key) REFERENCES carzbot_catalog.vehicle_models(make_key,model_key),
  PRIMARY KEY(provider,make_key,model_key,source,source_model)
);
CREATE INDEX IF NOT EXISTS vehicle_model_evidence_idx ON carzbot_catalog.vehicle_observations(make_key,model_key,model_year);
CREATE INDEX IF NOT EXISTS vehicle_models_by_name_idx ON carzbot_catalog.vehicle_models(model_key,make_key);
CREATE INDEX IF NOT EXISTS search_events_guest_restore_idx ON search_events(guest_id, created_at DESC) WHERE guest_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS reset_expiry_idx ON password_reset_tokens(expires_at);
CREATE INDEX IF NOT EXISTS signup_expiry_idx ON signup_tokens(expires_at);

-- A user's chosen model year is a preference, never evidence for a fitment.
CREATE TABLE IF NOT EXISTS saved_model_years (
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  make_key text NOT NULL,
  model_key text NOT NULL,
  model_year smallint NOT NULL CHECK (model_year BETWEEN 1900 AND 2099),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,make_key,model_key,model_year),
  FOREIGN KEY(make_key,model_key) REFERENCES carzbot_catalog.vehicle_models(make_key,model_key)
);
