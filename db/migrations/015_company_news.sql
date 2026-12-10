CREATE TABLE IF NOT EXISTS messenger.company_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 5000),
  image_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','rejected')),
  is_featured boolean NOT NULL DEFAULT false,
  created_by text NOT NULL,
  reviewed_by text,
  reviewed_at timestamptz,
  rejection_reason text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS company_news_status_published_idx ON messenger.company_news(status, is_featured DESC, published_at DESC);
CREATE INDEX IF NOT EXISTS company_news_author_created_idx ON messenger.company_news(created_by, created_at DESC);
