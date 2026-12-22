import { randomBytes, randomUUID } from 'node:crypto'
import { ensure, PublicError } from './errors.mjs'
import { advance, validate } from './rules.mjs'
import { directory, presence, afterMeeting, remember } from './continuity.mjs'
import { speaker, stateOf } from '../src/world/engine.ts'

export async function circle(db, uid, p, generate) {
  if (p.action === 'list') return { rooms: await directory(db, uid) }
  const create = p.action === 'create'
  const code = create ? randomBytes(8).toString('hex') : p.code
  ensure(typeof code === 'string' && /^[a-f0-9]{16}$/.test(code), '请输入 16 位房间码。')
  const key = 'circle/' + code
  const read = () => db.getWithMetadata(key, { type: 'json' })
  const write = async (r, row) =>
    (await db.setJSON(key, r, row ? { onlyIfMatch: row.etag } : { onlyIfNew: true })).modified
  for (let i = 0; i < 5; i++) {
    const row = create ? null : await read()
    let r = row?.data
    if (create) {
      const s = validate(p.setup)
      const people = s.people
        .filter((x) => !x.player)
        .map(({ id, name, persona, role, guard, need, secret }) => ({
          id,
          name,
          persona,
          role,
          guard,
          need,
          secret,
        }))
      ensure(people.length <= 6)
      r = {
        permanent: true,
        members: [],
        world: { people, context: s.context, ties: [], log: [] },
      }
    }
    ensure(r && (r.permanent || r.expires > Date.now()), '房间不存在、已关闭或已过期。')
    const w = r.world
    let seat = r.members.indexOf(uid)
    if (seat < 0 && (create || p.action === 'join')) {
      ensure(r.members.length < 6, '六个真人座位已满。')
      ensure(
        typeof p.nick === 'string' && p.nick.trim().length > 0 && p.nick.length <= 16,
        '请填写房间昵称。',
      )
      ensure(!w.people.some((x) => x.name === p.nick.trim()), '昵称已占用，请换一个。')
      seat = r.members.push(uid) - 1
      w.people.push({ id: 'human' + seat, name: p.nick.trim(), player: true, role: '真人成员' })
    }
    ensure(seat >= 0, '请先加入房间。')
    const me = 'human' + seat
    const now = Date.now()
    const online = await presence(db, code, seat, p.typing === true, p.action === 'away')
    if (p.action === 'away') return {}
    const upgrading = !r.permanent
    if (upgrading) {
      r.permanent = true
      delete r.expires
      for (const beat of w.log) remember(w, beat)
    }
    const view = ({ world, members, until, resting, epoch, automatic }) => ({
      me,
      code,
      epoch: epoch || 0,
      automatic:
        automatic?.until > Date.now()
          ? {
              owner: automatic.owner,
              left: automatic.left,
              delay: Math.max(0, automatic.due - Date.now()),
            }
          : null,
      resting: !!resting,
      meeting: stateOf(world).meeting,
      active: Object.entries(online)
        .filter(([, v]) => now - v.at < 17000)
        .map(([k]) => 'human' + k),
      typing: Object.entries(online)
        .filter(([, v]) => v.typing && now - v.at < 9000)
        .map(([k]) => 'human' + k),
      speaking: until > Date.now() ? speaker(world).id : null,
      size: members.length,
      thinking: until > Date.now(),
      context: stateOf(world).context,
      opening: world.context,
      people: world.people.map(({ id, name, player }) => ({ id, name, player })),
      log: (p.action === 'read' && p.incremental && Number.isSafeInteger(p.rev) && p.rev >= 0
        ? world.log.slice(p.rev)
        : world.log
      ).map(({ id, who, to, recipients, body, model, time, impact, note, kind, after }) => ({
        kind,
        after,
        id,
        who,
        to,
        recipients,
        note,
        body,
        model,
        time,
        impact,
      })),
    })
    if (p.action === 'read' && !upgrading) return view(r)
    if (p.action === 'close') {
      ensure(seat === 0, '只有房主可以结束房间。')
      if (await write({ expires: 0 }, row)) {
        await Promise.all(r.members.map((member) => directory(db, member, { code }, true)))
        return {}
      }
      continue
    }
    const stop = () => {
      delete r.lease
      delete r.until
      delete r.automatic
      r.epoch = (r.epoch || 0) + 1
    }
    if (p.action === 'interrupt') stop()
    else if (p.action === 'rest' || p.action === 'resume') {
      ensure(seat === 0, '只有房主可以安排聚会。')
      ensure(p.rev === w.log.length, '现场已更新，请刷新。')
      stop()
      if (p.action === 'rest') {
        ensure(!r.resting)
        afterMeeting(w)
        r.resting = true
      } else {
        ensure(r.resting)
        advance(w, 'meet', { context: p.topic })
        w.log.at(-1).time = Date.now()
        r.resting = false
      }
    } else if (p.action === 'auto') {
      ensure(
        !r.resting && !(r.until > now) && !(r.automatic?.until > now) && p.rev === w.log.length,
        '现场已更新，请稍后重试。',
      )
      stop()
      r.automatic = { owner: me, left: 3, due: now + 4000, until: now + 60000 }
    } else if (p.action === 'say' || p.action === 'next') {
      ensure(!r.resting, '本次聚会已散场。')
      if (p.action === 'say') {
        stop()
        advance(w, 'say', {
          seat: me,
          to: p.to,
          recipients: p.recipients,
          kind: 'speech',
          body: p.body,
        })
        w.log.at(-1).time = Date.now()
        remember(w, w.log.at(-1))
      } else {
        ensure(!(r.until > now), 'AI 正在接话。')
        ensure((!p.auto && p.epoch === undefined) || p.epoch === (r.epoch || 0), '已暂停接话。')
        if (p.auto) {
          ensure(
            r.automatic?.owner === me && r.automatic.until > now && r.automatic.due <= now,
            '本轮自动接话已暂停。',
          )
          if (Object.values(online).some((v) => v.typing && now - v.at < 9000)) {
            stop()
            if (await write(r, row)) return view(r)
            continue
          }
        } else delete r.automatic
        ensure(p.rev === w.log.length, '现场已有新发言，请刷新后再试。')
        const lease = randomUUID()
        r.lease = lease
        r.until = Date.now() + 35000
        if (!(await write(r, row))) continue
        let beat, fail
        try {
          beat = await generate(w)
        } catch (e) {
          fail = e
        }
        for (let j = 0; j < 5; j++) {
          const latest = await read(),
            state = latest?.data
          ensure(state?.permanent, '房间已关闭。')
          if (state.lease !== lease || state.until <= Date.now()) return view(state)
          delete state.lease
          delete state.until
          if (beat) {
            state.world.log.push({ ...beat, time: Date.now() })
            remember(state.world, beat)
          }
          if (!beat || !state.automatic || --state.automatic.left === 0) delete state.automatic
          else {
            state.automatic.due = Date.now() + 5000
            state.automatic.until = Date.now() + 60000
          }
          if (await write(state, latest)) {
            if (fail) throw fail
            return view(state)
          }
        }
        throw new PublicError('同步失败，请稍后刷新。')
      }
    } else ensure(create || p.action === 'join' || p.action === 'read')
    if (await write(r, row)) {
      if (create || p.action === 'join' || p.action === 'read')
        await directory(db, uid, {
          code,
          topic: w.context.slice(0, 80),
          nick: w.people.find((x) => x.id === me).name,
          host: seat === 0,
        })
      return view(r)
    }
    ensure(!create)
  }
  throw new PublicError('房间繁忙，请重试。')
}
