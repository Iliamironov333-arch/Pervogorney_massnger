import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000

function validateAttachment(raw: unknown, userId: string) {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const type = value.type as 'image' | 'video' | 'audio' | 'file' | undefined
  const resourceType = value.resourceType as 'image' | 'video' | 'raw' | undefined
  const url = typeof value.url === 'string' ? value.url : ''
  const publicId = typeof value.publicId === 'string' ? value.publicId : ''
  const assetFolder = typeof value.assetFolder === 'string' ? value.assetFolder : ''
  const name = typeof value.name === 'string' ? value.name.slice(0, 255) : 'Медиафайл'
  const bytes = Number(value.bytes)
  let parsedUrl: URL | null = null
  try { parsedUrl = new URL(url) } catch { parsedUrl = null }

  const expectedFolder = `pervogorny-messenger/${userId}/`
  const allowedType = type === 'image' || type === 'video' || type === 'audio' || type === 'file'
  const allowedResource = resourceType === 'image' || resourceType === 'video' || resourceType === 'raw'
  const ownsAsset = publicId.startsWith(expectedFolder) || assetFolder === expectedFolder.slice(0, -1)
  if (!allowedType || !allowedResource || !parsedUrl || parsedUrl.protocol !== 'https:' ||
    parsedUrl.hostname !== 'res.cloudinary.com' || !ownsAsset ||
    !parsedUrl.pathname.includes(`/${publicId}`) ||
    (type === 'image' && resourceType !== 'image') ||
    ((type === 'video' || type === 'audio') && resourceType !== 'video') ||
    (type === 'file' && resourceType !== 'raw') ||
    !Number.isFinite(bytes) || bytes < 1 || bytes > 104857600) return null

  const uploadedAt = new Date().toISOString()
  return {
    type,
    url,
    publicId,
    assetFolder: assetFolder || expectedFolder.slice(0, -1),
    resourceType,
    format: typeof value.format === 'string' ? value.format.slice(0, 20) : undefined,
    name,
    bytes,
    uploadedAt,
    expiresAt: new Date(Date.now() + RETENTION_MS).toISOString(),
  }
}

function normalizeAttachment(raw: any, createdAt: string) {
  if (!raw || typeof raw !== 'object') return raw
  const uploadedAt = typeof raw.uploadedAt === 'string' ? raw.uploadedAt : createdAt
  const parsedUpload = Date.parse(uploadedAt)
  const expiresAt = typeof raw.expiresAt === 'string'
    ? raw.expiresAt
    : new Date((Number.isFinite(parsedUpload) ? parsedUpload : Date.now()) + RETENTION_MS).toISOString()
  const expired = Date.now() >= Date.parse(expiresAt)
  const attachment = { ...raw, uploadedAt, expiresAt, expired }
  if (expired) delete attachment.url
  return attachment
}

async function authorizedMember(chatId: string, userId: string) {
  const rows = await database()`SELECT 1 FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${userId} LIMIT 1`
  return rows.length > 0
}

