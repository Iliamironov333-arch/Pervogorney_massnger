import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { token } = await context.params
  try {
    const rows = await db()`SELECT c.id::text AS "chatId",c.title,c.kind,c.avatar_url AS "avatarUrl",
      i.expires_at AS "expiresAt",i.max_uses AS "maxUses",i.use_count AS "useCount"
      FROM messenger.chat_invites i JOIN messenger.chats c ON c.id=i.chat_id
      WHERE i.token=${token} AND i.revoked_at IS NULL
      AND (i.expires_at IS NULL OR i.expires_at>now())
      AND (i.max_uses IS NULL OR i.use_count<i.max_uses) LIMIT 1`
    if (!rows.length) return Response.json({ error: 'Ссылка недействительна или срок её действия истёк' }, { status: 404 })
    return Response.json({ invite: rows[0] })
  } catch (error) {
    console.error('GET invite failed', error)
    return Response.json({ error: 'Не удалось проверить приглашение' }, { status: 500 })
  }
}

export async function POST(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { token } = await context.params
  try {
    const sql = db()
    const existing = await sql`SELECT i.chat_id::text AS "chatId",c.kind FROM messenger.chat_invites i JOIN messenger.chats c ON c.id=i.chat_id WHERE i.token=${token} AND i.revoked_at IS NULL
      AND (expires_at IS NULL OR expires_at>now()) AND (max_uses IS NULL OR use_count<max_uses) LIMIT 1`
    if (!existing.length) return Response.json({ error: 'Ссылка недействительна или срок её действия истёк' }, { status: 404 })
    if (['group','channel'].includes(String(existing[0].kind))) {
      const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${data.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
      const maxCommunities = plus.length ? 1000 : 250
      const count = await sql`SELECT count(DISTINCT cm.chat_id)::int AS count FROM messenger.chat_members cm
        JOIN messenger.chats c ON c.id=cm.chat_id WHERE cm.user_id=${data.user.id} AND c.kind IN ('group','channel')`
      const already = await sql`SELECT 1 FROM messenger.chat_members WHERE chat_id=${existing[0].chatId}::uuid AND user_id=${data.user.id} LIMIT 1`
      if (!already.length && Number(count[0]?.count || 0) >= maxCommunities)
        return Response.json({ error: `Достигнут лимит: ${maxCommunities} групп и каналов. PLUS открывает до 1000.`, limit: maxCommunities }, { status: 403 })
    }
    const joined = await sql`INSERT INTO messenger.chat_members(chat_id,user_id,role)
      VALUES (${existing[0].chatId}::uuid,${data.user.id},'member') ON CONFLICT(chat_id,user_id) DO NOTHING RETURNING chat_id`
    if (joined.length) await sql`UPDATE messenger.chat_invites SET use_count=use_count+1 WHERE token=${token} AND revoked_at IS NULL AND (max_uses IS NULL OR use_count<max_uses)`
    return Response.json({ ok: true, chatId: existing[0].chatId, alreadyMember: !joined.length })
  } catch (error) {
    console.error('POST invite failed', error)
    return Response.json({ error: 'Не удалось присоединиться к группе' }, { status: 500 })
  }
}
