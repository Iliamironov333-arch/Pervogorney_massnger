ALTER TABLE messenger.company_ledger
  ADD COLUMN IF NOT EXISTS emeralds_delta integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS messenger.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id text NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  caption text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stories_created_at_idx ON messenger.stories(created_at DESC);

CREATE TABLE IF NOT EXISTS messenger.game_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  store_id text NOT NULL,
  store_name text NOT NULL,
  product_id text NOT NULL,
  product_name text NOT NULL,
  price_emeralds integer NOT NULL CHECK (price_emeralds >= 0),
  purchased_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);
CREATE INDEX IF NOT EXISTS game_purchases_expires_at_idx ON messenger.game_purchases(expires_at);
CREATE INDEX IF NOT EXISTS game_purchases_purchased_at_idx ON messenger.game_purchases(purchased_at DESC);
