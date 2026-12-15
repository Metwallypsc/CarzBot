-- The ratings describe a market's vehicles, never a compatible part.
ALTER TABLE carzbot_catalog.vehicle_observations
 ADD COLUMN IF NOT EXISTS powertrains text[] CHECK (cardinality(powertrains) BETWEEN 1 AND 100);

CREATE TABLE IF NOT EXISTS carzbot_catalog.model_photos (
 make_key text NOT NULL,
 model_key text NOT NULL,
 src text NOT NULL CHECK (src LIKE 'https://thumb.wikimedia.org/wikipedia/commons/thumb/%'),
 source text NOT NULL CHECK (source LIKE 'https://commons.wikimedia.org/wiki/File:%'),
 author text NOT NULL CHECK (length(author) BETWEEN 1 AND 100),
 license text NOT NULL CHECK (length(license) BETWEEN 1 AND 64),
 license_url text NOT NULL CHECK (license_url LIKE 'https://creativecommons.org/%'),
 sha1 text NOT NULL CHECK (sha1 ~ '^[a-f0-9]{40}$'),
 PRIMARY KEY(make_key,model_key),
 FOREIGN KEY(make_key,model_key) REFERENCES carzbot_catalog.vehicle_models(make_key,model_key)
);
