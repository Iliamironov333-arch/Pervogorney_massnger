import { neon } from '@neondatabase/serverless'
import { neonAuth } from '@/lib/auth/server'
import { verifyTelegramInitData } from '@/lib/auth/telegram'
export const runtime = 'edge'
export async function POST(request: Request) {
  try {
    const { data } = await neonAuth.getSession()
    if (!data?.user) return Response.json({ error: 'Сначала войдите в существующий аккаунт сотрудника' }, { status: 401 })
    const botToken = process.env.TELEGRAM_BOT_TOKEN; const databaseUrl = process.env.DATABASE_URL
    if (!botToken || !databaseUrl) return Response.json({ error: 'Telegram-вход не настроен на сервере' }, { status: 503 })
    const body = await request.json() as { initData?: unknown }; const initData = typeof body.initData === 'string' ? body.initData : ''
    const telegramUser = await verifyTelegramInitData(initData, botToken)
    if (!telegramUser) return Response.json({ error: 'Данные Telegram недействительны или устарели' }, { status: 401 })
    const sql = neon(databaseUrl)
    const activeUser = await sql`SELECT id FROM neon_auth."user" WHERE id = ${data.user.id}::uuid AND COALESCE(banned, false) = false LIMIT 1`
    if (!activeUser.length) return Response.json({ error: 'Аккаунт недоступен' }, { status: 403 })
    const conflicts = await sql`SELECT telegram_user_id, user_id::text AS user_id FROM messenger.telegram_accounts WHERE telegram_user_id = ${telegramUser.id} OR user_id = ${data.user.id}::uuid LIMIT 2`
    const telegramOwnedByAnother = conflicts.some((row: any) => Number(row.telegram_user_id) === telegramUser.id && String(row.user_id) !== data.user.id)
    const userHasAnotherTelegram = conflicts.some((row: any) => String(row.user_id) === data.user.id && Number(row.telegram_user_id) !== telegramUser.id)
    if (telegramOwnedByAnother || userHasAnotherTelegram) return Response.json({ error: 'Этот Telegram или аккаунт сотрудника уже связан с другой учётной записью. Обратитесь к руководителю для проверки.' }, { status: 409 })
    const linked = await sql`INSERT INTO messenger.telegram_accounts (telegram_user_id, user_id, username, first_name, last_name, last_authenticated_at) VALUES (${telegramUser.id}, ${data.user.id}::uuid, ${telegramUser.username || null}, ${telegramUser.first_name}, ${telegramUser.last_name || ''}, now()) ON CONFLICT (telegram_user_id) DO UPDATE SET username = EXCLUDED.username, first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name, last_authenticated_at = now() WHERE messenger.telegram_accounts.user_id = EXCLUDED.user_id RETURNING user_id::text AS user_id`
    if (!linked.length) return Response.json({ error: 'Не удалось безопасно связать Telegram с аккаунтом' }, { status: 409 })

    const displayName = String(data.user.name || [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' ') || 'Сотрудник').trim().slice(0, 80)
    await sql`INSERT INTO messenger.profiles (user_id, display_name, username)
      VALUES (${data.user.id}::text, ${displayName}, ${telegramUser.username || null})
      ON CONFLICT (user_id) DO NOTHING`
    await sql`INSERT INTO messenger.company_employees (user_id)
      VALUES (${data.user.id}::text)
      ON CONFLICT (user_id) DO NOTHING`

    await sql`UPDATE neon_auth."user" AS target
      SET role = 'owner'
      WHERE target.id = ${data.user.id}::uuid
        AND (SELECT count(*) FROM neon_auth."user" WHERE COALESCE(banned, false) = false) = 1
        AND NOT EXISTS (
          SELECT 1 FROM neon_auth."user" AS existing
          WHERE existing.role IN ('owner', 'admin') AND existing.id <> target.id
        )`

    return Response.json({ linked: true })
  } catch (error) { console.error('POST /api/telegram/link failed', error); return Response.json({ error: 'Не удалось привязать Telegram к аккаунту сотрудника' }, { status: 500 }) }
}