import { neon } from '@neondatabase/serverless'
import { auth } from '@/lib/auth/server'

export const runtime = 'edge'
const db = () => neon(process.env.DATABASE_URL!)
const validId = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

async function member(chatId: string, userId: string) {
  return db()`SELECT role,can_invite,can_pin_messages,can_delete_messages,can_manage_members,can_post,can_announce FROM messenger.chat_members WHERE chat_id=${chatId}::uuid AND user_id=${userId} LIMIT 1`
}

export async function GET(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const access = await member(chatId, data.user.id)
    if (!access.length) return Response.json({ error: 'Чат не найден' }, { status: 404 })
    const sql = db()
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
    const settings = await sql`SELECT auto_delete_seconds FROM messenger.chat_settings WHERE chat_id=${chatId}::uuid AND user_id=${data.user.id} LIMIT 1`
    const ttl = Number(settings[0]?.auto_delete_seconds || 0)
    if (ttl > 0) await sql`INSERT INTO messenger.message_user_deletions(message_id,user_id)
      SELECT id,${data.user.id} FROM messenger.messages WHERE chat_id=${chatId}::uuid AND deleted_at IS NULL
      AND created_at < now() - (${ttl} * interval '1 second') ON CONFLICT DO NOTHING`
    const url = new URL(request.url)
    const action = url.searchParams.get('action') || 'search'
    if (action === 'permissions') {
      const owned = await sql`SELECT 1 FROM messenger.chats WHERE id=${chatId}::uuid AND created_by=${data.user.id} LIMIT 1`
      return Response.json({ canConfigurePollRewards: String(access[0].role) === 'owner' && owned.length > 0 })
    }
    if (action === 'scheduled') {
      const rows = await sql`SELECT id::text AS id,body AS text,send_at AS "sendAt",silent,topic_id::text AS "topicId",
        (SELECT title FROM messenger.chat_topics t WHERE t.id=messenger.scheduled_messages.topic_id) AS "topicTitle"
        FROM messenger.scheduled_messages
        WHERE chat_id=${chatId}::uuid AND author_id=${data.user.id} AND sent_message_id IS NULL
        ORDER BY send_at ASC LIMIT 100`
      return Response.json({ scheduled: rows })
    }
    if (action === 'search') {
      const q = (url.searchParams.get('q') || '').trim().slice(0, 120)
      const topicParam = url.searchParams.has('topicId') ? url.searchParams.get('topicId') || null : undefined
      if (topicParam && !validId(topicParam)) return Response.json({ error: 'Некорректная тема' }, { status: 400 })
      if (q.length < 2) return Response.json({ messages: [] })
      const rows = await sql`SELECT id::text AS id, author_id AS "authorId", body AS text, created_at AS "createdAt"
        FROM messenger.messages WHERE chat_id=${chatId}::uuid AND deleted_at IS NULL
          AND (${topicParam === undefined} OR topic_id IS NOT DISTINCT FROM ${topicParam}::uuid)
          AND body ILIKE ${'%' + q.replace(/[\\%_]/g, '\\$&') + '%'}
          AND NOT EXISTS (SELECT 1 FROM messenger.message_user_deletions d WHERE d.message_id=messenger.messages.id AND d.user_id=${data.user.id})
        ORDER BY created_at DESC LIMIT 50`
      return Response.json({ messages: rows })
    }
    if (action === 'shared') {
      const rows = await sql`SELECT id::text AS id,body AS text,attachment,created_at AS "createdAt"
        FROM messenger.messages WHERE chat_id=${chatId}::uuid AND deleted_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM messenger.message_user_deletions d WHERE d.message_id=messenger.messages.id AND d.user_id=${data.user.id})
          AND (attachment IS NOT NULL OR body ~* 'https?://')
        ORDER BY created_at DESC LIMIT 200`
      return Response.json({ items: rows })
    }
    if (action === 'topics') {
      const rows = await sql`SELECT id::text AS id,title,created_at AS "createdAt" FROM messenger.chat_topics WHERE chat_id=${chatId}::uuid ORDER BY created_at ASC`
      return Response.json({ topics: rows })
    }
    if (action === 'pins') {
      const rows = await sql`SELECT m.id::text AS id,m.body AS text,m.author_id AS "authorId",m.created_at AS "createdAt"
        FROM messenger.message_pins p JOIN messenger.messages m ON m.id=p.message_id
        WHERE p.chat_id=${chatId}::uuid AND m.deleted_at IS NULL ORDER BY p.pinned_at DESC LIMIT 100`
      return Response.json({ messages: rows })
    }
    if (action === 'saved') {
      const rows = await sql`SELECT m.id::text AS id,m.chat_id::text AS "chatId",m.body AS text,m.author_id AS "authorId",m.created_at AS "createdAt",m.attachment
        FROM messenger.saved_messages s JOIN messenger.messages m ON m.id=s.message_id
        WHERE s.user_id=${data.user.id} AND m.deleted_at IS NULL ORDER BY s.saved_at DESC LIMIT 100`
      return Response.json({ messages: rows })
    }
    if (action === 'settings') {
      const rows = await sql`SELECT auto_delete_seconds AS "autoDeleteSeconds",notifications,privacy,storage
        FROM messenger.chat_settings WHERE chat_id=${chatId}::uuid AND user_id=${data.user.id} LIMIT 1`
      return Response.json({ settings: rows[0] || { autoDeleteSeconds: 0, notifications: { messages: true, mentions: true, calls: true }, privacy: {}, storage: { autoDownloadImages: true, autoDownloadVideos: false, autoDownloadAudio: true } } })
    }
    return Response.json({ error: 'Неизвестный запрос' }, { status: 400 })
  } catch (error) {
    console.error('GET chat features failed', error)
    return Response.json({ error: 'Не удалось загрузить данные переписки' }, { status: 500 })
  }
}

