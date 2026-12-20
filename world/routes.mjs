import { randomUUID, randomBytes, createHash } from 'node:crypto'
import { join } from 'node:path'
import { mkdirSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { createAuth, atomic, ensure, PublicError } from './auth.mjs'
import { stateOf, change, parseReply, promptFor } from '../src/world/engine.ts'

const guid = (s) => typeof s === 'string' && /^[a-f0-9-]{36}$/.test(s)
function checkText(s, max = 600, required = false) {
  ensure(
    typeof s === 'string' && s.length <= max && (!required || s.trim()),
    '请检查必填内容及字数。',
  )
  return s.trim()
}
function validate(s) {
  checkText(s.title, 45, true)
  checkText(s.context, 1200, true)
  checkText(s.source, 80)
  ensure(Array.isArray(s.people) && s.people.length <= 11)
  const ids = new Set(),
    names = new Set()
  for (const p of s.people) {
    ensure(['me', 'pal', ...'LHCGQDXZT'].includes(p.id) && !ids.has(p.id))
    ensure(!!p.player === ['me', 'pal'].includes(p.id))
    const name = checkText(p.name, 18, true)
    ensure(!names.has(name), '请给每位成员不同的名字。')
    ids.add(p.id)
    names.add(name)
    for (const key of ['role', 'persona', 'need', 'guard', 'secret']) checkText(p[key])
  }
  ensure(ids.has('me') && s.people.filter((p) => !p.player).length >= 2, '请至少选择两位模拟成员。')
  ensure(Array.isArray(s.ties) && s.ties.length <= 110)
  for (const t of s.ties) {
    ensure(ids.has(t.from) && ids.has(t.to) && t.from !== t.to)
    checkText(t.view)
    ensure(
      Array.isArray(t.scores) &&
        t.scores.length === 4 &&
        t.scores.every((x) => Number.isInteger(x) && x >= 0 && x <= 100),
    )
  }
  return {
    title: s.title.trim(),
    context: s.context.trim(),
    source: s.source,
    people: s.people,
    ties: s.ties,
  }
}
function demo(w) {
  ensure(['Z', 'X', 'L'].every((id) => w.people.some((p) => p.id === id)))
  const first = {
    who: 'Z',
    to: '*',
    gaze: 'X',
    body: '每次轮到我，大家就突然很安静。我有点想知道，你们在等什么？',
    notice: '我一开口，屋里就静了。',
    note: '我怕大家只是在礼貌地等我说完。',
    wish: '想听到一点真实的反应。',
  }
  const second = {
    who: 'L',
    to: 'Z',
    gaze: 'Z',
    body: '我刚才差点就接话了，又怕打断你。',
    notice: '她看向了许不知。',
    note: '原来我忍住不说，也会让她难受。',
    wish: '我希望她知道我在听。',
    impact: change(w, 'L', 'Z', [2, 3, -1, 4], '她愿意直接问我们，我才知道沉默给她的感觉。'),
  }
  const third = {
    who: 'X',
    to: 'L',
    gaze: 'Z',
    body: '我跟你正好相反。我怕一开口，就得说点特别有用的话。',
    notice: '蓝妈妈说自己怕打断人。',
    note: '我也有点紧张，终于有人先说了。',
    wish: '能不能说一句没什么用的话？',
    impact: change(w, 'X', 'L', [4, 2, -3, 1], '她先说出顾虑，我也敢承认自己的紧张。'),
  }
  const fourth = {
    who: 'Z',
    to: 'X',
    gaze: 'X',
    body: '你刚刚这句就够了。刚才我还以为，你是不想听我说。',
    notice: '他刚才也怕说错。',
    note: '我好像把他的为难当成了拒绝。',
    wish: '想靠近一点，听听其他人的感觉。',
    impact: change(w, 'Z', 'X', [4, 3, -4, 5], '听到他也会为难，我对刚才的沉默有了另一种理解。'),
  }
  for (const item of [first, second, third, fourth])
    w.log.push({
      ...item,
      kind: 'speech',
      id: randomUUID(),
      sample: true,
      recall: w.log.at(-1)?.id,
    })
}
const describe = (w) => ({
  id: w.id,
  title: w.title,
  origin: w.origin,
  updated: w.updated,
  count: w.log.length,
  meetings: stateOf(w).meeting,
})
const readable = (e) =>
  e instanceof PublicError ? e.message : '操作未完成。请检查本机服务、网络连接和授权状态。'
export function createWorldRoute(folder, fetcher = fetch) {
  const auth = createAuth(folder, fetcher),
    jobs = new Map()
  const stop = (owner) => {
    jobs.get(owner)?.abort()
    jobs.delete(owner)
  }
  return async function route(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    function send(value, status = 200) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(value))
    }
    const base = 'http://127.0.0.1:' + req.socket.localPort
    if (
      req.headers.host !== base.slice(7) ||
      !['127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    )
      return send({ error: '个人世界仅在本机 127.0.0.1 开放。' }, 403)
    let session = req.headers.cookie?.match(/(?:^|; *)circle_user=([a-f0-9]{64})(?:;|$)/)?.[1]
    const url = new URL(req.url, base)
    if (url.origin !== base) return send({}, 403)
    if (!session) {
      if (url.pathname !== '/world/status')
        return send({ error: '请刷新页面，重新打开本机世界。' }, 401)
      session = randomBytes(32).toString('hex')
      res.setHeader(
        'Set-Cookie',
        'circle_user=' + session + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000',
      )
    }
    const owner = createHash('sha256').update(session).digest('hex')
    if (req.method === 'GET' && url.pathname === '/auth/callback') {
      const q = new URLSearchParams({ world: 'settings' })
      try {
        const { seat, id } = await auth.complete(url, owner)
        q.set('seat', seat)
        q.set('account', id)
      } catch (e) {
        q.set('issue', readable(e))
      }
      res.writeHead(303, { Location: '/#' + q })
      return res.end()
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== base ||
      req.headers['content-type'] !== 'application/json'
    )
      return send({ error: '只接受本机网页操作。' }, 403)
    try {
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        ensure(raw.length <= 220000, '设定内容过长。')
      }
      const p = JSON.parse(raw),
        op = url.pathname.slice(7)
      const dir = join(folder, owner)
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      const open = (id) => {
        ensure(guid(id) && existsSync(join(dir, id + '.json')), '没有找到这个存档。')
        return JSON.parse(readFileSync(join(dir, id + '.json'), 'utf8'))
      }
      const saves = () =>
        readdirSync(dir)
          .filter((x) => x.endsWith('.json') && guid(x.slice(0, -5)))
          .map((x) => describe(open(x.slice(0, -5))))
          .sort((a, b) => b.updated - a.updated)
      const list = () => auth.list(owner)
      const save = (w) => {
        w.updated = Date.now()
        atomic(join(dir, w.id + '.json'), JSON.stringify(w))
        return send({ world: w, accounts: list() })
      }
      if (op === 'status') return send({ saves: saves(), accounts: list() })
      if (op === 'login') {
        ensure(['pal', 'me'].includes(p.seat))
        stop(owner)
        return send({ url: auth.begin(owner, p.account, base, p.seat) })
      }
      if (op === 'models') return send({ models: await auth.models(owner, p.account) })
      if (op === 'logout') {
        stop(owner)
        const result = await auth.logout(owner, p.account)
        return send({ ...result, accounts: list() })
      }
      if (op === 'cancel') {
        stop(owner)
        return send({})
      }
      if (op === 'create') {
        stop(owner)
        if (p.demo && saves().length) return send({ world: open(saves()[0].id), accounts: list() })
        const world = { ...validate(p.setup), id: randomUUID(), log: [] }
        if (p.demo) demo(world)
        return save(world)
      }
      const w = open(p.id)
      if (op === 'get') return send({ world: w, accounts: list() })
      ensure(p.rev === w.log.length, '另一页已经更新了现场，请重新载入。')
      if (op === 'next') {
        ensure(!jobs.has(owner), '已有成员正在回应。')
        const seats = w.people.filter((x) => x.player).map((x) => x.id)
        ensure(
          seats.includes(p.seat) &&
            seats.every((k) => list().some((a) => a.enabled && a.id === p.accounts?.[k])),
          '请先为每个玩家座位登录并授权 ChatGPT。',
        )
        if (seats.length === 2)
          ensure(
            auth.distinct(owner, p.accounts.me, p.accounts.pal),
            '同屏双人需要两个不同的 ChatGPT 账号。',
          )
        const controller = new AbortController()
        jobs.set(owner, controller)
        const timer = setTimeout(() => controller.abort(), 85000)
        res.once('close', () => controller.abort())
        try {
          const raw = await auth.reply(
            owner,
            p.accounts[p.seat],
            p.model,
            promptFor(w),
            controller.signal,
          )
          ensure(
            !controller.signal.aborted &&
              jobs.get(owner) === controller &&
              open(p.id).log.length === p.rev,
            '已停止回应，未改动现场。',
          )
          try {
            w.log.push(parseReply(w, raw))
          } catch {
            throw new PublicError('回复格式不完整，已停止自动接话。可手动再试。')
          }
          return save(w)
        } finally {
          clearTimeout(timer)
          if (jobs.get(owner) === controller) jobs.delete(owner)
        }
      }
      stop(owner)
      if (op === 'fork') {
        ensure(Number.isInteger(p.at) && p.at >= 0 && p.at <= w.log.length)
        return save({
          ...w,
          id: randomUUID(),
          origin: { id: w.id, at: p.at },
          title: checkText(p.title, 45, true),
          log: w.log.slice(0, p.at),
        })
      }
      const id = randomUUID()
      if (op === 'meet') {
        w.log.push({ id, who: '*', to: '*', kind: 'meet', body: checkText(p.context, 1200, true) })
      } else {
        ensure(w.people.some((x) => x.player && x.id === p.seat))
        ensure(p.to !== p.seat && (p.to === '*' || w.people.some((x) => x.id === p.to)))
        const common = { id, who: p.seat, to: p.to }
        if (op === 'rating') {
          ensure(
            p.to !== '*' &&
              Array.isArray(p.delta) &&
              p.delta.length === 4 &&
              p.delta.every(Number.isFinite),
          )
          const body = checkText(p.body, 120, true)
          const impact = change(w, p.seat, p.to, p.delta, body, p.major === true)
          ensure(
            impact.delta.some((x) => x),
            '请至少改变一项分值。',
          )
          w.log.push({ ...common, kind: 'rating', body, impact })
        } else {
          ensure(op === 'say' && ['silent', 'gesture', 'speech'].includes(p.kind))
          if (p.reply) ensure(w.log.some((e) => e.kind !== 'rating' && e.id === p.reply))
          w.log.push({
            ...common,
            kind: p.kind,
            body: p.kind === 'silent' ? '沉默了一会儿。' : checkText(p.body, 600, true),
            gaze: p.to === '*' ? undefined : p.to,
            reply: p.reply,
          })
        }
      }
      return save(w)
    } catch (e) {
      if (!res.destroyed) return send({ error: readable(e) }, 400)
    }
  }
}
