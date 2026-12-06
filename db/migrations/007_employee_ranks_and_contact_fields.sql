ALTER TABLE messenger.company_employees
  ADD COLUMN IF NOT EXISTS employee_rank text;

ALTER TABLE messenger.profiles
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS phone text;

UPDATE messenger.company_employees
SET employee_rank = 'Босс команды'
WHERE user_id = '1e2ab9c0-d345-4dac-b671-4286ca3d3d6b';

UPDATE messenger.profiles
SET privacy_settings = COALESCE(privacy_settings, '{}'::jsonb) || '{"league": true, "rank": true}'::jsonb
WHERE user_id = '1e2ab9c0-d345-4dac-b671-4286ca3d3d6b';

UPDATE messenger.profiles
SET privacy_settings = privacy_settings - 'activity'
WHERE privacy_settings ? 'activity';