export async function POST(request: Request, context: { params: Promise<{ chatId: string }> }) {
  const { data } = await auth.getSession()
  if (!data?.user) return Response.json({ error: 'Необходима авторизация' }, { status: 401 })
  const { chatId } = await context.params
  try {
    const access = await member(chatId, data.user.id)
    if (!access.length) return Response.json({ error: 'Чат не найден' }, { status: 404 })
    const body = await request.json() as Record<string, unknown>
    const action = body.action
    const sql = db()
    const topicId = body.topicId == null ? null : (validId(body.topicId) ? body.topicId : '')
    if (topicId === '') return Response.json({ error: 'Некорректная тема' }, { status: 400 })
    if (topicId) {
      const topic = await sql`SELECT 1 FROM messenger.chat_topics WHERE id=${topicId}::uuid AND chat_id=${chatId}::uuid LIMIT 1`
      if (!topic.length) return Response.json({ error: 'Тема не найдена в этой группе' }, { status: 400 })
    }

    if (action === 'pin' || action === 'unpin') {
      if (!validId(body.messageId)) return Response.json({ error: 'Некорректное сообщение' }, { status: 400 })
      const chat = await sql`SELECT kind FROM messenger.chats WHERE id=${chatId}::uuid LIMIT 1`
      if (['group','channel'].includes(String(chat[0]?.kind)) && !['owner','admin'].includes(String(access[0].role)) && access[0].can_pin_messages !== true) return Response.json({ error: 'Закреплять сообщения могут только администраторы' }, { status: 403 })
      const exists = await sql`SELECT 1 FROM messenger.messages WHERE id=${body.messageId}::uuid AND chat_id=${chatId}::uuid AND deleted_at IS NULL LIMIT 1`
      if (!exists.length) return Response.json({ error: 'Сообщение не найдено' }, { status: 404 })
      if (action === 'pin') await sql`INSERT INTO messenger.message_pins(message_id,chat_id,pinned_by) VALUES (${body.messageId}::uuid,${chatId}::uuid,${data.user.id}) ON CONFLICT(message_id) DO UPDATE SET pinned_by=EXCLUDED.pinned_by,pinned_at=now()`
      else await sql`DELETE FROM messenger.message_pins WHERE message_id=${body.messageId}::uuid AND chat_id=${chatId}::uuid`
      return Response.json({ ok: true, pinned: action === 'pin' })
    }

    if (action === 'save' || action === 'unsave') {
      if (!validId(body.messageId)) return Response.json({ error: 'Некорректное сообщение' }, { status: 400 })
      const exists = await sql`SELECT 1 FROM messenger.messages WHERE id=${body.messageId}::uuid AND chat_id=${chatId}::uuid AND deleted_at IS NULL LIMIT 1`
      if (!exists.length) return Response.json({ error: 'Сообщение не найдено' }, { status: 404 })
      if (action === 'save') await sql`INSERT INTO messenger.saved_messages(user_id,message_id) VALUES (${data.user.id},${body.messageId}::uuid) ON CONFLICT DO NOTHING`
      else await sql`DELETE FROM messenger.saved_messages WHERE user_id=${data.user.id} AND message_id=${body.messageId}::uuid`
      return Response.json({ ok: true, saved: action === 'save' })
    }

    if (action === 'forward') {
      if (!validId(body.messageId) || !validId(body.targetChatId)) return Response.json({ error: 'Выберите сообщение и чат назначения' }, { status: 400 })
      const target = await member(body.targetChatId as string, data.user.id)
      if (!target.length) return Response.json({ error: 'У вас нет доступа к чату назначения' }, { status: 403 })
      const original = await sql`SELECT body,attachment,author_id FROM messenger.messages WHERE id=${body.messageId}::uuid AND chat_id=${chatId}::uuid AND deleted_at IS NULL LIMIT 1`
      if (!original.length) return Response.json({ error: 'Исходное сообщение не найдено' }, { status: 404 })
      const rows = await sql`INSERT INTO messenger.messages(chat_id,author_id,body,attachment,forwarded_from,silent)
        VALUES (${body.targetChatId}::uuid,${data.user.id},${original[0].body},${original[0].attachment ? JSON.stringify(original[0].attachment) : null}::jsonb,${original[0].author_id},${body.silent === true})
        RETURNING id::text AS id,body AS text,created_at AS "createdAt"`
      return Response.json({ ok: true, message: rows[0] }, { status: 201 })
    }

    if (action === 'cancelSchedule') {
      if (!validId(body.scheduledId)) return Response.json({ error: 'Некорректное отложенное сообщение' }, { status: 400 })
      const removed = await sql`DELETE FROM messenger.scheduled_messages
        WHERE id=${body.scheduledId}::uuid AND chat_id=${chatId}::uuid
          AND author_id=${data.user.id} AND sent_message_id IS NULL
        RETURNING id::text AS id`
      if (!removed.length) return Response.json({ error: 'Сообщение уже отправлено или не найдено' }, { status: 404 })
      return Response.json({ ok: true, id: removed[0].id })
    }

    if (action === 'schedule') {
      const text = typeof body.text === 'string' ? body.text.trim().slice(0,4000) : ''
      const sendAt = typeof body.sendAt === 'string' ? new Date(body.sendAt) : null
      if (!text || !sendAt || !Number.isFinite(sendAt.getTime()) || sendAt.getTime() < Date.now()+60000 || sendAt.getTime() > Date.now()+365*86400000) return Response.json({ error: 'Укажите текст и время отправки минимум через минуту и не позднее года' }, { status: 400 })
      const rows = await sql`INSERT INTO messenger.scheduled_messages(chat_id,author_id,body,send_at,silent,topic_id)
        VALUES (${chatId}::uuid,${data.user.id},${text},${sendAt.toISOString()},${body.silent === true},${topicId}::uuid)
        RETURNING id::text AS id,send_at AS "sendAt",silent`
      return Response.json({ scheduled: rows[0] }, { status: 201 })
    }

    if (action === 'autoDelete') {
      const seconds = Number(body.seconds)
      if (![0,86400,604800,2592000].includes(seconds)) return Response.json({ error: 'Выберите 0, 1, 7 или 30 дней' }, { status: 400 })
      await sql`INSERT INTO messenger.chat_settings(chat_id,user_id,auto_delete_seconds) VALUES (${chatId}::uuid,${data.user.id},${seconds})
        ON CONFLICT(chat_id,user_id) DO UPDATE SET auto_delete_seconds=EXCLUDED.auto_delete_seconds,updated_at=now()`
      return Response.json({ ok: true, seconds })
    }

    if (action === 'announcement') {
      const role = String(access[0].role)
      if (!['owner','admin'].includes(role) && access[0].can_announce !== true) return Response.json({error:'Недостаточно прав для объявления'},{status:403})
      const text = typeof body.text === 'string' ? body.text.trim().slice(0,4000) : ''
      if (text.length < 2) return Response.json({error:'Текст объявления слишком короткий'},{status:400})
      const rows = await sql`INSERT INTO messenger.messages(chat_id,author_id,body,is_announcement,topic_id) VALUES(${chatId}::uuid,${data.user.id},${text},true,${topicId}::uuid) RETURNING id::text AS id,body AS text,created_at AS "createdAt"`
      return Response.json({ok:true,message:rows[0]},{status:201})
    }

    if (action === 'poll') {
      const question = typeof body.question === 'string' ? body.question.trim().slice(0,300) : ''
      const rawOptions = Array.isArray(body.options) ? body.options.map(x => String(x).trim().slice(0,100)) : []
      const options = rawOptions.filter(Boolean).slice(0,10)
      if (question.length < 2 || options.length < 2 || rawOptions.length > 10 || rawOptions.some((value) => !value)) return Response.json({ error: 'Укажите вопрос и от 2 до 10 непустых вариантов ответа' }, { status: 400 })
      const isQuiz = body.isQuiz === true
      const multipleAnswers = body.multipleAnswers === true && !isQuiz
      const correctOptionIndex = Number.isInteger(body.correctOptionIndex) ? Number(body.correctOptionIndex) : null
      if (isQuiz && (correctOptionIndex === null || correctOptionIndex < 0 || correctOptionIndex >= options.length)) return Response.json({ error: 'Для викторины выберите правильный ответ' }, { status: 400 })
      const closesAt = typeof body.closesAt === 'string' && body.closesAt ? new Date(body.closesAt) : null
      if (body.closesAt && (!closesAt || !Number.isFinite(closesAt.getTime()) || closesAt.getTime() <= Date.now() || closesAt.getTime() > Date.now()+365*86400000)) return Response.json({ error: 'Срок завершения должен быть в будущем и не дальше года' }, { status: 400 })
      const reward = body.reward && typeof body.reward === 'object' && !Array.isArray(body.reward) ? body.reward as Record<string, unknown> : {}
      const rewardCups = Math.max(0,Math.min(100000,Number.isInteger(reward.cups)?Number(reward.cups):0))
      const rewardPercent = Math.max(0,Math.min(100000,Number.isInteger(reward.percent)?Number(reward.percent):0))
      const rewardEmeralds = Math.max(0,Math.min(100000,Number.isInteger(reward.emeralds)?Number(reward.emeralds):0))
      const hasReward = rewardCups+rewardPercent+rewardEmeralds > 0
      const owned = await sql`SELECT 1 FROM messenger.chats WHERE id=${chatId}::uuid AND created_by=${data.user.id} LIMIT 1`
      const canConfigureRewards = String(access[0].role) === 'owner' && owned.length > 0
      if (hasReward && (!isQuiz || !canConfigureRewards)) return Response.json({ error: 'Награду может настроить только владелец чата и только для викторины' }, { status: 403 })
      const rows = await sql`INSERT INTO messenger.messages(chat_id,author_id,body,topic_id) VALUES (${chatId}::uuid,${data.user.id},${question},${topicId}::uuid) RETURNING id::text AS id`
      const poll = await sql`INSERT INTO messenger.polls(message_id,question,multiple_answers,is_quiz,correct_option_index,anonymous,closes_at,reward_cups,reward_percent,reward_emeralds)
        VALUES (${rows[0].id}::uuid,${question},${multipleAnswers},${isQuiz},${correctOptionIndex},${body.anonymous !== false},${closesAt?.toISOString() ?? null},${canConfigureRewards && isQuiz ? rewardCups : 0},${canConfigureRewards && isQuiz ? rewardPercent : 0},${canConfigureRewards && isQuiz ? rewardEmeralds : 0}) RETURNING id::text AS id`
      for (let i=0;i<options.length;i++) await sql`INSERT INTO messenger.poll_options(poll_id,option_index,label) VALUES (${poll[0].id}::uuid,${i},${options[i]})`
      return Response.json({ ok: true, messageId: rows[0].id, pollId: poll[0].id }, { status: 201 })
    }

    if (action === 'vote') {
      if (!validId(body.pollId) || !validId(body.optionId)) return Response.json({ error: 'Некорректный вариант ответа' }, { status: 400 })
      const poll = await sql`SELECT p.id,p.multiple_answers,p.is_quiz,p.correct_option_index,p.closes_at,p.reward_cups,p.reward_percent,p.reward_emeralds,m.author_id
        FROM messenger.polls p JOIN messenger.messages m ON m.id=p.message_id
        WHERE p.id=${body.pollId}::uuid AND m.chat_id=${chatId}::uuid AND m.deleted_at IS NULL LIMIT 1`
      if (!poll.length) return Response.json({ error: 'Опрос не найден' }, { status: 404 })
      if (poll[0].closes_at && new Date(poll[0].closes_at).getTime() <= Date.now()) return Response.json({ error: 'Срок голосования завершён' }, { status: 400 })
      const option = await sql`SELECT option_index FROM messenger.poll_options WHERE id=${body.optionId}::uuid AND poll_id=${body.pollId}::uuid LIMIT 1`
      if (!option.length) return Response.json({ error: 'Вариант не найден' }, { status: 404 })
      const alreadyVoted = await sql`SELECT 1 FROM messenger.poll_votes WHERE poll_id=${body.pollId}::uuid AND option_id=${body.optionId}::uuid AND user_id=${data.user.id} LIMIT 1`
      if (alreadyVoted.length) await sql`DELETE FROM messenger.poll_votes WHERE poll_id=${body.pollId}::uuid AND option_id=${body.optionId}::uuid AND user_id=${data.user.id}`
      else {
        if (!poll[0].multiple_answers) await sql`DELETE FROM messenger.poll_votes WHERE poll_id=${body.pollId}::uuid AND user_id=${data.user.id}`
        await sql`INSERT INTO messenger.poll_votes(poll_id,option_id,user_id) VALUES (${body.pollId}::uuid,${body.optionId}::uuid,${data.user.id}) ON CONFLICT DO NOTHING`
        const isCorrectQuizAnswer = poll[0].is_quiz === true && Number(option[0].option_index) === Number(poll[0].correct_option_index)
        const rewardCups = Number(poll[0].reward_cups || 0), rewardPercent = Number(poll[0].reward_percent || 0), rewardEmeralds = Number(poll[0].reward_emeralds || 0)
        if (isCorrectQuizAnswer && data.user.id !== poll[0].author_id && rewardCups+rewardPercent+rewardEmeralds > 0) {
          const claim = await sql`INSERT INTO messenger.poll_reward_claims(poll_id,user_id) VALUES (${body.pollId}::uuid,${data.user.id}) ON CONFLICT DO NOTHING RETURNING poll_id`
          if (claim.length) {
            await sql`INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent,emeralds)
              VALUES (${data.user.id},ARRAY['Разнорабочий'],0,${rewardCups},100+${rewardPercent},${rewardEmeralds})
              ON CONFLICT(user_id) DO UPDATE SET cups=messenger.company_employees.cups+EXCLUDED.cups,
              work_percent=messenger.company_employees.work_percent+${rewardPercent},emeralds=messenger.company_employees.emeralds+EXCLUDED.emeralds,updated_at=now()`
            await sql`INSERT INTO messenger.company_ledger(user_id,entry_type,cups_delta,percent_delta,note,created_by,emeralds_delta)
              VALUES (${data.user.id},'poll_quiz_reward',${rewardCups},${rewardPercent},'Награда за правильный ответ в викторине',${poll[0].author_id},${rewardEmeralds})`
          }
        }
      }
      return Response.json({ ok: true })
    }

    if (action === 'invite') {
      if (!['owner','admin'].includes(String(access[0].role)) && access[0].can_invite !== true) return Response.json({ error: 'Нет права создавать ссылки приглашения' }, { status: 403 })
      const token = crypto.randomUUID().replace(/-/g,'')
      const maxUses = Number.isInteger(body.maxUses) && Number(body.maxUses)>0 ? Math.min(500,Number(body.maxUses)) : null
      const expiresIn = Number(body.expiresInSeconds)
      const expiresAt = expiresIn > 0 ? new Date(Date.now()+Math.min(expiresIn,31536000)*1000).toISOString() : null
      const rows = await sql`INSERT INTO messenger.chat_invites(chat_id,token,created_by,max_uses,expires_at)
        VALUES (${chatId}::uuid,${token},${data.user.id},${maxUses},${expiresAt}) RETURNING token,expires_at AS "expiresAt",max_uses AS "maxUses"`
      return Response.json({ invite: rows[0] }, { status: 201 })
    }

    if (action === 'topic') {
      if (!['owner','admin'].includes(String(access[0].role))) return Response.json({ error: 'Создавать темы могут администраторы' }, { status: 403 })
      const title = typeof body.title === 'string' ? body.title.trim().slice(0,60) : ''
      if (title.length < 2) return Response.json({ error: 'Название темы слишком короткое' }, { status: 400 })
      const rows = await sql`INSERT INTO messenger.chat_topics(chat_id,title,created_by) VALUES (${chatId}::uuid,${title},${data.user.id}) ON CONFLICT(chat_id,title) DO NOTHING RETURNING id::text AS id,title`
      return Response.json({ topic: rows[0] || { title }, ok: true }, { status: 201 })
    }

    return Response.json({ error: 'Неизвестное действие' }, { status: 400 })
  } catch (error) {
    console.error('POST chat features failed', error)
    return Response.json({ error: 'Не удалось выполнить действие' }, { status: 500 })
  }
}
