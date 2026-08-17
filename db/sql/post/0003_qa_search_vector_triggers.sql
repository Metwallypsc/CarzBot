-- chat_qa is searched against the QUESTION text (that is what a user's
-- phrasing resembles); the answer is returned, never matched on, so it is
-- deliberately excluded from the vector.
CREATE OR REPLACE FUNCTION chat_qa_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple', coalesce(NEW.question_text, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS chat_qa_search_vector_trigger ON chat_qa;
CREATE TRIGGER chat_qa_search_vector_trigger
BEFORE INSERT OR UPDATE ON chat_qa
FOR EACH ROW EXECUTE FUNCTION chat_qa_search_vector_update();

-- Curated recommendations match on the need AND the recommendation itself,
-- since a user may search either the problem ("فرامل") or the place name.
CREATE OR REPLACE FUNCTION curated_recommendations_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('simple', coalesce(NEW.need, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.recommendation, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.details, '')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS curated_recommendations_search_vector_trigger ON curated_recommendations;
CREATE TRIGGER curated_recommendations_search_vector_trigger
BEFORE INSERT OR UPDATE ON curated_recommendations
FOR EACH ROW EXECUTE FUNCTION curated_recommendations_search_vector_update();
