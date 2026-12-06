CREATE TABLE IF NOT EXISTS messenger.company_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  description text NOT NULL DEFAULT '',
  image_url text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  all_day boolean NOT NULL DEFAULT false,
  bonus_fruits integer NOT NULL DEFAULT 0 CHECK (bonus_fruits >= 0),
  bonus_cups integer NOT NULL DEFAULT 0 CHECK (bonus_cups >= 0),
  bonus_percent integer NOT NULL DEFAULT 0 CHECK (bonus_percent >= 0),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE INDEX IF NOT EXISTS company_events_starts_at_idx ON messenger.company_events(starts_at);
