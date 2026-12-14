ALTER TABLE messenger.profiles
  ADD COLUMN IF NOT EXISTS business_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS business_hours text,
  ADD COLUMN IF NOT EXISTS business_quick_replies jsonb NOT NULL DEFAULT '[]'::jsonb;
