import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const database = () => neon(process.env.DATABASE_URL!)

async function ensureSystemChats(userId: string) {
  const sql = database()
  for (const [kind, title] of [['saved', 'Избранное'], ['agent', 'Agent']] as const) {
    const created = await sql`INSERT INTO messenger.chats (kind,title,created_by) VALUES (${kind},${title},${userId}) ON CONFLICT (created_by,kind) WHERE kind IN ('saved','agent') DO NOTHING RETURNING id::text AS id`
    const existing = created[0]?.id ? created[0].id : (await sql`SELECT id::text AS id FROM messenger.chats WHERE kind=${kind} AND created_by=${userId} LIMIT 1`)[0]?.id
    if (!existing) throw new Error('Не удалось создать системный чат')
    await sql`INSERT INTO messenger.chat_members (chat_id,user_id,role) VALUES (${existing}::uuid,${userId},'owner') ON CONFLICT DO NOTHING`
  }
}

export async function GET() {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const sql = database()
    await ensureSystemChats(session.user.id)
    await sql`WITH due AS (
        UPDATE messenger.scheduled_messages
        SET sent_message_id=gen_random_uuid()
        WHERE id IN (SELECT id FROM messenger.scheduled_messages WHERE sent_message_id IS NULL AND send_at<=now() ORDER BY send_at FOR UPDATE SKIP LOCKED LIMIT 50)
        RETURNING sent_message_id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id
      ), inserted AS (
        INSERT INTO messenger.messages(id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id)
        SELECT sent_message_id,chat_id,author_id,body,attachment,reply_to_id,silent,topic_id FROM due
        RETURNING id,chat_id
      ) SELECT count(*)::int AS delivered FROM inserted`
    const rows = await sql`
      SELECT c.id::text AS id,c.kind,c.description,CASE WHEN c.kind='personal' THEN op.avatar_url ELSE c.avatar_url END AS avatar_url,c.username,cm.pinned,cm.muted,cm.archived,
        other.last_read_at AS "peerLastReadAt",other.last_seen_at AS "peerLastSeenAt",other.privacy_settings AS "peerPrivacySettings",selfp.privacy_settings AS "ownPrivacySettings",
        (SELECT count(*)::int FROM messenger.chat_members x WHERE x.chat_id=c.id) AS members,
        other.id AS "personId",
        CASE WHEN c.kind='personal' THEN COALESCE(NULLIF(op.display_name,''),other.name,c.title) ELSE c.title END AS title,
        (SELECT count(*)::int FROM messenger.messages m WHERE m.chat_id=c.id AND m.created_at>COALESCE(cm.last_read_at,'epoch'::timestamptz) AND m.author_id<>${session.user.id} AND m.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM messenger.message_user_deletions mud WHERE mud.message_id=m.id AND mud.user_id=${session.user.id})) AS unread,
        (SELECT json_build_object('id',m.id::text,'authorId',m.author_id,'text',m.body,'time',to_char(m.created_at AT TIME ZONE 'UTC','HH24:MI'),'createdAt',m.created_at) FROM messenger.messages m WHERE m.chat_id=c.id AND m.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM messenger.message_user_deletions mud WHERE mud.message_id=m.id AND mud.user_id=${session.user.id}) ORDER BY m.created_at DESC LIMIT 1) AS last_message
      FROM messenger.chats c
      JOIN messenger.chat_members cm ON cm.chat_id=c.id AND cm.user_id=${session.user.id}
      LEFT JOIN LATERAL (SELECT u.id,u.name,x.last_read_at,p.last_seen_at,p.privacy_settings FROM messenger.chat_members x JOIN neon_auth."user" u ON u.id::text=x.user_id LEFT JOIN messenger.profiles p ON p.user_id=x.user_id WHERE x.chat_id=c.id AND x.user_id<>${session.user.id} LIMIT 1) other ON true
      LEFT JOIN messenger.profiles op ON op.user_id=other.id::text
      LEFT JOIN messenger.profiles selfp ON selfp.user_id=${session.user.id}
      WHERE c.kind IN ('personal','group','channel','saved','agent')
      ORDER BY CASE c.kind WHEN 'saved' THEN 0 WHEN 'agent' THEN 1 ELSE 2 END,cm.pinned DESC,c.updated_at DESC
    `
    const plusRows = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
    const hasPlus = plusRows.length > 0
    const canSeeLastSeen = (privacy: any, viewerId: string | null) => {
      if (!viewerId) return false
      const audiences = privacy?.audiences && typeof privacy.audiences === 'object' ? privacy.audiences : {}
      const mode = audiences.lastSeen
      if (mode === 'none' || privacy?.lastSeen === false) return false
      if (mode === 'selected') {
        const selected = privacy?.audienceUsers?.lastSeen
        return Array.isArray(selected) && selected.includes(viewerId)
      }
      return true
    }
    const visibleChats = rows.map((row: any) => {
      const allowed = row.kind === 'personal' &&
        canSeeLastSeen(row.peerPrivacySettings, session.user.id) &&
        (hasPlus || canSeeLastSeen(row.ownPrivacySettings, row.personId ? String(row.personId) : null))
      const { peerPrivacySettings: _peerPrivacySettings, ownPrivacySettings: _ownPrivacySettings, ...safeRow } = row
      const lastSeenMs = row.peerLastSeenAt ? new Date(row.peerLastSeenAt).getTime() : 0
      const hiddenPresenceLabel = lastSeenMs && Date.now() - lastSeenMs < 7 * 24 * 60 * 60 * 1000 ? 'был(а) недавно' : 'был(а) давно'
      return { ...safeRow, peerPresenceVisible: allowed, peerPresenceLabel: allowed ? null : hiddenPresenceLabel, peerLastSeenAt: allowed ? row.peerLastSeenAt : null, peerLastReadAt: allowed ? row.peerLastReadAt : null }
    })
    return Response.json({ chats: visibleChats })
  } catch (error) {
    console.error('GET /api/chats failed', error)
    return Response.json({ error: 'Не удалось загрузить чаты' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const { data: session } = await auth.getSession()
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json() as { kind?: unknown; memberIds?: unknown; title?: unknown; description?: unknown; avatarUrl?: unknown }
    const ids = Array.isArray(body.memberIds) ? [...new Set(body.memberIds.filter((v): v is string => typeof v==='string' && v.length>0 && v.length<100))] : []
    const sql=database()
    if (body.kind === 'group' || body.kind === 'channel') {
      const isGroup = body.kind === 'group'
      const plus = await sql`SELECT 1 FROM messenger.user_subscriptions WHERE user_id=${session.user.id} AND plan='plus' AND status IN ('active','grace') AND (expires_at IS NULL OR expires_at>now()) LIMIT 1`
      const maxCommunities = plus.length ? 1000 : 500
      const joinedCount = await sql`SELECT count(DISTINCT cm.chat_id)::int AS count
        FROM messenger.chat_members cm JOIN messenger.chats c ON c.id=cm.chat_id
        WHERE cm.user_id=${session.user.id} AND c.kind IN ('group','channel')`
      if (Number(joinedCount[0]?.count || 0) >= maxCommunities)
        return Response.json({ error: 'Требуется подписка', code: 'PLUS_REQUIRED', limit: maxCommunities }, { status: 403 })
      if ((isGroup && ids.length > 50) || (!isGroup && ids.length > 100)) {
        return Response.json({error:isGroup?'В группе может быть не более 50 выбранных участников':'В канале может быть не более 100 выбранных подписчиков'},{status:400})
      }
      if (ids.includes(session.user.id)) return Response.json({error:'Вы уже будете владельцем этого чата'},{status:400})
      if (ids.length) {
        const valid = await sql`SELECT id::text AS id FROM neon_auth."user" WHERE id::text = ANY(${ids}) AND COALESCE(banned,false)=false`
        if (valid.length !== ids.length) return Response.json({error:'Один или несколько участников не найдены'},{status:404})
      }
      const title = typeof body.title === 'string' ? body.title.trim().slice(0,80) : ''
      const description = typeof body.description === 'string' ? body.description.trim().slice(0,300) : ''
      const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : null
      if (avatarUrl && (!avatarUrl.startsWith('https://res.cloudinary.com/') || avatarUrl.length > 2000)) return Response.json({error:'Недопустимая ссылка на аватар'},{status:400})
      if (!isGroup && !title) return Response.json({error:'Укажите название канала'},{status:400})
      const kind = isGroup ? 'group' : 'channel'
      const created = await sql`INSERT INTO messenger.chats(kind,title,description,avatar_url,created_by) VALUES(${kind},${title || 'Новая группа'},${description},${avatarUrl},${session.user.id}) RETURNING id::text AS id`
      const chatId = created[0].id as string
      await sql`INSERT INTO messenger.chat_members(chat_id,user_id,role) VALUES(${chatId}::uuid,${session.user.id},'owner') ON CONFLICT DO NOTHING`
      for (const memberId of ids) await sql`INSERT INTO messenger.chat_members(chat_id,user_id,role) VALUES(${chatId}::uuid,${memberId},'member') ON CONFLICT DO NOTHING`
      return Response.json({id:chatId,existing:false,kind},{status:201})
    }
    if (body.kind!=='personal' || ids.length!==1) return Response.json({ error:'Выберите одного пользователя для личной переписки' },{status:400})
    const peerId=ids[0]
    if(peerId===session.user.id) return Response.json({error:'Для заметок используйте Избранное'},{status:400})
    const peer=await sql`SELECT id FROM neon_auth."user" WHERE id::text=${peerId} AND COALESCE(banned,false)=false LIMIT 1`
    if(!peer.length) return Response.json({error:'Пользователь не найден'},{status:404})
    const existing=await sql`SELECT c.id::text AS id FROM messenger.chats c WHERE c.kind='personal' AND EXISTS(SELECT 1 FROM messenger.chat_members a WHERE a.chat_id=c.id AND a.user_id=${session.user.id}) AND EXISTS(SELECT 1 FROM messenger.chat_members b WHERE b.chat_id=c.id AND b.user_id=${peerId}) AND (SELECT count(*) FROM messenger.chat_members x WHERE x.chat_id=c.id)=2 LIMIT 1`
    if(existing.length) return Response.json({id:existing[0].id,existing:true})
    const created=await sql`INSERT INTO messenger.chats(kind,title,created_by) VALUES('personal','Личная переписка',${session.user.id}) RETURNING id::text AS id`
    const chatId=created[0].id as string
    await sql`INSERT INTO messenger.chat_members(chat_id,user_id,role) VALUES(${chatId}::uuid,${session.user.id},'owner'),(${chatId}::uuid,${peerId},'member') ON CONFLICT DO NOTHING`
    return Response.json({id:chatId,existing:false},{status:201})
  } catch(error) {
    console.error('POST /api/chats failed',error)
    return Response.json({error:'Не удалось создать переписку'},{status:500})
  }
}
