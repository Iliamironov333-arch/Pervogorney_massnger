-- Group moderation and announcement permissions.
ALTER TABLE messenger.chat_members ADD COLUMN IF NOT EXISTS can_delete_messages boolean NOT NULL DEFAULT false;
ALTER TABLE messenger.chat_members ADD COLUMN IF NOT EXISTS can_pin_messages boolean NOT NULL DEFAULT false;
ALTER TABLE messenger.chat_members ADD COLUMN IF NOT EXISTS can_manage_members boolean NOT NULL DEFAULT false;
ALTER TABLE messenger.chat_members ADD COLUMN IF NOT EXISTS can_post boolean NOT NULL DEFAULT true;
ALTER TABLE messenger.messages ADD COLUMN IF NOT EXISTS is_announcement boolean NOT NULL DEFAULT false;

ALTER TABLE messenger.chat_members ADD COLUMN IF NOT EXISTS can_announce boolean NOT NULL DEFAULT false;
