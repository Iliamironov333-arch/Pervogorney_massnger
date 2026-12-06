ALTER TABLE messenger.chats ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE messenger.chats ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE messenger.chat_members ADD COLUMN IF NOT EXISTS can_change_info boolean NOT NULL DEFAULT false;
ALTER TABLE messenger.chat_members ADD COLUMN IF NOT EXISTS can_invite boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS chats_username_unique ON messenger.chats(lower(username)) WHERE username IS NOT NULL AND username <> '';
CREATE TABLE IF NOT EXISTS messenger.error_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'new'
);
CREATE INDEX IF NOT EXISTS error_reports_created_at_idx ON messenger.error_reports(created_at DESC);
