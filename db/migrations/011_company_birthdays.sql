CREATE TABLE IF NOT EXISTS messenger.company_birthdays (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
 birth_date date NOT NULL,
 description text NOT NULL DEFAULT '',
 image_url text,
 created_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS company_birthdays_month_day_idx ON messenger.company_birthdays ((EXTRACT(MONTH FROM birth_date)), (EXTRACT(DAY FROM birth_date)));
