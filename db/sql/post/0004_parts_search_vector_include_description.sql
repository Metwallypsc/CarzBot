-- The technical detail that actually answers a user's question often lives
-- in parts.description, not in the name — e.g. the headlight part's
-- description holds "H7 هالوجين 55W (الأصلي) — LED مقاس H7 تركيب فيشة بفيشة",
-- which is the real answer to "أركب لمبة ليد إيه؟". Until now the search
-- vector indexed only name_ar/oem_number/name_en, so that text was stored
-- but completely unsearchable. Added at weight D so it still ranks below a
-- direct name match.
CREATE OR REPLACE FUNCTION parts_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.name_ar, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.oem_number, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.name_en, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(NEW.description, '')), 'D');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS parts_search_vector_trigger ON parts;
CREATE TRIGGER parts_search_vector_trigger
BEFORE INSERT OR UPDATE ON parts
FOR EACH ROW EXECUTE FUNCTION parts_search_vector_update();

-- Rebuild vectors for rows inserted before this change (no data is
-- modified — the trigger just recomputes search_vector in place).
UPDATE parts SET name_ar = name_ar;
