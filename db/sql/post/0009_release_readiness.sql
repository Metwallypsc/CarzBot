-- Additive rate limit state. Requires migration on isolated DB first.
CREATE TABLE IF NOT EXISTS auth_rate_limits (
 scope text PRIMARY KEY, window_start timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 1 CHECK(attempts > 0)
);
CREATE INDEX IF NOT EXISTS auth_rate_window_idx ON auth_rate_limits(window_start);
CREATE INDEX IF NOT EXISTS search_events_user_created_idx ON search_events(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS catalog_search_text_trgm_idx ON carzbot_catalog.claims USING gin(search_text gin_trgm_ops);
CREATE TABLE IF NOT EXISTS account_security (
 user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 email_verified boolean NOT NULL DEFAULT false, session_epoch integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
 token_hash text PRIMARY KEY, user_id integer NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS saved_vehicles (
 user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 model_id integer NOT NULL REFERENCES car_models(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,model_id)
);
CREATE TABLE IF NOT EXISTS saved_catalog_parts (
 user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 product_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,product_id)
);
