-- Keep scheduled messages inside the topic where they were composed.
ALTER TABLE messenger.scheduled_messages
  ADD COLUMN IF NOT EXISTS topic_id uuid NULL
  REFERENCES messenger.chat_topics(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS scheduled_messages_chat_topic_due_idx
  ON messenger.scheduled_messages(chat_id, topic_id, send_at)
  WHERE sent_message_id IS NULL;
