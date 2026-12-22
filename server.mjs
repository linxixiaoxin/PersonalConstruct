import {localGame} from './world/local-game.mjs'
import http from 'node:http'
import {dictate} from './world/dictate.mjs'
import { createWorldRoute } from './world/routes.mjs'
import {
  readFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, createHash } from 'node:crypto'

const dir = dirname(fileURLToPath(import.meta.url))
const worldRoute = createWorldRoute(process.env.WORLD_DIR || resolve(dir, 'private/worlds'))
const root = resolve(dir, 'dist')
const db = process.env.ROOM_DIR || resolve(dir, 'private/rooms')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
}
const { scenes } = JSON.parse(readFileSync(resolve(dir, 'src/data/book.json')))
const index = new Map(scenes.flatMap((s) => [[s.id, s.end], ...s.events.map((e) => [e.id, e.end])]))
const eventIndex = new Map(scenes.flatMap((s) => s.events.map((e) => [e.id, e])))
const id = () => randomBytes(8).toString('hex')
const hash = (s) => createHash('sha256').update(s).digest('hex')
const live = new Map(),
  rates = new Map()
const check = (ok, msg = '请求内容无效') => {
  if (!ok) throw Error(msg)
}
const filename = (code) => resolve(db, code + '.json')
function persist(room) {
  const target = filename(room.code)
  writeFileSync(target + '.new', JSON.stringify(room), { mode: 0o600 })
  renameSync(target + '.new', target)
}
function briefPosition(v) {
  check(v && index.has(v.id) && v.id.startsWith('e') && [0, 1, 2, 3, 4, 5, 6].includes(v.view))
  const person = (k) =>
    typeof k === 'string' && (v.view === 6 ? /^([1-9]|1[012])$/.test(k) : /^[LHCGQDXZT]$/.test(k))
      ? k
      : ''
  const study =
    v.view === 2 &&
    typeof v.study === 'string' &&
    /^(flow|guide|books|topics|(?:theory|method)(?:\/[a-z]{1,16})?)$/.test(v.study)
      ? v.study
      : undefined
  return {
    id: v.id,
    view: v.view,
    col:
      (v.view === 5 || v.view === 6) &&
      Number.isInteger(v.col) &&
      v.col >= 1 &&
      v.col <= (v.view === 6 ? 8 : 12)
        ? v.col
        : undefined,
    metric: v.view === 5 && ['moves', 'listen'].includes(v.metric) ? v.metric : undefined,
    desk: v.view === 4 && ['pair', 'trial', 'library'].includes(v.desk) ? v.desk : undefined,
    fine: !!v.fine,
    a: person(v.a),
    b: person(v.b),
    tag: scenes.some((s) => s.tag === v.tag) ? v.tag : '',
    panel: v.panel === 1 ? 1 : 0,
    playing: !!v.playing,
    study,
    ...(v.view === 1
      ? {
          relation: ['path', 'network', 'dyad'].includes(v.relation) ? v.relation : undefined,
          scope: ['group', 'intake', 'all'].includes(v.scope) ? v.scope : undefined,
          compare:
            Number.isInteger(v.compare) && v.compare >= 1 && v.compare <= 12
              ? v.compare
              : undefined,
          cumulative: v.cumulative === true || undefined,
        }
      : {}),
  }
}
function publicPoll(poll, key) {
  if (!poll) return undefined
  const { id, question, time, votes, counts } = poll
  return {
    id,
    question,
    time,
    total: counts ? counts.reduce((a, b) => a + b, 0) : Object.keys(votes).length,
    choice: votes?.[key],
    counts,
  }
}
function handlePoll(room, op, p, key, owner) {
  const poll = room.poll
  if (op === 'openPoll') {
    check(owner, '仅主持人可以发起投票')
    check(!poll || poll.counts, '请先揭晓当前投票')
    const match =
      typeof p.question === 'string' && /^(night|gaze|pause)\/(e[a-f0-9]{11})$/.exec(p.question)
    const cue = match && eventIndex.get(match[2])
    check(
      cue && (match[1] === 'night' || cue.kind === (match[1] === 'gaze' ? ':' : '-')),
      '练习编号无效',
    )
    room.poll = {
      id: id(),
      question: p.question,
      time: Date.now(),
      size: match[1] === 'night' ? 3 : 9,
      votes: {},
    }
    return
  }
  check(poll && p.poll === poll.id, '投票已更新，请查看新题目')
  if (op === 'endPoll') {
    check(owner && poll.counts, '请由主持人揭晓后结束')
    delete room.poll
    return
  }
  check(!poll.counts, '本题已揭晓')
  if (op === 'vote') {
    check(!owner, '主持人不参加投票')
    check(Number.isInteger(p.choice) && p.choice >= 0 && p.choice < poll.size, '请选择一项')
    check(!Object.hasOwn(poll.votes, key), '你已经投过票')
    // Only the current reader sees their own choice. Discard per-reader data on reveal.
    poll.votes[key] = p.choice
  } else {
    check(owner, '仅主持人可以揭晓')
    poll.counts = Array(poll.size).fill(0)
    for (const v of Object.values(poll.votes)) poll.counts[v]++
    delete poll.votes
    room.reports = [...(room.reports || []), publicPoll(poll)].slice(-150)
  }
}
function api(op, p) {
  check(typeof p.token === 'string' && /^[a-f0-9-]{32,64}$/i.test(p.token), '本机身份失效')
  const key = hash(p.token),
    alias = (String(p.name || '').trim() || '读者').slice(0, 18)
  let room,
    code = String(p.code || '').toLowerCase()
  if (op === 'create') {
    code = id().slice(0, 12)
    room = {
      code,
      owner: key,
      host: alias,
      pos: briefPosition(p.pos),
      rev: 1,
      comments: [],
      updated: Date.now(),
    }
    check(!existsSync(filename(code)))
    persist(room)
  } else {
    check(/^[0-9a-f]{12}$/.test(code) && existsSync(filename(code)), '找不到这个房间，请核对邀请码')
    room = JSON.parse(readFileSync(filename(code), 'utf8'))
  }
  const owner = key === room.owner
  if (!live.has(code)) live.set(code, new Map())
  const people = live.get(code)
  for (const [u, x] of people) if (x.time < Date.now() - 12000) people.delete(u)
  if (op === 'leave') {
    people.delete(key)
    return { ok: true }
  }
  check(!room.closed, '读书会已由主持人关闭')
  people.set(key, { name: alias, time: Date.now() })
  if (op === 'sync' || op === 'close') {
    check(owner, '仅主持人可操作')
    if (op === 'close') {
      room.closed = true
      delete room.poll
      persist(room)
      live.delete(code)
      return { ok: true }
    }
    room.pos = briefPosition(p.pos)
    room.rev++
    room.updated = Date.now()
    room.host = alias
  } else if (['openPoll', 'vote', 'revealPoll', 'endPoll'].includes(op)) {
    handlePoll(room, op, p, key, owner)
  } else if (op === 'comment') {
    const parent = p.reply && room.comments.find((c) => c.id === p.reply)
    check(!p.reply || (parent && !parent.deleted && parent.at === p.at), '原评论不存在或位置已变更')
    check(
      index.has(p.at) && typeof p.text === 'string' && p.text.trim() && p.text.length <= 800,
      '请填写 1 到 800 个字符',
    )
    check(room.comments.length < 3000, '房间已满，请建立新房间')
    check(
      Number.isInteger(p.until) && p.until <= 273 && p.until >= index.get(p.at),
      '请标明涉及的最晚页码',
    )
    room.comments.push({
      id: id(),
      at: p.at,
      reply: parent?.id || '',
      name: alias,
      by: key,
      text: p.text.trim(),
      until: Math.max(p.until, parent?.until || 0),
      time: Date.now(),
    })
  } else if (op === 'remove') {
    const target = room.comments.find((c) => c.id === p.comment)
    check(target && (target.by === key || owner), '无删除权限')
    target.deleted = true
    target.text = ''
    target.name = ''
    target.by = ''
  } else check(['create', 'read'].includes(op), '未知操作')
  if (!['create', 'read'].includes(op)) persist(room)
  return {
    owner,
    code,
    host: room.host,
    active: people.has(room.owner),
    people: [...people.values()].map((v) => v.name),
    pos: room.pos,
    poll: publicPoll(room.poll, key),
    reports: owner ? room.reports : undefined,
    rev: room.rev,
    comments: room.comments.map(({ by, ...c }) => ({ ...c, mine: by === key })),
  }
}
mkdirSync(db, { recursive: true })
const port = Number(process.env.PORT || 4173),
  host = process.env.HOST || '127.0.0.1'
