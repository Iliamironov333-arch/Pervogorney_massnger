import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

function database() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not configured')
  return neon(url)
}

async function authorizedMember(chatId: string, userId: string) {
  const sql = database()
  const rows = await sql`
    SELECT 1 FROM messenger.chat_members
    WHERE chat_id = ${chatId}::uuid AND user_id = ${userId}
    LIMIT 1
  `
  return rows.length > 0
}

export async function GET(
  request: Request,
  context: { params: Promise<{ chatId: string }> },
) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { chatId } = await context.params

  try {
    if (!(await authorizedMember(chatId, session.user.id))) {
      return Response.json({ error: 'Chat not found' }, { status: 404 })
    }
    const url = new URL(request.url)
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 50))
    const sql = database()
    const messages = await sql`
      SELECT
        m.id::text AS id,
        m.author_id AS "authorId",
        m.body AS text,
        to_char(m.created_at AT TIME ZONE 'UTC', 'HH24:MI') AS time,
        m.reply_to_id::text AS "replyToId",
        (m.edited_at IS NOT NULL) AS edited
      FROM messenger.messages m
      WHERE m.chat_id = ${chatId}::uuid AND m.deleted_at IS NULL
      ORDER BY m.created_at DESC
      LIMIT ${limit}
    `
    return Response.json({ messages: messages.reverse() })
  } catch (error) {
    console.error('GET chat messages failed', error)
    return Response.json({ error: 'Не удалось загрузить сообщения' }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ chatId: string }> },
) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { chatId } = await context.params

  try {
    if (!(await authorizedMember(chatId, session.user.id))) {
      return Response.json({ error: 'Chat not found' }, { status: 404 })
    }
    const body = await request.json() as { text?: unknown; replyToId?: unknown }
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const replyToId = typeof body.replyToId === 'string' ? body.replyToId : null
    if (!text || text.length > 4000) {
      return Response.json({ error: 'Сообщение должно содержать от 1 до 4000 символов' }, { status: 400 })
    }

    const sql = database()
    if (replyToId) {
      const parent = await sql`
        SELECT 1 FROM messenger.messages
        WHERE id = ${replyToId}::uuid AND chat_id = ${chatId}::uuid AND deleted_at IS NULL
        LIMIT 1
      `
      if (!parent.length) return Response.json({ error: 'Сообщение для ответа не найдено' }, { status: 400 })
    }
    const rows = await sql`
      INSERT INTO messenger.messages (chat_id, author_id, body, reply_to_id)
      VALUES (${chatId}::uuid, ${session.user.id}, ${text}, ${replyToId}::uuid)
      RETURNING
        id::text AS id,
        author_id AS "authorId",
        body AS text,
        to_char(created_at AT TIME ZONE 'UTC', 'HH24:MI') AS time,
        reply_to_id::text AS "replyToId"
    `
    await sql`UPDATE messenger.chats SET updated_at = now() WHERE id = ${chatId}::uuid`
    return Response.json({ message: rows[0] }, { status: 201 })
  } catch (error) {
    console.error('POST chat message failed', error)
    return Response.json({ error: 'Не удалось сохранить сообщение' }, { status: 500 })
  }
}
