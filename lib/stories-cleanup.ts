import { neon } from '@neondatabase/serverless'

// Uses the database clock so expiration is independent of a visitor's device timezone. The Worker runs this cleanup every minute.
export async function purgeExpiredStories(env: { DATABASE_URL?: string }) {
  if (!env.DATABASE_URL) return
  const sql = neon(env.DATABASE_URL)
  await sql`DELETE FROM messenger.stories WHERE created_at <= now() - interval '24 hours'`
}
