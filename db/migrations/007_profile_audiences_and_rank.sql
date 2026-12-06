ALTER TABLE messenger.profiles
  ADD COLUMN IF NOT EXISTS privacy_audiences jsonb NOT NULL DEFAULT '{"name":"employees","avatar":"employees","description":"employees","position":"employees","rank":"employees","league":"employees","status":"employees","balance":"employees","tasks":"employees","workdays":"employees","leaves":"employees","fines":"employees","activity":"employees","history":"employees"}'::jsonb;

ALTER TABLE messenger.profiles
  ADD COLUMN IF NOT EXISTS employee_rank text;

ALTER TABLE messenger.profiles
  ALTER COLUMN privacy_settings SET DEFAULT '{"name":true,"avatar":true,"description":true,"position":true,"rank":true,"league":true,"status":true,"balance":true,"tasks":true,"workdays":true,"leaves":true,"fines":true,"activity":true,"history":true}'::jsonb;

UPDATE messenger.profiles
SET privacy_settings = COALESCE(privacy_settings, '{}'::jsonb) || '{"leaves":true,"league":true}'::jsonb,
    privacy_audiences = COALESCE(privacy_audiences, '{}'::jsonb)
WHERE privacy_settings IS NOT NULL;
