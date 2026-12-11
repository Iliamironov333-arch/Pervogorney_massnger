import { neon } from '@neondatabase/serverless'

// Uses the database clock so expiration is independent of a visitor's device timezone. The Worker runs this cleanup every minute.
export async function purgeExpiredStories(env: { DATABASE_URL?: string }) {
  if (!env.DATABASE_URL) return
  const sql = neon(env.DATABASE_URL)
  await sql`DELETE FROM messenger.stories s WHERE s.created_at <= now() - interval '24 hours'
    AND NOT EXISTS (SELECT 1 FROM messenger.story_highlight_items h WHERE h.story_id=s.id)`
}
