ALTER TABLE messenger.profiles
  ADD COLUMN IF NOT EXISTS privacy_settings jsonb NOT NULL DEFAULT '{"name":true,"avatar":true,"description":true,"position":true,"rank":true,"league":false,"status":true,"balance":true,"tasks":true,"workdays":true,"fines":true,"activity":true,"history":true}'::jsonb;
