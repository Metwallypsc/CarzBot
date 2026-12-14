-- Expiring email proof; no account is created before address ownership is confirmed.
CREATE TABLE IF NOT EXISTS signup_tokens (
 token_hash text PRIMARY KEY,
 email varchar(255) NOT NULL UNIQUE,
 name varchar(255) NOT NULL,
 password_hash text NOT NULL,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS signup_limits (
 scope text PRIMARY KEY, window_start timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 1
);