export async function GET(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { chatId } = await context.params
  try {
    if (!(await authorizedMember(chatId, session.user.id))) return Response.json({ error: 'Chat not found' }, { status: 404 })
    const url = new URL(request.url)
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 50))
    const topicFilter = url.searchParams.has('topicId')
    const topicParam = topicFilter ? (url.searchParams.get('topicId') || null) : null
    if (topicParam && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(topicParam)) return Response.json({ error: 'Некорректная тема' }, { status: 400 })
    if (topicParam) {
      const topic = await database()`SELECT 1 FROM messenger.chat_topics WHERE id=${topicParam}::uuid AND chat_id=${chatId}::uuid LIMIT 1`
      if (!topic.length) return Response.json({ error: 'Тема не найдена в этой группе' }, { status: 400 })
    }
    const sql = database()
    await sql`WITH due AS (
        UPDATE messenger.scheduled_messages
        SET sent_message_id=gen_random_uuid()
        WHERE id IN (SELECT id FROM messenger.scheduled_messages WHERE chat_id=${chatId}::uuid AND sent_message_id IS NULL AND send_at<=now() ORDER BY send_at FOR UPDATE SKIP LOCKED LIMIT 20)
        RETURNING sent_message_id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id
      ), inserted AS (
        INSERT INTO messenger.messages(id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id)
        SELECT sent_message_id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id FROM due
        RETURNING id
      ) SELECT count(*)::int AS delivered FROM inserted`
    const settings = await sql`SELECT auto_delete_seconds FROM messenger.chat_settings WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    const ttl = Number(settings[0]?.auto_delete_seconds || 0)
    if (ttl > 0) await sql`INSERT INTO messenger.message_user_deletions(message_id,user_id)
      SELECT id,${session.user.id} FROM messenger.messages WHERE chat_id=${chatId}::uuid AND deleted_at IS NULL
      AND created_at < now() - (${ttl} * interval '1 second') ON CONFLICT DO NOTHING`
    const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    const hasPlus = plus.length > 0
    const rows = await sql`
      SELECT m.id::text AS id, m.author_id AS "authorId", m.body AS text,
        m.attachment AS attachment, m.created_at AS "createdAt",
        to_char(m.created_at AT TIME ZONE 'UTC', 'HH24:MI') AS time,
        m.reply_to_id::text AS "replyToId", m.topic_id::text AS "topicId", (m.edited_at IS NOT NULL) AS edited,
        EXISTS(SELECT 1 FROM messenger.message_pins mp WHERE mp.message_id=m.id) AS pinned,
        m.forwarded_from AS "forwardedFrom", m.is_announcement AS announcement,
        (SELECT jsonb_build_object('id',pl.id::text,'question',pl.question,'multipleAnswers',pl.multiple_answers,'isQuiz',pl.is_quiz,'anonymous',pl.anonymous,'correctOptionIndex',pl.correct_option_index,'closesAt',pl.closes_at,'rewardCups',pl.reward_cups,'rewardPercent',pl.reward_percent,'rewardEmeralds',pl.reward_emeralds,
          'options',(SELECT jsonb_agg(jsonb_build_object('id',op.id::text,'label',op.label,'votes',(SELECT count(*)::int FROM messenger.poll_votes pv WHERE pv.option_id=op.id),
            'mine',EXISTS(SELECT 1 FROM messenger.poll_votes pv WHERE pv.option_id=op.id AND pv.user_id=${session.user.id}),'correct',op.option_index=pl.correct_option_index) ORDER BY op.option_index)
            FROM messenger.poll_options op WHERE op.poll_id=pl.id))
          FROM messenger.polls pl WHERE pl.message_id=m.id) AS poll,
        COALESCE(p.display_name, u.name, 'Пользователь') AS "authorName",
        COALESCE((SELECT jsonb_agg(jsonb_build_object('emoji', x.emoji, 'count', x.reaction_count, 'mine', x.mine))
          FROM (SELECT mr.emoji, count(*)::int AS reaction_count, bool_or(mr.user_id = ${session.user.id}) AS mine
            FROM messenger.message_reactions mr WHERE mr.message_id = m.id GROUP BY mr.emoji) x), '[]'::jsonb) AS reactions
      FROM messenger.messages m
      LEFT JOIN neon_auth."user" u ON u.id::text = m.author_id
      LEFT JOIN messenger.profiles p ON p.user_id = m.author_id
      WHERE m.chat_id = ${chatId}::uuid AND m.deleted_at IS NULL
        AND (${!topicFilter} OR m.topic_id IS NOT DISTINCT FROM ${topicParam}::uuid)
        AND NOT EXISTS (SELECT 1 FROM messenger.message_user_deletions mud WHERE mud.message_id=m.id AND mud.user_id=${session.user.id})
      ORDER BY m.created_at DESC LIMIT ${limit}
    `
    await sql`UPDATE messenger.chat_members SET last_read_at = now() WHERE chat_id = ${chatId}::uuid AND user_id = ${session.user.id}`
    return Response.json({
      messages: rows.reverse().map((row: any) => {
        const attachment = normalizeAttachment(row.attachment, new Date(row.createdAt).toISOString())
        if (!hasPlus && attachment) delete attachment.transcript
        return { ...row, attachment, kind: row.poll ? 'poll' : (attachment?.type ?? 'text') }
      }),
    })
  } catch (error) {
    console.error('GET chat messages failed', error)
    return Response.json({ error: 'Не удалось загрузить сообщения' }, { status: 500 })
  }
}

export async function POST(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { chatId } = await context.params
  try {
    if (!(await authorizedMember(chatId, session.user.id))) return Response.json({ error: 'Chat not found' }, { status: 404 })
    const blocked = await database()`SELECT 1 FROM messenger.chats c
      JOIN messenger.chat_members other ON other.chat_id=c.id AND other.user_id<>${session.user.id}
      JOIN messenger.user_blocks b ON (b.blocker_id=${session.user.id} AND b.blocked_id=other.user_id) OR (b.blocker_id=other.user_id AND b.blocked_id=${session.user.id})
      WHERE c.id=${chatId}::uuid AND c.kind='personal' LIMIT 1`
    if (blocked.length) return Response.json({ error: 'Отправка недоступна: один из участников ограничил общение' }, { status: 403 })
    const permission = await database()`SELECT c.kind,cm.role,cm.can_post FROM messenger.chats c JOIN messenger.chat_members cm ON cm.chat_id=c.id AND cm.user_id=${session.user.id} WHERE c.id=${chatId}::uuid LIMIT 1`
    if (['group','channel'].includes(String(permission[0]?.kind)) && !['owner','admin'].includes(String(permission[0]?.role)) && permission[0]?.can_post === false) return Response.json({error:'Вам запрещено отправлять сообщения в этой группе'},{status:403})
    const body = await request.json() as { text?: unknown; replyToId?: unknown; attachment?: unknown; silent?: unknown; topicId?: unknown }
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const replyToId = typeof body.replyToId === 'string' ? body.replyToId : null
    const topicId = body.topicId == null ? null : (typeof body.topicId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.topicId) ? body.topicId : '')
    if (topicId === '') return Response.json({ error: 'Некорректная тема' }, { status: 400 })
    if (topicId) {
      const topic = await database()`SELECT 1 FROM messenger.chat_topics WHERE id=${topicId}::uuid AND chat_id=${chatId}::uuid LIMIT 1`
      if (!topic.length) return Response.json({ error: 'Тема не найдена в этой группе' }, { status: 400 })
    }
    if (text.length > 4000) return Response.json({ error: 'Сообщение не должно превышать 4000 символов' }, { status: 400 })

    const attachment = body.attachment ? validateAttachment(body.attachment, session.user.id) : null
    if (body.attachment && !attachment) return Response.json({ error: 'Недопустимое вложение' }, { status: 400 })
    if (!text && !attachment) return Response.json({ error: 'Добавьте текст или вложение' }, { status: 400 })
    if (replyToId) {
      const parent = await database()`SELECT 1 FROM messenger.messages WHERE id = ${replyToId}::uuid AND chat_id = ${chatId}::uuid AND deleted_at IS NULL LIMIT 1`
      if (!parent.length) return Response.json({ error: 'Сообщение для ответа не найдено' }, { status: 400 })
    }

    const attachmentJson = attachment ? JSON.stringify(attachment) : null
    const sql = database()
    const rows = await sql`
      INSERT INTO messenger.messages(chat_id, author_id, body, reply_to_id, attachment, silent, topic_id)
      VALUES (${chatId}::uuid, ${session.user.id}, ${text}, ${replyToId}::uuid, ${attachmentJson}::jsonb, ${body.silent === true}, ${topicId}::uuid)
      RETURNING id::text AS id, author_id AS "authorId", body AS text,
        attachment AS attachment, created_at AS "createdAt",
        to_char(created_at AT TIME ZONE 'UTC', 'HH24:MI') AS time,
        reply_to_id::text AS "replyToId", topic_id::text AS "topicId"
    `
    await sql`UPDATE messenger.chats SET updated_at = now() WHERE id = ${chatId}::uuid`
    await sql`UPDATE messenger.chat_members SET last_read_at = now() WHERE chat_id = ${chatId}::uuid AND user_id = ${session.user.id}`
    return Response.json({ message: { ...rows[0], kind: attachment?.type ?? 'text', status: 'sent' } }, { status: 201 })
  } catch (error) {
    console.error('POST chat messages failed', error)
    return Response.json({ error: 'Не удалось сохранить сообщение. Проверьте подключение к базе данных.' }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { chatId } = await context.params
  try {
    if (!(await authorizedMember(chatId, session.user.id))) return Response.json({ error: 'Chat not found' }, { status: 404 })
    const body = await request.json() as { messageId?: unknown; attachment?: unknown; text?: unknown }
    const messageId = typeof body.messageId === 'string' ? body.messageId : ''
    if (!messageId) return Response.json({ error: 'Не указано сообщение' }, { status: 400 })

    if (typeof body.text === 'string') {
      const text = body.text.trim()
      if (!text || text.length > 4000) return Response.json({ error: 'Текст должен содержать от 1 до 4000 символов' }, { status: 400 })
      const rows = await database()`
        UPDATE messenger.messages
        SET body = ${text}, edited_at = now()
        WHERE id = ${messageId}::uuid AND chat_id = ${chatId}::uuid
          AND author_id = ${session.user.id} AND deleted_at IS NULL AND attachment IS NULL
        RETURNING id::text AS id, author_id AS "authorId", body AS text,
          attachment AS attachment, created_at AS "createdAt",
          to_char(created_at AT TIME ZONE 'UTC', 'HH24:MI') AS time,
          reply_to_id::text AS "replyToId", true AS edited
      `
      if (!rows.length) return Response.json({ error: 'Редактировать можно только свои текстовые сообщения' }, { status: 404 })
      await database()`UPDATE messenger.chats SET updated_at = now() WHERE id = ${chatId}::uuid`
      return Response.json({ message: { ...rows[0], kind: 'text', status: 'sent' } })
    }

    const attachment = validateAttachment(body.attachment, session.user.id)
    if (!attachment) return Response.json({ error: 'Недопустимое вложение' }, { status: 400 })
    const rows = await database()`
      UPDATE messenger.messages
      SET attachment = ${JSON.stringify(attachment)}::jsonb, body = ${attachment.name}
      WHERE id = ${messageId}::uuid AND chat_id = ${chatId}::uuid
        AND author_id = ${session.user.id} AND deleted_at IS NULL
      RETURNING id::text AS id, author_id AS "authorId", body AS text,
        attachment AS attachment, created_at AS "createdAt",
        to_char(created_at AT TIME ZONE 'UTC', 'HH24:MI') AS time,
        reply_to_id::text AS "replyToId", (edited_at IS NOT NULL) AS edited
    `
    if (!rows.length) return Response.json({ error: 'Можно повторно загрузить только своё сообщение' }, { status: 404 })
    await database()`UPDATE messenger.chats SET updated_at = now() WHERE id = ${chatId}::uuid`
    return Response.json({ message: { ...rows[0], kind: attachment.type, status: 'sent' } })
  } catch (error) {
    console.error('PATCH chat attachment failed', error)
    return Response.json({ error: 'Не удалось повторно загрузить вложение' }, { status: 500 })
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { chatId } = await context.params
  try {
    if (!(await authorizedMember(chatId, session.user.id))) return Response.json({ error: 'Chat not found' }, { status: 404 })
    const body = await request.json() as { ids?: unknown; deleteForEveryone?: unknown }
    const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) : []
    if (!ids.length || ids.length > 100) return Response.json({ error: 'Выберите сообщения для удаления' }, { status: 400 })
    const sql = database()
    if (body.deleteForEveryone === true) {
      const permissions = await sql`SELECT c.kind,cm.role,cm.can_delete_messages FROM messenger.chats c JOIN messenger.chat_members cm ON cm.chat_id=c.id AND cm.user_id=${session.user.id} WHERE c.id=${chatId}::uuid LIMIT 1`
      const canModerate = ['group','channel'].includes(String(permissions[0]?.kind)) && (['owner','admin'].includes(String(permissions[0]?.role)) || permissions[0]?.can_delete_messages === true)
      const deleted = await sql`
        UPDATE messenger.messages SET deleted_at = now()
        WHERE chat_id = ${chatId}::uuid AND id = ANY(${ids}::uuid[])
          AND (${canModerate} OR author_id = ${session.user.id}) AND deleted_at IS NULL
        RETURNING id
      `
      if (!deleted.length) return Response.json({ error: 'Недостаточно прав для удаления выбранных сообщений' }, { status: 403 })
      return Response.json({ ok: true, deletedCount: deleted.length, deleteForEveryone: true })
    }
    await sql`
      INSERT INTO messenger.message_user_deletions(message_id,user_id)
      SELECT m.id,${session.user.id} FROM messenger.messages m
      WHERE m.chat_id=${chatId}::uuid AND m.id=ANY(${ids}::uuid[]) AND m.deleted_at IS NULL
      ON CONFLICT (message_id,user_id) DO NOTHING
    `
    return Response.json({ ok: true, deleteForEveryone: false })
  } catch (error) {
    console.error('DELETE chat messages failed', error)
    return Response.json({ error: 'Не удалось удалить сообщения' }, { status: 500 })
  }
}
