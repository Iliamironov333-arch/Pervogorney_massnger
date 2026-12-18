CREATE TABLE IF NOT EXISTS messenger.company_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 180),
  description text NOT NULL DEFAULT '',
  options jsonb NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
  ends_at timestamptz,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messenger.company_poll_votes (
  poll_id uuid NOT NULL REFERENCES messenger.company_polls(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  option_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id, user_id)
);

CREATE INDEX IF NOT EXISTS company_polls_active_created_idx
  ON messenger.company_polls(status, created_at DESC);
CREATE INDEX IF NOT EXISTS company_poll_votes_poll_idx
  ON messenger.company_poll_votes(poll_id);
