import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'
import { gamesStores } from '@/lib/company/games-catalog'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

async function currentUser() {
  const { data } = await auth.getSession()
  return data?.user ?? null
}
async function isOwner(userId: string) {
  const rows = await db()`SELECT role FROM neon_auth."user" WHERE id::text=${userId} LIMIT 1`
  return rows[0]?.role === 'owner'
}

export async function GET() {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  if (!await isOwner(user.id)) return Response.json({ error: 'Доступ только владельцу' }, { status: 403 })
  try {
    const sql = db()
    await sql`DELETE FROM messenger.game_purchases WHERE expires_at <= now()`
    const purchases = await sql`
      SELECT p.id::text AS id, p.store_name AS "storeName", p.product_name AS "productName",
        p.price_emeralds AS "priceEmeralds", p.purchased_at AS "purchasedAt", p.expires_at AS "expiresAt",
        COALESCE(NULLIF(pr.display_name,''),u.name,'Сотрудник') AS "buyerName",
        u.email AS "buyerEmail"
      FROM messenger.game_purchases p
      JOIN neon_auth."user" u ON u.id::text=p.user_id
      LEFT JOIN messenger.profiles pr ON pr.user_id=p.user_id
      WHERE p.expires_at > now()
      ORDER BY p.purchased_at DESC
    `
    return Response.json({ purchases })
  } catch (error) {
    console.error('GET /api/games/purchases failed', error)
    return Response.json({ error: 'Не удалось загрузить покупки' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const user = await currentUser()
  if (!user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  try {
    const body = await request.json() as { storeId?: unknown; productId?: unknown }
    const storeId = typeof body.storeId === 'string' ? body.storeId : ''
    const productId = typeof body.productId === 'string' ? body.productId : ''
    const store = gamesStores.find((item) => item.id === storeId)
    if (!store || !productId) return Response.json({ error: 'Выберите магазин и товар' }, { status: 400 })
    const catalogStore = store.sharedCatalog ? gamesStores.find((item) => item.id === store.sharedCatalog) : store
    const product = catalogStore?.products.find((item) => item.id === productId)
    if (!product) return Response.json({ error: 'Товар не найден в выбранном магазине' }, { status: 404 })
    const sql = db()
    const owner = await isOwner(user.id)
    if (owner) {
      await sql`
        INSERT INTO messenger.game_purchases(user_id,store_id,store_name,product_id,product_name,price_emeralds)
        VALUES(${user.id},${store.id},${store.name},${product.id},${product.name},${product.price})
      `
      return Response.json({ ok: true, charged: 0, unlimited: true })
    }
    const result = await sql`
      WITH debited AS (
        UPDATE messenger.company_employees
        SET emeralds = COALESCE(emeralds,0) - ${product.price}, updated_at = now()
        WHERE user_id = ${user.id} AND COALESCE(emeralds,0) >= ${product.price}
        RETURNING user_id
      ), logged AS (
        INSERT INTO messenger.company_ledger(user_id,entry_type,emeralds_delta,note,created_by)
        SELECT user_id,'game_purchase',-${product.price},${'Первогорный Games · '+product.name},${user.id}
        FROM debited
        RETURNING id
      )
      INSERT INTO messenger.game_purchases(user_id,store_id,store_name,product_id,product_name,price_emeralds)
      SELECT user_id,${store.id},${store.name},${product.id},${product.name},${product.price}
      FROM debited
      RETURNING id::text AS id
    `
    if (!result.length) return Response.json({ error: 'Недостаточно изумрудов для покупки' }, { status: 409 })
    const balance = await sql`SELECT emeralds FROM messenger.company_employees WHERE user_id=${user.id}`
    return Response.json({ ok: true, charged: product.price, emeralds: Number(balance[0]?.emeralds || 0) }, { status: 201 })
  } catch (error) {
    console.error('POST /api/games/purchases failed', error)
    return Response.json({ error: 'Не удалось оформить покупку' }, { status: 500 })
  }
}
