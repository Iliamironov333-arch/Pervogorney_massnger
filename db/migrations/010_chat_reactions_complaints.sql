-- Persistent reactions, per-user message hiding, and complaint evidence.
CREATE TABLE IF NOT EXISTS messenger.message_reactions (
  message_id uuid NOT NULL REFERENCES messenger.messages(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id, emoji)
);
CREATE INDEX IF NOT EXISTS message_reactions_message_idx ON messenger.message_reactions(message_id);

CREATE TABLE IF NOT EXISTS messenger.message_user_deletions (
  message_id uuid NOT NULL REFERENCES messenger.messages(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);

ALTER TABLE messenger.error_reports ADD COLUMN IF NOT EXISTS report_type text NOT NULL DEFAULT 'error';
ALTER TABLE messenger.error_reports ADD COLUMN IF NOT EXISTS chat_id uuid;
ALTER TABLE messenger.error_reports ADD COLUMN IF NOT EXISTS reported_user_id text;
ALTER TABLE messenger.error_reports ADD COLUMN IF NOT EXISTS message_ids uuid[] NOT NULL DEFAULT '{}'::uuid[];
ALTER TABLE messenger.error_reports ADD COLUMN IF NOT EXISTS message_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE INDEX IF NOT EXISTS error_reports_type_created_idx ON messenger.error_reports(report_type, created_at DESC);
