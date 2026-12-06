import { neon } from '@neondatabase/serverless'

export async function purgeExpiredStories(env: { DATABASE_URL?: string }) {
  if (!env.DATABASE_URL) return
  const sql = neon(env.DATABASE_URL)
  await sql`DELETE FROM messenger.stories WHERE created_at <= now() - interval '24 hours'`
}
