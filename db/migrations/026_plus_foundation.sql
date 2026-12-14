-- Первогорный PLUS: persistent entitlements, personal wallpapers and story privacy.
-- Keep the existing PRO plan intact; PLUS is a distinct subscription tier.
ALTER TABLE messenger.user_subscriptions
  DROP CONSTRAINT IF EXISTS user_subscriptions_plan_check;
ALTER TABLE messenger.user_subscriptions
  ADD CONSTRAINT user_subscriptions_plan_check
  CHECK (plan = ANY (ARRAY['free'::text, 'pro'::text, 'plus'::text]));

CREATE TABLE IF NOT EXISTS messenger.plus_account_settings (
  user_id text PRIMARY KEY,
  global_wallpaper_url text,
  emoji_status text,
  default_chat_folder text,
  incognito_story_views boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messenger.chat_personalizations (
  chat_id uuid NOT NULL REFERENCES messenger.chats(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  wallpaper_url text,
  wallpaper_key text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, user_id)
);

ALTER TABLE messenger.stories
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_priority boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS media jsonb,
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'everyone';

UPDATE messenger.stories
SET expires_at = created_at + interval '24 hours'
WHERE expires_at IS NULL;

ALTER TABLE messenger.stories
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '24 hours'),
  ALTER COLUMN expires_at SET NOT NULL;

ALTER TABLE messenger.stories
  DROP CONSTRAINT IF EXISTS stories_visibility_check;
ALTER TABLE messenger.stories
  ADD CONSTRAINT stories_visibility_check
  CHECK (visibility IN ('everyone', 'contacts', 'close_friends'));

CREATE INDEX IF NOT EXISTS stories_expires_priority_idx
  ON messenger.stories (expires_at, is_priority DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS messenger.story_views (
  story_id uuid NOT NULL REFERENCES messenger.stories(id) ON DELETE CASCADE,
  viewer_id text NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  hidden_from_author boolean NOT NULL DEFAULT false,
  PRIMARY KEY (story_id, viewer_id)
);
CREATE INDEX IF NOT EXISTS story_views_author_history_idx
  ON messenger.story_views (story_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS messenger.saved_stories (
  story_id uuid NOT NULL REFERENCES messenger.stories(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);
