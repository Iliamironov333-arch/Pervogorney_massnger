ALTER TABLE messenger.company_employees
  ADD COLUMN IF NOT EXISTS pro_points integer NOT NULL DEFAULT 0;
ALTER TABLE messenger.company_employees
  DROP CONSTRAINT IF EXISTS company_employees_pro_points_check;
ALTER TABLE messenger.company_employees
  ADD CONSTRAINT company_employees_pro_points_check CHECK (pro_points >= 0);
