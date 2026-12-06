ALTER TABLE messenger.company_task_assignments
  ADD COLUMN IF NOT EXISTS submission_description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS submission_image_url text,
  ADD COLUMN IF NOT EXISTS review_note text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS messenger.company_task_extra_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by text,
  review_note text NOT NULL DEFAULT ''
);
