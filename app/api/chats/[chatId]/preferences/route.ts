import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

type Context = { params: Promise<{ chatId: string }> }

export async function PATCH(request: Request, context: Context) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const body = await request.json() as { pinned?: unknown; muted?: unknown; archived?: unknown; unread?: unknown }
    const sql = database()
    const member = await sql`SELECT 1 FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    if (!member.length) return Response.json({ error: 'Чат не найден или нет доступа' }, { status: 404 })

    if (typeof body.pinned === 'boolean') {
      if (body.pinned) {
        const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
        const maxPinned = plus.length ? 10 : 5
        const current = await sql`SELECT pinned FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
        if (!current[0]?.pinned) {
          const count = await sql`SELECT count(*)::int AS count FROM messenger.chat_members WHERE user_id=${session.user.id} AND pinned=true`
          if (Number(count[0]?.count || 0) >= maxPinned)
            return Response.json({ error: `На вашем тарифе можно закрепить не более ${maxPinned} чатов. PLUS открывает до 10.`, limit: maxPinned }, { status: 403 })
        }
      }
      await sql`UPDATE messenger.chat_members SET pinned=${body.pinned} WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
    }
    if (typeof body.muted === 'boolean') {
      await sql`UPDATE messenger.chat_members SET muted=${body.muted} WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
    }
    if (typeof body.archived === 'boolean') {
      await sql`UPDATE messenger.chat_members SET archived=${body.archived} WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
    }
    if (typeof body.unread === 'boolean') {
      if (body.unread) {
        await sql`UPDATE messenger.chat_members SET last_read_at='epoch'::timestamptz WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
      } else {
        await sql`UPDATE messenger.chat_members SET last_read_at=now() WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
      }
    }
    return Response.json({ ok: true })
  } catch (error) {
    console.error('PATCH chat preferences failed', error)
    return Response.json({ error: 'Не удалось сохранить настройки чата' }, { status: 500 })
  }
}

export async function DELETE(_request: Request, context: Context) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const sql = database()
    const current = await sql`SELECT role FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    if (!current.length) return Response.json({ error: 'Чат не найден или уже удалён' }, { status: 404 })

    if (current[0].role === 'owner') {
      const successor = await sql`SELECT user_id FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id<>${session.user.id} ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END LIMIT 1`
      if (successor.length) {
        await sql`UPDATE messenger.chat_members SET role='owner' WHERE chat_id=${chatId}::uuid AND user_id=${successor[0].user_id}`
      }
    }

    await sql`DELETE FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id}`
    const remaining = await sql`SELECT 1 FROM messenger.chat_members WHERE chat_id=${chatId}::uuid LIMIT 1`
    if (!remaining.length) await sql`DELETE FROM messenger.chats WHERE id=${chatId}::uuid`
    return Response.json({ ok: true })
  } catch (error) {
    console.error('DELETE chat failed', error)
    return Response.json({ error: 'Не удалось удалить чат' }, { status: 500 })
  }
}
