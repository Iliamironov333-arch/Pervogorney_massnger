import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

function database() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not configured')
  return neon(url)
}

export async function GET() {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const sql = database()
    const rows = await sql`
      SELECT
        c.id::text AS id,
        c.kind,
        c.title,
        c.description,
        cm.role,
        cm.pinned,
        cm.muted,
        cm.archived,
        (SELECT count(*)::int FROM messenger.chat_members x WHERE x.chat_id = c.id) AS members,
        (SELECT count(*)::int FROM messenger.messages m
          WHERE m.chat_id = c.id
            AND m.created_at > COALESCE(cm.last_read_at, 'epoch'::timestamptz)
            AND m.author_id <> ${session.user.id}
            AND m.deleted_at IS NULL) AS unread,
        (SELECT json_build_object(
          'id', m.id::text,
          'authorId', m.author_id,
          'text', m.body,
          'createdAt', m.created_at
        ) FROM messenger.messages m
          WHERE m.chat_id = c.id AND m.deleted_at IS NULL
          ORDER BY m.created_at DESC LIMIT 1) AS last_message
      FROM messenger.chats c
      JOIN messenger.chat_members cm ON cm.chat_id = c.id
      WHERE cm.user_id = ${session.user.id}
      ORDER BY cm.pinned DESC, c.updated_at DESC
    `
    return Response.json({ chats: rows })
  } catch (error) {
    console.error('GET /api/chats failed', error)
    return Response.json({ error: 'Не удалось загрузить чаты' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json() as { title?: unknown; kind?: unknown; description?: unknown; memberIds?: unknown }
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const kind = body.kind
    const memberIds = Array.isArray(body.memberIds)
      ? [...new Set(body.memberIds.filter((id): id is string => typeof id === 'string' && id.length > 0))]
      : []
    if (!title || title.length > 120 || !['personal', 'group', 'channel', 'saved'].includes(String(kind))) {
      return Response.json({ error: 'Некорректные данные чата' }, { status: 400 })
    }
    const ids = [...new Set([session.user.id, ...memberIds])]
    const sql = database()
    const existing = await sql`SELECT id FROM neon_auth."user" WHERE id = ANY(${ids}::text[])`
    if (existing.length !== ids.length) return Response.json({ error: 'Один или несколько участников не найдены' }, { status: 400 })

    const created = await sql`
      INSERT INTO messenger.chats (kind, title, description, created_by)
      VALUES (${kind}, ${title}, ${typeof body.description === 'string' ? body.description.slice(0, 500) : null}, ${session.user.id})
      RETURNING id::text AS id
    `
    const chatId = created[0]?.id as string
    for (const userId of ids) {
      await sql`
        INSERT INTO messenger.chat_members (chat_id, user_id, role)
        VALUES (${chatId}::uuid, ${userId}, ${userId === session.user.id ? 'owner' : 'member'})
        ON CONFLICT (chat_id, user_id) DO NOTHING
      `
    }
    return Response.json({ id: chatId }, { status: 201 })
  } catch (error) {
    console.error('POST /api/chats failed', error)
    return Response.json({ error: 'Не удалось создать чат' }, { status: 500 })
  }
}
