CREATE TABLE IF NOT EXISTS messenger.telegram_accounts (
  telegram_user_id bigint PRIMARY KEY CHECK (telegram_user_id > 0),
  user_id uuid NOT NULL UNIQUE REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  username text,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  linked_at timestamptz NOT NULL DEFAULT now(),
  last_authenticated_at timestamptz
);