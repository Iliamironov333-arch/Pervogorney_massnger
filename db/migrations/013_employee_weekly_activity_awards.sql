ALTER TABLE messenger.company_workdays
  ADD COLUMN IF NOT EXISTS activity_level text NOT NULL DEFAULT 'average';

ALTER TABLE messenger.company_workdays
  DROP CONSTRAINT IF EXISTS company_workdays_activity_level_check;

ALTER TABLE messenger.company_workdays
  ADD CONSTRAINT company_workdays_activity_level_check
  CHECK (activity_level IN ('bad','average','active','turbo'));

CREATE TABLE IF NOT EXISTS messenger.company_weekly_awards (
  week_start date NOT NULL,
  place smallint NOT NULL CHECK (place BETWEEN 1 AND 3),
  user_id text NOT NULL,
  score integer NOT NULL,
  award_fruits integer NOT NULL DEFAULT 0,
  award_percent integer NOT NULL DEFAULT 0,
  award_emeralds integer NOT NULL DEFAULT 0,
  paid_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (week_start, place),
  UNIQUE (week_start, user_id)
);

CREATE INDEX IF NOT EXISTS company_weekly_awards_user_idx
  ON messenger.company_weekly_awards(user_id, week_start DESC);

CREATE INDEX IF NOT EXISTS company_ledger_user_created_idx
  ON messenger.company_ledger(user_id, created_at DESC);
