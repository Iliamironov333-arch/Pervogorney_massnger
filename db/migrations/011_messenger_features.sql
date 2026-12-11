-- Durable chat, poll, forwarding, saved-item, invite and profile foundations.
ALTER TABLE messenger.messages ADD COLUMN IF NOT EXISTS forwarded_from text;
ALTER TABLE messenger.messages ADD COLUMN IF NOT EXISTS silent boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS messenger.message_pins (
  message_id uuid PRIMARY KEY REFERENCES messenger.messages(id) ON DELETE CASCADE,
  chat_id uuid NOT NULL REFERENCES messenger.chats(id) ON DELETE CASCADE,
  pinned_by text NOT NULL,
  pinned_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS message_pins_chat_idx ON messenger.message_pins(chat_id,pinned_at DESC);

CREATE TABLE IF NOT EXISTS messenger.saved_messages (
  user_id text NOT NULL,
  message_id uuid NOT NULL REFERENCES messenger.messages(id) ON DELETE CASCADE,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,message_id)
);

CREATE TABLE IF NOT EXISTS messenger.chat_settings (
  chat_id uuid NOT NULL REFERENCES messenger.chats(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  auto_delete_seconds integer NOT NULL DEFAULT 0 CHECK(auto_delete_seconds IN (0,86400,604800,2592000)),
  notifications jsonb NOT NULL DEFAULT '{"messages":true,"mentions":true,"calls":true}'::jsonb,
  privacy jsonb NOT NULL DEFAULT '{}'::jsonb,
  storage jsonb NOT NULL DEFAULT '{"autoDownloadImages":true,"autoDownloadVideos":false,"autoDownloadAudio":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(chat_id,user_id)
);

CREATE TABLE IF NOT EXISTS messenger.scheduled_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES messenger.chats(id) ON DELETE CASCADE,
  author_id text NOT NULL,
  body text NOT NULL DEFAULT '',
  attachment jsonb,
  reply_to_id uuid REFERENCES messenger.messages(id) ON DELETE SET NULL,
  send_at timestamptz NOT NULL,
  silent boolean NOT NULL DEFAULT false,
  sent_message_id uuid REFERENCES messenger.messages(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS scheduled_messages_due_idx ON messenger.scheduled_messages(send_at) WHERE sent_message_id IS NULL;

CREATE TABLE IF NOT EXISTS messenger.polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL UNIQUE REFERENCES messenger.messages(id) ON DELETE CASCADE,
  question text NOT NULL,
  multiple_answers boolean NOT NULL DEFAULT false,
  is_quiz boolean NOT NULL DEFAULT false,
  correct_option_index integer,
  anonymous boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messenger.poll_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id uuid NOT NULL REFERENCES messenger.polls(id) ON DELETE CASCADE,
  option_index integer NOT NULL,
  label text NOT NULL,
  UNIQUE(poll_id,option_index)
);
CREATE TABLE IF NOT EXISTS messenger.poll_votes (
  poll_id uuid NOT NULL REFERENCES messenger.polls(id) ON DELETE CASCADE,
  option_id uuid NOT NULL REFERENCES messenger.poll_options(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(option_id,user_id)
);
CREATE INDEX IF NOT EXISTS poll_votes_poll_idx ON messenger.poll_votes(poll_id);

CREATE TABLE IF NOT EXISTS messenger.chat_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES messenger.chats(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  created_by text NOT NULL,
  expires_at timestamptz,
  max_uses integer,
  use_count integer NOT NULL DEFAULT 0,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messenger.chat_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES messenger.chats(id) ON DELETE CASCADE,
  title text NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(chat_id,title)
);

ALTER TABLE messenger.profiles ADD COLUMN IF NOT EXISTS profile_video_url text;
ALTER TABLE messenger.profiles ADD COLUMN IF NOT EXISTS public_profile boolean NOT NULL DEFAULT true;
ALTER TABLE messenger.profiles ADD COLUMN IF NOT EXISTS contact_website text;
ALTER TABLE messenger.profiles ADD COLUMN IF NOT EXISTS contact_location text;
