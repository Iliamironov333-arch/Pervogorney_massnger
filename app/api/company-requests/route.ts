import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

export async function POST(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json() as { type?: unknown; payload?: unknown }
    const allowed = ['profession_change', 'project_item', 'project_room', 'leave_request', 'subscription_topup', 'subscription_activation']
    if (typeof body.type !== 'string' || !allowed.includes(body.type)) {
      return Response.json({ error: 'Неизвестный тип заявки' }, { status: 400 })
    }
    let payload = body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
      ? body.payload as Record<string, unknown> : {}
    const sql = database()
    if (body.type === 'profession_change') {
      const allowedProfessions = ['Разведчик','Охранник','Строитель','Разнорабочий']
      const selected = Array.isArray(payload.professions) ? [...new Set(payload.professions.filter((x): x is string => typeof x === 'string' && allowedProfessions.includes(x)))] : []
      const valid = selected.length > 0 && (selected.includes('Разнорабочий') ? selected.length === 1 : selected.length <= 2)
      if (!valid || selected.length !== (Array.isArray(payload.professions) ? new Set(payload.professions).size : 0)) {
        return Response.json({ error: 'Выберите одну или две обычные профессии либо только Разнорабочего.' }, { status: 400 })
      }
      payload = { ...payload, professions: selected }
    }
    if (body.type === 'subscription_topup') {
      const desserts = Number(payload.desserts)
      if (!Number.isInteger(desserts) || desserts < 1 || desserts > 100) return Response.json({ error: 'Укажите от 1 до 100 десертов' }, { status: 400 })
      payload = { kind: 'pro_topup', desserts, proPoints: desserts * 7 }
      const pending = await sql`SELECT id FROM messenger.company_requests WHERE requester_id=${session.user.id} AND request_type='subscription_topup' AND status='pending' LIMIT 1`
      if (pending.length) return Response.json({ error: 'У вас уже есть заявка на пополнение PRO POINTS' }, { status: 409 })
    }
    if (body.type === 'subscription_activation') {
      const subscription = String(payload.subscription || '')
      if (!['gold', 'game-pass'].includes(subscription)) return Response.json({ error: 'Выберите корректную подписку' }, { status: 400 })
      payload = { kind: 'subscription', subscription, dessertsPerWeek: 3, durationDays: 7 }
      const pending = await sql`SELECT id FROM messenger.company_requests WHERE requester_id=${session.user.id} AND request_type='subscription_activation' AND status='pending' AND payload->>'subscription'=${subscription} LIMIT 1`
      if (pending.length) return Response.json({ error: 'Заявка на эту подписку уже ожидает рассмотрения' }, { status: 409 })
    }
    if (body.type === 'leave_request') {
      const start = String(payload.startDate || '')
      const end = String(payload.endDate || '')
      const reason = String(payload.reason || '').trim().slice(0, 1000)
      const validDate = (value: string) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
        const parsed = new Date(value + 'T00:00:00Z')
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
      }
      if (!validDate(start) || !validDate(end) || end < start || !reason) {
        return Response.json({ error: 'Укажите корректные даты и причину отпуска' }, { status: 400 })
      }
      const days = Math.round((Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 86400000) + 1
      if (days > 31) return Response.json({ error: 'Одна заявка может быть максимум на 31 день' }, { status: 400 })
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yekaterinburg', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
      const datePart = (type: string) => parts.find(part => part.type === type)?.value || ''
      const today = datePart('year') + '-' + datePart('month') + '-' + datePart('day')
      if (start < today) return Response.json({ error: 'Дата начала отпуска не может быть в прошлом' }, { status: 400 })
      const overlap = await sql`SELECT id FROM messenger.company_requests
        WHERE requester_id=${session.user.id} AND request_type='leave_request'
        AND status IN ('pending','approved')
        AND payload->>'startDate' <= ${end} AND payload->>'endDate' >= ${start}
        LIMIT 1`
      if (overlap.length) return Response.json({ error: 'На эти даты уже есть заявка или одобренный отпуск' }, { status: 409 })
      payload = { ...payload, startDate: start, endDate: end, days, reason }
    }
    const encoded = JSON.stringify(payload).slice(0, 8000)
    const rows = await sql`INSERT INTO messenger.company_requests (requester_id, request_type, payload) VALUES (${session.user.id}, ${body.type}, ${encoded}::jsonb) RETURNING id::text AS id`
    return Response.json({ id: rows[0]?.id, status: 'pending' }, { status: 201 })
  } catch (error) {
    console.error('POST /api/company-requests failed', error)
    return Response.json({ error: 'Не удалось сохранить заявку' }, { status: 500 })
  }
}
