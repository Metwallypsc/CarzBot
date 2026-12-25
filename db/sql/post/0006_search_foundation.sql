-- Safe additive patch; run via npm run db:sql:post after backing up a test database.
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'viewer';
CREATE TABLE IF NOT EXISTS google_identities (
  subject text PRIMARY KEY,
  user_id integer NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS guest_search_sessions (
  id uuid PRIMARY KEY,
  searches integer NOT NULL DEFAULT 0 CHECK (searches BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS search_events (
  id uuid PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE SET NULL,
  guest_id uuid REFERENCES guest_search_sessions(id) ON DELETE SET NULL,
  query text NOT NULL CHECK (length(query) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered','no_results','error')),
  result_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS search_events_created_idx ON search_events(created_at);
CREATE INDEX IF NOT EXISTS search_events_status_idx ON search_events(status);

ALTER TABLE search_events ADD COLUMN IF NOT EXISTS model_id integer REFERENCES car_models(id) ON DELETE SET NULL;
