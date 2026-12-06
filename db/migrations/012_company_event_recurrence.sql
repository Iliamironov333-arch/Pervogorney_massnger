ALTER TABLE messenger.company_events ADD COLUMN IF NOT EXISTS recurrence text NOT NULL DEFAULT 'none' CHECK (recurrence IN ('none','weekly','monthly','yearly'));
