ALTER TABLE messenger.account_settings
  ADD COLUMN IF NOT EXISTS chat_folders jsonb NOT NULL DEFAULT '[]'::jsonb;
