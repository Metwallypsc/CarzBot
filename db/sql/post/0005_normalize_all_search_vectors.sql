-- Apply normalize_arabic() on the INDEXING side for every searchable table.
-- The query side is wrapped identically in the lib/search/* modules; both
-- halves must use the same function or they never meet (see the function's
-- own comment in db/sql/pre/0002_normalize_arabic.sql).

CREATE OR REPLACE FUNCTION parts_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', normalize_arabic(coalesce(NEW.name_ar, ''))), 'A') ||
    setweight(to_tsvector('simple', normalize_arabic(coalesce(NEW.oem_number, ''))), 'B') ||
    setweight(to_tsvector('simple', normalize_arabic(coalesce(NEW.name_en, ''))), 'C') ||
    setweight(to_tsvector('simple', normalize_arabic(coalesce(NEW.description, ''))), 'D');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION chat_knowledge_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple', normalize_arabic(coalesce(NEW.message_text, '')));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION chat_qa_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple', normalize_arabic(coalesce(NEW.question_text, '')));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION curated_recommendations_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', normalize_arabic(coalesce(NEW.need, ''))), 'A') ||
    setweight(to_tsvector('simple', normalize_arabic(coalesce(NEW.recommendation, ''))), 'B') ||
    setweight(to_tsvector('simple', normalize_arabic(coalesce(NEW.details, ''))), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recompute vectors for all existing rows (touches search_vector only; no
-- user-visible column is modified).
UPDATE parts SET name_ar = name_ar;
UPDATE chat_knowledge SET message_text = message_text;
UPDATE chat_qa SET question_text = question_text;
UPDATE curated_recommendations SET need = need;
