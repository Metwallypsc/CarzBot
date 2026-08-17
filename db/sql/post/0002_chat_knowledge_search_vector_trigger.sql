CREATE OR REPLACE FUNCTION chat_knowledge_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple', coalesce(NEW.message_text, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS chat_knowledge_search_vector_trigger ON chat_knowledge;
CREATE TRIGGER chat_knowledge_search_vector_trigger
BEFORE INSERT OR UPDATE ON chat_knowledge
FOR EACH ROW EXECUTE FUNCTION chat_knowledge_search_vector_update();
