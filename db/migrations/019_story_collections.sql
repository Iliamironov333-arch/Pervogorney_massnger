-- Story collections (profile highlights).
CREATE TABLE IF NOT EXISTS messenger.story_highlights (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id text NOT NULL,
 title text NOT NULL,
 cover_url text NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS story_highlights_user_idx ON messenger.story_highlights(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS messenger.story_highlight_items (
 highlight_id uuid NOT NULL REFERENCES messenger.story_highlights(id) ON DELETE CASCADE,
 story_id uuid NOT NULL REFERENCES messenger.stories(id) ON DELETE CASCADE,
 added_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(highlight_id,story_id)
);
