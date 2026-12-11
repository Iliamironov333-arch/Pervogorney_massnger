-- Persistent account preferences, blocked users and profile media gallery.
CREATE TABLE IF NOT EXISTS messenger.user_blocks (
  blocker_id text NOT NULL,
  blocked_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS user_blocks_blocked_idx ON messenger.user_blocks(blocked_id);
CREATE TABLE IF NOT EXISTS messenger.account_settings (
  user_id text PRIMARY KEY,
  notifications jsonb NOT NULL DEFAULT '{}'::jsonb,
  storage jsonb NOT NULL DEFAULT '{"photo":true,"video":false,"docs":true}'::jsonb,
  language text NOT NULL DEFAULT 'ru',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messenger.profile_gallery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  media_url text NOT NULL,
  media_type text NOT NULL DEFAULT 'image' CHECK (media_type IN ('image','video')),
  caption text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS profile_gallery_user_created_idx ON messenger.profile_gallery(user_id,created_at DESC);
