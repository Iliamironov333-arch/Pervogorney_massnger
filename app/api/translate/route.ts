import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { env } from 'cloudflare:workers'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

const languageNames: Record<string, string> = {
  ar: 'arabic', de: 'german', en: 'english', es: 'spanish', fr: 'french',
  it: 'italian', ja: 'japanese', ko: 'korean', nl: 'dutch', pl: 'polish',
  pt: 'portuguese', ru: 'russian', sv: 'swedish', tr: 'turkish',
  uk: 'ukrainian', zh: 'chinese',
}

function detectSourceLanguage(text: string) {
  if (/[\u3040-\u30ff]/u.test(text)) return 'japanese'
  if (/[\uac00-\ud7af]/u.test(text)) return 'korean'
  if (/[\u4e00-\u9fff]/u.test(text)) return 'chinese'
  if (/[\u0600-\u06ff]/u.test(text)) return 'arabic'
  if (/[\u0590-\u05ff]/u.test(text)) return 'hebrew'
  if (/[\u0370-\u03ff]/u.test(text)) return 'greek'
  if (/[\u0400-\u04ff]/u.test(text)) return /[іїєґ]/iu.test(text) ? 'ukrainian' : 'russian'
  return 'english'
}

export async function POST(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })

  try {
    const body = await request.json() as { chatId?: unknown; messageId?: unknown; targetLanguage?: unknown }
    const chatId = typeof body.chatId === 'string' ? body.chatId : ''
    const messageId = typeof body.messageId === 'string' ? body.messageId : ''
    const targetCode = typeof body.targetLanguage === 'string' ? body.targetLanguage.toLowerCase().slice(0, 5) : 'ru'
    const targetLanguage = languageNames[targetCode]
    if (!/^[0-9a-f-]{36}$/i.test(chatId) || !/^[0-9a-f-]{36}$/i.test(messageId))
      return Response.json({ error: 'Некорректное сообщение или чат' }, { status: 400 })
    if (!targetLanguage) return Response.json({ error: 'Этот язык пока не поддерживается' }, { status: 400 })

    const sql = database()
    const member = await sql`SELECT 1 FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${session.user.id} LIMIT 1`
    if (!member.length) return Response.json({ error: 'Чат не найден или нет доступа' }, { status: 404 })

    const plus = await sql`SELECT 1 FROM messenger.user_subscriptions
      WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace')
      AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    if (!plus.length) return Response.json({ error: 'Требуется подписка', code: 'PLUS_REQUIRED' }, { status: 403 })

    const rows = await sql`SELECT body FROM messenger.messages
      WHERE id=${messageId}::uuid AND chat_id=${chatId}::uuid AND deleted_at IS NULL LIMIT 1`
    const text = String(rows[0]?.body ?? '').trim()
    if (!text) return Response.json({ error: 'В этом сообщении нет текста для перевода' }, { status: 400 })
    if (text.length > 4000) return Response.json({ error: 'Сообщение слишком длинное для перевода' }, { status: 400 })

    const sourceLanguage = detectSourceLanguage(text)
    if (sourceLanguage === targetLanguage) return Response.json({ translatedText: text, sourceLanguage, targetLanguage, unchanged: true })

    const ai = (env as unknown as { AI?: { run: (model: string, input: Record<string, string>) => Promise<unknown> } }).AI
    if (!ai) return Response.json({ error: 'Сервис перевода временно недоступен' }, { status: 503 })

    const result = await ai.run('@cf/meta/m2m100-1.2b', {
      text,
      source_lang: sourceLanguage,
      target_lang: targetLanguage,
    }) as { translated_text?: unknown }
    const translatedText = typeof result?.translated_text === 'string' ? result.translated_text.trim() : ''
    if (!translatedText) return Response.json({ error: 'Не удалось получить перевод. Попробуйте ещё раз.' }, { status: 502 })
    return Response.json({ translatedText, sourceLanguage, targetLanguage })
  } catch (error) {
    console.error('POST /api/translate failed', error)
    return Response.json({ error: 'Не удалось перевести сообщение' }, { status: 500 })
  }
}
