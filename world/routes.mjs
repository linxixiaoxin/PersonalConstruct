import { randomUUID, randomBytes, createHash } from 'node:crypto'
import { specimen, judgePrompt, readJudge } from './experiment.mjs'
import { join } from 'node:path'
import { mkdirSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { createAuth, atomic, ensure, PublicError } from './auth.mjs'
import { parseReply, promptFor } from '../src/world/engine.ts'

const guid = (s) => typeof s === 'string' && /^[a-f0-9-]{36}$/.test(s)
import { validate, demo, describe, advance, stage } from './rules.mjs'
import { socialBeat } from './encounter.mjs'
import { nightPrompt, readNight } from './overnight.mjs'
import { roadPrompt, roadReply } from './road.mjs'
import { livePrompt, chooseReply, propose, acceptProposal } from './live-api.mjs'
import { PublicError as LiveError } from './errors.mjs'
const readable = (e) =>
  e instanceof PublicError || e instanceof LiveError
    ? e.message
    : '操作未完成。请检查本机服务、网络连接和授权状态。'
export function createWorldRoute(folder, fetcher = fetch) {
  const auth = createAuth(folder, fetcher),
    jobs = new Map(),
    drafts = new Map()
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
        if ((op === 'listen' || op === 'accept-turn') && p.incremental === true)
          return send({ append: { beat: w.log.at(-1), updated: w.updated } })
        return send({ world: w, accounts: list() })
      }
      if (op === 'status') return send({ saves: saves(), accounts: list() })
      if (op === 'road') {
        ensure(!jobs.has(owner), '请等上一条回应完成。')
        ensure(
          list().some((a) => a.enabled && a.id === p.account),
          '请先在团体现场授权。',
        )
        const query = roadPrompt(p)
        const controller = new AbortController()
        jobs.set(owner, controller)
        res.once('close', () => controller.abort())
        try {
          const reply = await auth.reply(
            owner,
            p.account,
            p.model,
            query,
            AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
          )
          ensure(!controller.signal.aborted && jobs.get(owner) === controller, '行动已撤销。')
          return send(roadReply(reply, query))
        } finally {
          if (jobs.get(owner) === controller) jobs.delete(owner)
        }
      }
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
      if (op === 'experiment') {
        ensure(
          !jobs.has(owner) && list().some((a) => a.enabled && a.id === p.account),
          '请先授权本机账号并等待上一轮结束。',
        )
        const sample = specimen(p),
          controller = new AbortController()
        jobs.set(owner, controller)
        res.once('close', () => controller.abort())
        const timeout = setTimeout(() => controller.abort(), 85000)
        try {
          const req =
            p.task === 'judge'
              ? judgePrompt(sample)
              : p.task === 'night'
                ? nightPrompt(sample)
                : livePrompt(sample)
          const raw = await auth.reply(owner, p.account, p.model, req, controller.signal)
          return send({
            result:
              p.task === 'judge'
                ? readJudge(raw, p.model)
                : p.task === 'night'
                  ? readNight(sample, raw, p.model)
                  : chooseReply(sample, raw, p.model),
          })
        } finally {
          clearTimeout(timeout)
          jobs.delete(owner)
        }
      }
      const w = open(p.id)
      if (op === 'get') return send({ world: w, accounts: list() })
      ensure(p.rev === w.log.length, '另一页已经更新了现场，请重新载入。')
      stage(w, p)
      if (op === 'accept-turn') {
        acceptProposal(w, p, drafts.get(owner))
        drafts.delete(owner)
        return save(w)
      }
      if (op === 'next' || op === 'propose' || op === 'night') {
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
            op === 'night' ? nightPrompt(w) : op === 'propose' ? livePrompt(w) : promptFor(w),
            controller.signal,
          )
          ensure(
            !controller.signal.aborted &&
              jobs.get(owner) === controller &&
              open(p.id).log.length === p.rev,
            '已停止回应，未改动现场。',
          )
          try {
            if (op === 'night') return save(advance(w, 'meet', p, readNight(w, raw, p.model)))
            if (op === 'propose') {
              const beat = chooseReply(w, raw, p.model)
              drafts.set(owner, propose(w, beat, p.seat))
              return send({ ticket: beat.id })
            }
            w.log.push(socialBeat(w, parseReply(w, raw)))
          } catch (err) {
            if (err instanceof LiveError) throw err
            throw new PublicError('回复格式不完整，已停止自动接话。可手动再试。')
          }
          return save(w)
        } finally {
          clearTimeout(timer)
          if (jobs.get(owner) === controller) jobs.delete(owner)
        }
      }
      stop(owner)
      return save(advance(w, op, p))
    } catch (e) {
      if (!res.destroyed) return send({ error: readable(e) }, 400)
    }
  }
}
