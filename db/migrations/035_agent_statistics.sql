CREATE TABLE IF NOT EXISTS messenger.company_agent_score_daily (
  user_id text NOT NULL,
  score_date date NOT NULL,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,score_date)
);
CREATE INDEX IF NOT EXISTS company_agent_score_daily_date_idx ON messenger.company_agent_score_daily(score_date DESC);
