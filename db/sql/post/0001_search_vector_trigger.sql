-- Postgres ships no Arabic-aware text search config, so we use 'simple'
-- (tokenizes without stemming) rather than mis-stemming Arabic with an
-- English config. Actual typo/variant tolerance comes from pg_trgm and
-- the part_synonyms table, not from this vector.
CREATE OR REPLACE FUNCTION parts_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.name_ar, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.oem_number, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.name_en, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS parts_search_vector_trigger ON parts;
CREATE TRIGGER parts_search_vector_trigger
BEFORE INSERT OR UPDATE ON parts
FOR EACH ROW EXECUTE FUNCTION parts_search_vector_update();
