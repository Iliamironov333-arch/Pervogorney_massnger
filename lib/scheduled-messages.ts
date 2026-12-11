import { neon } from '@neondatabase/serverless'

type ScheduledEnv = { DATABASE_URL?: string }

export async function deliverScheduledMessages(env: ScheduledEnv) {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not configured for scheduled message delivery')
  const sql = neon(env.DATABASE_URL)
  const rows = await sql`WITH due AS (
      UPDATE messenger.scheduled_messages
      SET sent_message_id=gen_random_uuid()
      WHERE id IN (
        SELECT id FROM messenger.scheduled_messages
        WHERE sent_message_id IS NULL AND send_at<=now()
        ORDER BY send_at
        FOR UPDATE SKIP LOCKED
        LIMIT 100
      )
      RETURNING sent_message_id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id
    ), inserted AS (
      INSERT INTO messenger.messages(id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id)
      SELECT sent_message_id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id FROM due
      RETURNING id
    )
    SELECT count(*)::int AS delivered FROM inserted`
  await sql`INSERT INTO messenger.message_user_deletions(message_id,user_id)
    SELECT m.id,settings.user_id
    FROM messenger.messages m
    JOIN messenger.chat_settings settings ON settings.chat_id=m.chat_id AND settings.auto_delete_seconds>0
    WHERE m.deleted_at IS NULL
      AND m.created_at < now() - (settings.auto_delete_seconds * interval '1 second')
    ON CONFLICT(message_id,user_id) DO NOTHING`
  return Number(rows[0]?.delivered || 0)
}
