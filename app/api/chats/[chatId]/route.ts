import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)

export async function GET(_request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const sql = db()
    const access = await sql`SELECT c.id::text,c.kind,c.title,c.description,c.avatar_url,c.username,cm.role,cm.can_change_info,cm.can_invite,cm.can_manage_members
      FROM messenger.chats c JOIN messenger.chat_members cm ON cm.chat_id=c.id AND cm.user_id=${data.user.id}
      WHERE c.id=${chatId}::uuid AND c.kind IN ('group','channel') LIMIT 1`
    if (!access.length) return Response.json({ error: 'Группа или канал не найдены' }, { status: 404 })
    const members = await sql`SELECT cm.user_id,cm.role,cm.can_change_info,cm.can_invite,cm.can_delete_messages,cm.can_pin_messages,cm.can_manage_members,cm.can_post,cm.can_announce,
      COALESCE(p.display_name,u.name,'Участник') AS name,p.avatar_url
      FROM messenger.chat_members cm JOIN neon_auth."user" u ON u.id::text=cm.user_id
      LEFT JOIN messenger.profiles p ON p.user_id=cm.user_id
      WHERE cm.chat_id=${chatId}::uuid ORDER BY CASE cm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,name`
    return Response.json({ chat: access[0], members })
  } catch (error) {
    console.error('GET /api/chats/[chatId] failed', error)
    return Response.json({ error: 'Не удалось загрузить профиль группы' }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const body = await request.json() as Record<string, unknown>
    const sql = db()
    const member = await sql`SELECT role,can_change_info FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${data.user.id} LIMIT 1`
    if (!member.length) return Response.json({ error: 'Нет доступа к этой группе' }, { status: 403 })
    if (typeof body.memberId === 'string') {
      if (member[0].role !== 'owner') return Response.json({ error: 'Только владелец может менять права участников' }, { status: 403 })
      const target = await sql`SELECT role FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${body.memberId} LIMIT 1`
      if (!target.length || target[0].role === 'owner') return Response.json({ error: 'Нельзя изменить права владельца или неизвестного участника' }, { status: 400 })
      if (body.role === 'admin' || body.role === 'member') {
        await sql`UPDATE messenger.chat_members SET role=${body.role} WHERE chat_id=${chatId}::uuid AND user_id=${body.memberId}`
        return Response.json({ ok: true, role: body.role })
      }
      const canChange = typeof body.canChangeInfo === 'boolean' ? body.canChangeInfo : null
      const canInvite = typeof body.canInvite === 'boolean' ? body.canInvite : null
      const canDelete = typeof body.canDeleteMessages === 'boolean' ? body.canDeleteMessages : null
      const canPin = typeof body.canPinMessages === 'boolean' ? body.canPinMessages : null
      const canManage = typeof body.canManageMembers === 'boolean' ? body.canManageMembers : null
      const canPost = typeof body.canPost === 'boolean' ? body.canPost : null
      const canAnnounce = typeof body.canAnnounce === 'boolean' ? body.canAnnounce : null
      await sql`UPDATE messenger.chat_members SET can_change_info=COALESCE(${canChange},can_change_info),can_invite=COALESCE(${canInvite},can_invite),
        can_delete_messages=COALESCE(${canDelete},can_delete_messages),can_pin_messages=COALESCE(${canPin},can_pin_messages),
        can_manage_members=COALESCE(${canManage},can_manage_members),can_post=COALESCE(${canPost},can_post),can_announce=COALESCE(${canAnnounce},can_announce)
        WHERE chat_id=${chatId}::uuid AND user_id=${body.memberId}`
      return Response.json({ ok: true })
    }
    if (member[0].role !== 'owner' && member[0].can_change_info !== true) return Response.json({ error: 'Недостаточно прав для изменения информации' }, { status: 403 })
    const title = typeof body.title === 'string' ? body.title.trim().slice(0,80) : undefined
    const description = typeof body.description === 'string' ? body.description.trim().slice(0,300) : undefined
    const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : undefined
    const username = typeof body.username === 'string' ? body.username.trim().replace(/^@/,'').toLowerCase() : undefined
    if (title !== undefined && title.length < 1) return Response.json({ error: 'Название не может быть пустым' }, { status: 400 })
    if (username && !/^[a-z0-9_]{4,32}$/.test(username)) return Response.json({ error: 'Юзернейм: 4–32 символа, латиница, цифры и _' }, { status: 400 })
    if (username) {
      const currentChat = await sql`SELECT username FROM messenger.chats WHERE id=${chatId}::uuid AND created_by=${data.user.id} LIMIT 1`
      if (currentChat.length && !currentChat[0].username) {
        const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${data.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
        const maxLinks = plus.length ? 20 : 10
        const chatLinks = await sql`SELECT count(*)::int AS count FROM messenger.chats WHERE created_by=${data.user.id} AND username IS NOT NULL AND username<>''`
        const profileLink = await sql`SELECT 1 FROM messenger.profiles WHERE user_id=${data.user.id} AND username IS NOT NULL AND username<>'' LIMIT 1`
        if (Number(chatLinks[0]?.count || 0) + profileLink.length >= maxLinks)
          return Response.json({ error: `Лимит публичных ссылок достигнут: ${maxLinks}. PLUS открывает до 20.`, limit: maxLinks }, { status: 403 })
      }
    }
    if (avatarUrl && (!avatarUrl.startsWith('https://res.cloudinary.com/') || avatarUrl.length > 2000)) return Response.json({ error: 'Недопустимая ссылка на аватар' }, { status: 400 })
    const rows = await sql`UPDATE messenger.chats SET
      title=COALESCE(${title ?? null},title),
      description=COALESCE(${description ?? null},description),
      avatar_url=COALESCE(${avatarUrl ?? null},avatar_url),
      username=COALESCE(${username ?? null},username),
      updated_at=now()
      WHERE id=${chatId}::uuid RETURNING id::text,title,description,avatar_url,username`
    return Response.json({ chat: rows[0] })
  } catch (error) {
    console.error('PATCH /api/chats/[chatId] failed', error)
    return Response.json({ error: 'Не удалось сохранить профиль группы' }, { status: 500 })
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const body = await request.json() as { userId?: unknown }
    const targetId = typeof body.userId === 'string' ? body.userId : ''
    if (!targetId || targetId === data.user.id) return Response.json({ error: 'Выберите другого участника' }, { status: 400 })
    const sql = db()
    const actor = await sql`SELECT role,can_manage_members FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${data.user.id} LIMIT 1`
    if (!actor.length) return Response.json({ error: 'Нет доступа к группе' }, { status: 403 })
    const target = await sql`SELECT role FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${targetId} LIMIT 1`
    if (!target.length || target[0].role === 'owner') return Response.json({ error: 'Нельзя удалить владельца или неизвестного участника' }, { status: 400 })
    const canManage = actor[0].role === 'owner' || (actor[0].role === 'admin' && actor[0].can_manage_members === true)
    if (!canManage || (actor[0].role === 'admin' && target[0].role === 'admin')) return Response.json({ error: 'Недостаточно прав для удаления участника' }, { status: 403 })
    await sql`DELETE FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${targetId}`
    return Response.json({ ok: true })
  } catch (error) {
    console.error('DELETE group member failed', error)
    return Response.json({ error: 'Не удалось удалить участника' }, { status: 500 })
  }
}
