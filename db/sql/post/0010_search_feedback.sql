-- Additive only. Apply to verified staging branch using the existing post-migration runner.
CREATE TABLE IF NOT EXISTS search_result_feedback (
  event_id uuid NOT NULL REFERENCES search_events(id) ON DELETE CASCADE,
  result_id text NOT NULL CHECK (length(result_id) BETWEEN 1 AND 256),
  vote text NOT NULL CHECK (vote IN ('helpful','not_helpful','suspected_mismatch')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id,result_id)
);
CREATE INDEX IF NOT EXISTS search_result_feedback_vote_idx ON search_result_feedback(vote,updated_at);
