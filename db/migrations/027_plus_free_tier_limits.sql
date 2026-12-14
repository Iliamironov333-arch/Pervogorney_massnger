ALTER TABLE messenger.stories DROP CONSTRAINT IF EXISTS stories_body_check;
ALTER TABLE messenger.stories ADD CONSTRAINT stories_body_check CHECK (char_length(body) BETWEEN 0 AND 500);
