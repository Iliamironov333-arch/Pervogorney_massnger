import { neon } from '@neondatabase/serverless'
import { env } from 'cloudflare:workers'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'

const MAX_AUDIO_BYTES = 25 * 1024 * 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type AiBinding = {
  run: (model: string, input: { audio: string; task: 'transcribe' }) => Promise<{ text?: string }>
}

function toBase64(bytes: Uint8Array) {
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)))
  }
  return btoa(binary)
}

export async function POST(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json() as { chatId?: unknown; messageId?: unknown }
    const chatId = typeof body.chatId === 'string' ? body.chatId : ''
    const messageId = typeof body.messageId === 'string' ? body.messageId : ''
    if (!UUID.test(chatId) || !UUID.test(messageId)) {
      return Response.json({ error: 'Некорректный идентификатор сообщения' }, { status: 400 })
    }

    const sql = neon(process.env.DATABASE_URL!)
    const plus = await sql`SELECT 1 FROM messenger.user_subscriptions
      WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace')
      AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    if (!plus.length) return Response.json({ error: 'Расшифровка голосовых сообщений доступна с Первогорный PLUS' }, { status: 403 })

    const rows = await sql`SELECT m.author_id AS "authorId", m.attachment AS attachment, c.kind
      FROM messenger.messages m
      JOIN messenger.chats c ON c.id=m.chat_id
      JOIN messenger.chat_members cm ON cm.chat_id=c.id AND cm.user_id=${session.user.id}
      WHERE m.id=${messageId}::uuid AND m.chat_id=${chatId}::uuid
        AND c.kind IN ('personal','group') AND m.deleted_at IS NULL
      LIMIT 1`
    if (!rows.length) return Response.json({ error: 'Сообщение не найдено или недоступно' }, { status: 404 })
    if (rows[0].authorId === session.user.id) return Response.json({ error: 'Можно расшифровывать только входящие голосовые сообщения' }, { status: 403 })

    const attachment = rows[0].attachment as Record<string, unknown> | null
    if (!attachment || attachment.type !== 'audio' || typeof attachment.url !== 'string') {
      return Response.json({ error: 'В сообщении нет голосового вложения' }, { status: 400 })
    }
    if (typeof attachment.transcript === 'string' && attachment.transcript.trim()) {
      return Response.json({ transcript: attachment.transcript, cached: true })
    }
    const expiresAt = typeof attachment.expiresAt === 'string' ? Date.parse(attachment.expiresAt) : 0
    if (!expiresAt || Date.now() >= expiresAt) return Response.json({ error: 'Срок хранения аудио истёк' }, { status: 410 })
    const declaredBytes = Number(attachment.bytes)
    if (!Number.isFinite(declaredBytes) || declaredBytes < 1 || declaredBytes > MAX_AUDIO_BYTES) {
      return Response.json({ error: 'Для расшифровки размер аудио не должен превышать 25 МБ' }, { status: 413 })
    }

    const audioUrl = new URL(attachment.url)
    if (audioUrl.protocol !== 'https:' || audioUrl.hostname !== 'res.cloudinary.com') {
      return Response.json({ error: 'Недопустимый источник аудио' }, { status: 400 })
    }
    const audioResponse = await fetch(audioUrl, { redirect: 'follow' })
    if (!audioResponse.ok) return Response.json({ error: 'Не удалось получить аудиофайл' }, { status: 502 })
    const contentLength = Number(audioResponse.headers.get('content-length') || 0)
    if (contentLength > MAX_AUDIO_BYTES) return Response.json({ error: 'Аудиофайл превышает лимит 25 МБ' }, { status: 413 })
    const audioBuffer = await audioResponse.arrayBuffer()
    if (audioBuffer.byteLength < 1 || audioBuffer.byteLength > MAX_AUDIO_BYTES) {
      return Response.json({ error: 'Аудиофайл превышает лимит 25 МБ' }, { status: 413 })
    }

    const ai = (env as unknown as { AI?: AiBinding }).AI
    if (!ai) return Response.json({ error: 'Сервис распознавания пока не подключён' }, { status: 503 })
    const result = await ai.run('@cf/openai/whisper-large-v3-turbo', {
      audio: toBase64(new Uint8Array(audioBuffer)),
      task: 'transcribe',
    })
    const transcript = typeof result?.text === 'string' ? result.text.trim().slice(0, 20000) : ''
    if (!transcript) return Response.json({ error: 'В аудио не удалось распознать речь' }, { status: 422 })

    await sql`UPDATE messenger.messages
      SET attachment=jsonb_set(COALESCE(attachment,'{}'::jsonb),'{transcript}',to_jsonb(${transcript}::text),true)
      WHERE id=${messageId}::uuid AND chat_id=${chatId}::uuid AND author_id=${rows[0].authorId}`
    return Response.json({ transcript, cached: false })
  } catch (error) {
    console.error('POST /api/voice/transcribe failed', error instanceof Error ? error.message : 'unknown')
    return Response.json({ error: 'Не удалось расшифровать голосовое сообщение. Попробуйте ещё раз.' }, { status: 500 })
  }
}
