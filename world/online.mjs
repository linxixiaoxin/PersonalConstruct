import { circle } from './circle.mjs'
import { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { ensure, PublicError } from './errors.mjs'
import { ensemble } from './ensemble.mjs'
import { advance, validate, demo, describe, stage } from './rules.mjs'
import { socialBeat } from './encounter.mjs'
import { choices, respond } from './providers.mjs'
import { specimen } from './experiment.mjs'
import { propose, acceptProposal } from './live-api.mjs'
const hash = (x) => createHash('sha256').update(x).digest('hex')
const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, { N: 32768, maxmem: 67108864 })
const conflict = '另一页面更新了存档，请刷新后重试。'
async function consume(db, key, period, max) {
  const slot = Math.floor(Date.now() / period)
  const row = await db.getWithMetadata(key, { type: 'json' })
  const used = row?.data.slot === slot ? row.data.used : 0
  ensure(used < max, '操作过于频繁或已达本期上限，请稍后再试。')
  const result = await db.setJSON(
    key,
    { slot, used: used + 1 },
    row ? { onlyIfMatch: row.etag } : { onlyIfNew: true },
  )
  ensure(result.modified, '操作过快，请稍后再试。')
}
export async function game(req, db, ip, env = process.env, fetcher = fetch) {
  const url = new URL(req.url)
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
  const send = (data, status = 200) => Response.json(data, { status, headers })
  if (
    req.method !== 'POST' ||
    req.headers.get('origin') !== url.origin ||
    req.headers.get('content-type') !== 'application/json'
  )
    return send({ error: '请在本站操作。' }, 403)
  const cookie = url.protocol === 'https:' ? '__Host-game' : 'game'
  const setCookie = (v, age) =>
    (headers['Set-Cookie'] =
      cookie +
      '=' +
      v +
      '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
      age +
      (url.protocol === 'https:' ? '; Secure' : ''))
  try {
    const raw = await req.text()
    ensure(raw.length < 180000, '请求太长。')
    const p = JSON.parse(raw),
      op = url.pathname.split('/').pop()
    const login = ['register', 'signin'].includes(op)
    const token =
      req.headers
        .get('cookie')
        ?.split(/; */)
        .find((x) => x.startsWith(cookie + '='))
        ?.slice(cookie.length + 1) || ''
    const [owner, secret] = token.split('.')
    if (!login && !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(token)) return send({ guest: true })
    if (login) {
      await consume(db, 'auth/' + hash(ip), 600000, 25)
      ensure(
        typeof p.name === 'string' && /^[\p{L}\p{N}_-]{2,20}$/u.test(p.name),
        '用户名需为 2–20 个汉字、字母、数字、短横线或下划线。',
      )
      ensure(
        typeof p.password === 'string' && p.password.length >= 10 && p.password.length <= 128,
        '密码长度为 10–128 位。',
      )
    }
    const uid = login ? hash(p.name.normalize('NFKC').toLowerCase()) : owner
    const key = 'players/' + uid
    const row = await db.getWithMetadata(key, { type: 'json' })
    let u = row?.data
    const persist = async () => {
      ensure(Buffer.byteLength(JSON.stringify(u)) < 8000000, '存档空间已满。')
      const result = await db.setJSON(key, u, row ? { onlyIfMatch: row.etag } : { onlyIfNew: true })
      ensure(result.modified, conflict)
    }
    const now = Date.now()
    if (login) {
      const salt = u?.salt || randomBytes(16).toString('hex')
      const digest = await derive(p.password, salt)
      if (op === 'register') {
        ensure(!u, '该用户名已被使用。')
        u = {
          name: p.name,
          salt,
          digest: digest.toString('hex'),
          created: now,
          sessions: [],
          worlds: [],
          story: { path: '', at: 0, routes: [], rev: 0 },
        }
      } else
        ensure(u && timingSafeEqual(Buffer.from(u.digest, 'hex'), digest), '用户名或密码错误。')
      const value = randomBytes(32).toString('hex')
      u.sessions = [
        ...u.sessions.filter((s) => s.until > now).slice(-4),
        { hash: hash(value), until: now + 2592000000 },
      ]
      await persist()
      setCookie(uid + '.' + value, 2592000)
      return send({ ok: true })
    }
    const session = u?.sessions.find((s) => s.hash === hash(secret) && s.until > now)
    if (!session || (p.identity && p.identity !== u.name)) return send({ guest: true })
    if (op === 'signout') {
      u.sessions = u.sessions.filter((s) => s !== session)
      await persist()
      setCookie('', 0)
      return send({ ok: true })
    }
    const models = choices(env)
    const accounts = ['me', 'pal'].map((id) => ({
      id,
      label: '站点模型',
      signed: true,
      enabled: models.length > 0,
    }))
    const saves = () => u.worlds.map(describe).sort((a, b) => b.updated - a.updated)
    if (op === 'status')
      return send({
        player: { name: u.name, created: u.created, story: u.story },
        saves: saves(),
        accounts,
      })
    if (op === 'models') return send({ models })
    const generate = async (w) => {
      ensure(
        models.some((m) => m.id === p.model),
        '型号未启用，请重新选择。',
      )
      await consume(db, 'minute/' + uid, 60000, 10)
      await consume(db, 'daily/' + uid, 86400000, Number(env.GAME_USER_LIMIT || 30))
      await consume(db, 'total', 86400000, Number(env.GAME_SITE_LIMIT || 300))

      return respond(
        w,
        env,
        fetcher,
        p.model,
        op === 'propose' || (op === 'experiment' && p.task === 'line'),
        ['propose', 'night', 'experiment'].includes(op) ? req.signal : undefined,
        op === 'night' || (op === 'experiment' && p.task === 'night'),
        op === 'experiment' && p.task === 'judge',
      )
    }
    if (op === 'experiment') {
      ensure(['line', 'night', 'judge'].includes(p.task))
      return send({ result: await generate(specimen(p)) })
    }
    if (op === 'circle') {
      if (p.action === 'create') await consume(db, 'tables/' + uid, 3600000, 12)
      return send(await circle(db, uid, p, generate))
    }
    if (op === 'ensemble') {
      if (p.action === 'create') await consume(db, 'tables/' + uid, 3600000, 12)
      return send(await ensemble(db, uid, p, now))
    }
    if (op === 'story') {
      const { path, at, routes, rev } = p
      const valid = (x) => typeof x === 'string' && /^[012]{0,12}$/.test(x)
      ensure(rev === u.story.rev, conflict)
      ensure(
        valid(path) &&
          Number.isInteger(at) &&
          at >= 0 &&
          at <= path.length &&
          Array.isArray(routes) &&
          routes.length <= 1500 &&
          routes.every(valid),
      )
      u.story = { path, at, routes, rev: rev + 1, updated: now }
      await persist()
      return send({ ok: true })
    }
    let w = u.worlds.find((x) => x.id === p.id)
    if (op === 'create') {
      if (p.demo && u.worlds.length) return send({ world: u.worlds[0], accounts })
      ensure(u.worlds.length < 60, '最多保留 60 个世界。')
      w = { ...validate(p.setup), id: randomUUID(), log: [] }
      if (p.demo) demo(w)
      u.worlds.push(w)
    } else {
      ensure(w, '没有找到这个存档。')
      if (op === 'get') return send({ world: w, accounts })
      ensure(w.log.length === p.rev, conflict)
      stage(w, p)
      if (op === 'propose' || op === 'accept-turn') {
        ensure(w.people.some((x) => x.player && x.id === p.seat))
        const slot = 'draft/' + uid + '/' + w.id
        if (op === 'propose') {
          const beat = await generate(w)
          if (req.signal.aborted) return send({ cancelled: true })
          const previous = await db.getWithMetadata(slot, { type: 'json' })
          ensure(!previous || previous.data.started <= now, conflict)
          const written = await db.setJSON(
            slot,
            { ...propose(w, beat, p.seat), started: now },
            previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true },
          )
          ensure(written.modified, conflict)
          return send({ ticket: beat.id })
        }
        const pending = await db.getWithMetadata(slot, { type: 'json' })
        acceptProposal(w, p, pending?.data)
      } else if (op === 'night') {
        ensure(w.people.some((x) => x.player && x.id === p.seat))
        const night = await generate(w)
        ensure(!req.signal.aborted, '生成已中止。')
        advance(w, 'meet', p, night)
      } else if (op === 'next') {
        w.log.push(socialBeat(w, await generate(w)))
      } else {
        w = advance(w, op, p)
        if (op === 'fork') {
          ensure(u.worlds.length < 60, '最多保留 60 个世界。')
          u.worlds.push(w)
        }
      }
      if (op !== 'fork') w.log.at(-1).time = Date.now()
    }
    w.updated = Date.now()
    await persist()
    if ((op === 'listen' || op === 'accept-turn') && p.incremental === true)
      return send({ append: { beat: w.log.at(-1), updated: w.updated } })
    return send({ world: w, accounts })
  } catch (e) {
    return send(
      { error: e instanceof PublicError ? e.message : '保存或请求失败，请检查网络后刷新重试。' },
      400,
    )
  }
}
