ALTER TABLE messenger.polls
  ADD COLUMN IF NOT EXISTS closes_at timestamptz,
  ADD COLUMN IF NOT EXISTS reward_cups integer NOT NULL DEFAULT 0 CHECK (reward_cups >= 0),
  ADD COLUMN IF NOT EXISTS reward_percent integer NOT NULL DEFAULT 0 CHECK (reward_percent >= 0),
  ADD COLUMN IF NOT EXISTS reward_emeralds integer NOT NULL DEFAULT 0 CHECK (reward_emeralds >= 0);

CREATE TABLE IF NOT EXISTS messenger.poll_reward_claims (
  poll_id uuid NOT NULL REFERENCES messenger.polls(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id, user_id)
);

CREATE INDEX IF NOT EXISTS polls_closes_at_idx
  ON messenger.polls (closes_at)
  WHERE closes_at IS NOT NULL;