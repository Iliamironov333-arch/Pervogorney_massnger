-- Moderation settings and event history for the existing Telegram Mini App bot.
CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  group_chat_id text,
  topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  settings_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO messenger.telegram_moderator_settings (id, enabled, topics, settings_json)
VALUES (1, false,
  '[{"name":"Тема 1","threadId":""},{"name":"Тема 2","threadId":""},{"name":"Тема 3","threadId":""},{"name":"Тема 4","threadId":""}]'::jsonb,
  '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_updates (
  update_id bigint PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_events (
  id bigserial PRIMARY KEY,
  chat_id text,
  topic_id text,
  actor_telegram_id text,
  target_telegram_id text,
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telegram_moderator_events_created_idx
  ON messenger.telegram_moderator_events(created_at DESC);
CREATE INDEX IF NOT EXISTS telegram_moderator_events_target_idx
  ON messenger.telegram_moderator_events(target_telegram_id, created_at DESC);

CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_warnings (
  id bigserial PRIMARY KEY,
  chat_id text NOT NULL,
  topic_id text,
  telegram_user_id text NOT NULL,
  reason text NOT NULL,
  source_message_id bigint,
  issued_at timestamptz NOT NULL DEFAULT now(),
  active_until timestamptz NOT NULL,
  cancelled_at timestamptz,
  cancelled_by text
);
CREATE INDEX IF NOT EXISTS telegram_moderator_warnings_active_idx
  ON messenger.telegram_moderator_warnings(chat_id, telegram_user_id, active_until)
  WHERE cancelled_at IS NULL;

CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_complaints (
  id bigserial PRIMARY KEY,
  chat_id text NOT NULL,
  topic_id text,
  reporter_telegram_id text NOT NULL,
  target_telegram_id text,
  source_message_id bigint,
  reason text,
  status text NOT NULL DEFAULT 'review' CHECK (status IN ('review','resolved','dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by text
);
CREATE INDEX IF NOT EXISTS telegram_moderator_complaints_status_idx
  ON messenger.telegram_moderator_complaints(status, created_at DESC);

CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_message_fingerprints (
  id bigserial PRIMARY KEY,
  chat_id text NOT NULL,
  topic_id text,
  telegram_user_id text NOT NULL,
  message_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telegram_moderator_fingerprints_lookup_idx
  ON messenger.telegram_moderator_message_fingerprints(chat_id, topic_id, telegram_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_questions (
  id bigserial PRIMARY KEY,
  chat_id text NOT NULL,
  topic_id text,
  telegram_user_id text NOT NULL,
  question text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered')),
  answer text,
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz
);
CREATE INDEX IF NOT EXISTS telegram_moderator_questions_status_idx
  ON messenger.telegram_moderator_questions(status, created_at DESC);

CREATE TABLE IF NOT EXISTS messenger.telegram_moderator_topic_notices (
  chat_id text NOT NULL,
  topic_id text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, topic_id)
);
