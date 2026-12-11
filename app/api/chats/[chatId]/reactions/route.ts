import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

export async function POST(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const body = await request.json() as { messageId?: unknown; emoji?: unknown }
    const messageId = typeof body.messageId === 'string' ? body.messageId : ''
    const emoji = typeof body.emoji === 'string' ? body.emoji.trim() : ''
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(messageId) || !emoji || emoji.length > 16) {
      return Response.json({ error: 'Некорректная реакция' }, { status: 400 })
    }
    const sql = database()
    const member = await sql\`SELECT 1 FROM messenger.chat_members WHERE chat_id=\${chatId}::uuid AND user_id=\${session.user.id} LIMIT 1\`
    if (!member.length) return Response.json({ error: 'Чат не найден' }, { status: 404 })
    const message = await sql\`SELECT 1 FROM messenger.messages WHERE id=\${messageId}::uuid AND chat_id=\${chatId}::uuid AND deleted_at IS NULL LIMIT 1\`
    if (!message.length) return Response.json({ error: 'Сообщение не найдено' }, { status: 404 })

    const removed = await sql\`DELETE FROM messenger.message_reactions WHERE message_id=\${messageId}::uuid AND user_id=\${session.user.id} AND emoji=\${emoji} RETURNING message_id\`
    if (!removed.length) {
      await sql\`INSERT INTO messenger.message_reactions(message_id,user_id,emoji) VALUES(\${messageId}::uuid,\${session.user.id},\${emoji}) ON CONFLICT DO NOTHING\`
    }
    const reactions = await sql\`
      SELECT emoji, count(*)::int AS count, bool_or(user_id=\${session.user.id}) AS mine
      FROM messenger.message_reactions WHERE message_id=\${messageId}::uuid GROUP BY emoji ORDER BY min(created_at)
    \`
    return Response.json({ reactions })
  } catch (error) {
    console.error('POST chat reaction failed', error)
    return Response.json({ error: 'Не удалось сохранить реакцию' }, { status: 500 })
  }
}
