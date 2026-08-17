-- SQL twin of lib/search/normalize.ts. Indexing and querying must apply the
-- SAME normalization or they simply never meet: Postgres has no Arabic
-- stemmer, so "الأمامي" (with hamza) and "الامامي" (without) are entirely
-- different lexemes, and a user who types the common un-hamza'd spelling
-- gets zero matches against correctly-spelled stored data.
--
-- Kept deliberately in sync with normalize.ts — same rules, same order:
-- strip diacritics/tatweel, unify alef forms, ya, ta-marbuta, hamza seats.
-- IMMUTABLE so it can be used inside index expressions and triggers.
CREATE OR REPLACE FUNCTION normalize_arabic(t text) RETURNS text AS $$
  SELECT regexp_replace(
           regexp_replace(
             regexp_replace(
               regexp_replace(
                 regexp_replace(lower(coalesce(t, '')), '[ً-ْٰـ]', '', 'g'),
               '[أإآٱ]', 'ا', 'g'),
             'ى', 'ي', 'g'),
           'ة', 'ه', 'g'),
         '[ؤئ]', 'ي', 'g');
$$ LANGUAGE sql IMMUTABLE;
