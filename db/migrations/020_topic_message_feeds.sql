-- Give every group topic its own message feed. NULL is the general chat.
ALTER TABLE messenger.messages ADD COLUMN IF NOT EXISTS topic_id uuid NULL REFERENCES messenger.chat_topics(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS messages_chat_topic_created_idx ON messenger.messages(chat_id, topic_id, created_at DESC);
