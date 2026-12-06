CREATE TABLE IF NOT EXISTS messenger.company_workdays (
  user_id text NOT NULL,
  work_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('worked','missed','auto_worked','leave')),
  fruits_delta integer NOT NULL DEFAULT 0,
  cups_delta integer NOT NULL DEFAULT 0,
  percent_delta integer NOT NULL DEFAULT 0,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, work_date)
);
CREATE INDEX IF NOT EXISTS company_workdays_date_idx ON messenger.company_workdays(work_date);
CREATE INDEX IF NOT EXISTS company_workdays_user_date_idx ON messenger.company_workdays(user_id, work_date DESC);