const server = http.createServer(async (req, res) => {
  const json = (info, status = 200) => {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify(info))
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  )
  try {
    const url = new URL(req.url, 'http://localhost')
    if(url.pathname.startsWith('/play/')) return await localGame(req,res)
    if(url.pathname==='/dictate')return await dictate(req,res,json)
    if (url.pathname.startsWith('/world/') || url.pathname === '/auth/callback')
      return await worldRoute(req, res)
    if (url.pathname.startsWith('/api/')) {
      check(req.method === 'POST' && req.headers['content-type'] === 'application/json')
      check(
        !req.headers.origin || new URL(req.headers.origin).host === req.headers.host,
        '不支持跨站请求',
      )
      const ip = req.socket.remoteAddress,
        now = Date.now(),
        rate = rates.get(ip) || { time: now, count: 0 }
      if (now - rate.time > 60000) {
        rate.count = 0
        rate.time = now
      }
      rates.set(ip, rate)
      if (rates.size > 500)
        for (const [k, entry] of rates) if (now - entry.time > 60000) rates.delete(k)
      if (++rate.count > 2400) return json({ error: '操作过于频繁' }, 429)
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        check(raw.length < 8192)
      }
      return json(api(url.pathname.slice(5), JSON.parse(raw)))
    }
    const path = resolve(
      root,
      '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)),
    )
    if (
      !['GET', 'HEAD'].includes(req.method) ||
      !path.startsWith(root + sep) ||
      !mime[extname(path)] ||
      !existsSync(path) ||
      !statSync(path).isFile()
    )
      return json({ error: '页面不存在' }, 404)
    res.setHeader('Content-Type', mime[extname(path)])
    res.setHeader('Cache-Control', path.endsWith('.html') ? 'no-cache' : 'public, max-age=3600')
    createReadStream(path).pipe(res)
  } catch (e) {
    json({ error: e.code || e instanceof SyntaxError ? '请求暂时无法处理' : e.message }, 400)
  }
})
export default server
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  server.listen(port, host, () =>
    console.log('忘忧十二夜  http://' + host + ':' + server.address().port),
  )
