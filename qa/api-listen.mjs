// Run the built UI against the real game handler with an isolated, in-memory quota,
// accounts and provider. No API keys and no production writes, including on a hosted UI.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { game } from '../world/online.mjs'
import { livePrompt, chooseReply, repeated, acceptProposal, propose } from '../world/live-api.mjs'
const site = process.argv[2]
let server
if (!site) {
  process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'group-ui-'))
  ;({ default: server } = await import('../server.mjs'))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
}
const base = site || 'http://127.0.0.1:' + server.address().port + '/'
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH })
const p = await browser.newPage({ viewport: { width: 1366, height: 850 } })
p.setDefaultTimeout(site ? 75000 : 24000)
const rows = new Map(),
  errors = [],
  requests = []
const db = {
  getWithMetadata(k) {
    return structuredClone(rows.get(k))
  },
  setJSON(k, data, opt) {
    if (opt.onlyIfNew ? rows.has(k) : rows.get(k)?.etag !== opt.onlyIfMatch)
      return { modified: false }
    rows.set(k, structuredClone({ data, etag: randomUUID() }))
    return { modified: true }
  },
}
const world = () =>
  Array.from(rows.entries()).find(([k]) => k.startsWith('players/'))[1].data.worlds[0]
let cookie = '',
  release,
  started,
  block = false,
  repeat = false
const clock = Date.now
let shift = 0
const calls = []
const provider = async (url, opts) => {
  const body = JSON.parse(opts.body),
    context = JSON.parse(body.messages[1].content)
  calls.push(context)
  const i = calls.length
  const shouldBlock = block
  if (shouldBlock) {
    block = false
    await new Promise((resolve) => {
      release = resolve
      started()
    })
  }
  const last = context.recent.at(-1)
  const main = {
    kind: 'speech',
    body: shouldBlock
      ? '这句已经过时。'
      : repeat || i === 2
        ? last.words
        : '第' + i + '段' + randomUUID().slice(0, 12),
    to: context.initiative.peer,
    recall: last.id,
    note: '私下感受' + i,
    wish: '愿望' + i,
    impact: null,
  }
  if (!repeat) main.reserve = { to: main.to, body: '这次我想换个角度谈一件小事。', kind: 'speech' }
  return Response.json({ choices: [{ message: { content: JSON.stringify(main) } }] })
}
const handle = async (path, data) => {
  const origin = 'http://127.0.0.1'
  if (path === 'propose') shift += 9000
  const r = await game(
    new Request(origin + '/play/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, cookie },
      body: JSON.stringify(data),
    }),
    db,
    'demo',
    { GAME_DEEPSEEK_KEY: 'fixture' },
    provider,
  )
  if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
  return { status: r.status, json: await r.json() }
}
try {
  Date.now = () => clock() + shift
  await handle('register', { name: '围坐测试', password: 'qa-fixture-only' })
  await p.route('**/play/*', async (route) => {
    const request = route.request(),
      op = new URL(request.url()).pathname.split('/').pop()
    requests.push(op)
    const response = await handle(op, request.postDataJSON())
    await route.fulfill(response).catch(() => {})
  })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    const schedule = window.setTimeout
    window.setTimeout = (fn, ms, ...args) =>
      schedule(fn, ms >= 1500 && ms <= 9500 ? 160 : ms, ...args)
  })
  await p.goto(base + '?online#world=live', { waitUntil: 'domcontentloaded' })
  const btn = (name) => p.getByRole('button', { name, exact: true }).first()
  const click = (name) => btn(name).click()
  const shot = async (suffix) => {
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'overflow ' + suffix,
    )
    await p.screenshot({ path: 'qa/results/api-' + suffix + '.jpg', quality: 83, fullPage: true })
  }
  mkdirSync('qa/results', { recursive: true })
  await p.locator('.cwStatus i').waitFor()
  await shot('desktop')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await click('API 静听')
  await shot('settings')
  assert.equal(calls.length, 0)
  assert.equal(await p.getByLabel('本次请求上限').inputValue(), '0')
  await click('关闭')
  await click('API 静听')
  await click('开始 API 静听')
  const line = p.locator('.cwLine')
  await line.nth(17).waitFor()
  await click('暂停静听')
  await p.waitForTimeout(500)
  assert.ok(calls.length >= 14)
  const n = world().log.length
  assert.ok(n >= 18)
  assert.ok(
    world()
      .log.slice(4)
      .every((e) => e.model && e.autonomous),
  )
  assert.equal(world().log[5].body, '这次我想换个角度谈一件小事。')
  assert.ok(calls.every((c) => c.self && c.circle && c.ties && c.diary && c.initiative))
  const participants = new Set(
    world()
      .log.slice(4)
      .map((e) => e.who),
  )
  assert.ok(participants.size >= 6)
  console.log(
    'PASS API continuous',
    n - 4,
    'published turns,',
    participants.size,
    'speakers, reserve selection',
  )
  const blocked = new Promise((r) => {
    started = r
  })
  block = true
  await click('API 静听')
  await click('开始 API 静听')
  await blocked
  const box = p.locator('.cwCompose textarea')
  await box.fill('我有点担心打断你。')
  await btn('继续静听').waitFor()
  await click('对蓝妈妈说')
  await click('发言')
  await line.nth(n).waitFor()
  release()
  await line.nth(n + 1).waitFor()
  await click('暂停静听')
  await p.waitForTimeout(420)
  const w = world()
  assert.equal(w.log[n].who, 'me')
  assert.equal(w.log[n + 1].who, 'L')
  assert.equal(w.log[n + 1].to, 'me')
  assert.ok(!w.log.some((x) => x.body.includes('已经过时')))
  assert.equal(w.log.filter((e) => e.who === 'me').length, 1)
  assert.ok(calls.some((c) => c.initiative.invitation?.words === '我有点担心打断你。'))
  repeat = true
  const before = calls.length
  await click('API 静听')
  await click('开始 API 静听')
  await p.locator('.cwIssue').filter({ hasText: '重复' }).waitFor()
  await p.waitForTimeout(400)
  assert.equal(calls.length, before + 1)
  assert.equal(world().log.length, w.log.length)
  assert.ok(!requests.includes('listen') && !requests.includes('next'))
  await click('关闭提示')
  await click('持续静听')
  await line.nth(w.log.length).waitFor()
  await click('暂停静听')
  assert.equal(calls.length, before + 1)
  assert.deepEqual(errors, [])
  console.log(
    'PASS delayed proposal interrupted, player heard, duplicate refused, free mode isolated',
  )
  const isolated = structuredClone(world())
  const test = livePrompt(isolated)
  const id = test.input.self.id
  const other = isolated.people.find((x) => x.id !== id && !x.player)
  other.secret = 'OTHER_SECRET'
  isolated.log.push({
    id: 'quiet',
    who: other.id,
    to: 'me',
    body: 'AFTER_HOURS',
    kind: 'speech',
    after: true,
  })
  isolated.log.push({
    id: 'rating',
    who: 'me',
    to: other.id,
    body: 'PLAYER_RATING',
    kind: 'rating',
  })
  assert.doesNotMatch(
    JSON.stringify(livePrompt(isolated)),
    /OTHER_SECRET|AFTER_HOURS|PLAYER_RATING/,
  )
  const {normalizeReply} = await import('../world/providers.mjs')
  const context = livePrompt(isolated).input
  const partial = '{"kind":"speech","body":"我听到了。","to":"*","reserve":{"body":"'
  assert.equal(JSON.parse(normalizeReply(partial,context)).body, '我听到了。')
  assert.throws(()=>normalizeReply('{"kind":"speech","body":"没说完',context))
  const beat = chooseReply(
    isolated,
    JSON.stringify({ kind: 'speech', body: '过去有句话我放在心里很久。', to: '*' }),
    'test',
  )
  const token = propose(isolated, beat, 'me')
  assert.throws(() => acceptProposal(isolated, { seat: 'me', ticket: 'not-the-ticket' }, token))
  assert.throws(() =>
    acceptProposal(isolated, { seat: 'me', ticket: beat.id }, { ...token, expires: 0 }),
  )
  acceptProposal(isolated, { seat: 'me', ticket: beat.id }, token)
  assert.throws(() => acceptProposal(isolated, { seat: 'me', ticket: beat.id }, token))
  assert.ok(repeated(isolated, { ...beat, body: '过去有句话，我放在心里很久了！' }))
  assert.ok(!repeated(isolated, { ...beat, body: '下次可以带上那本日记吗？' }))
  console.log('PASS private notes, replay protection, expiration and near duplicates')
} finally {
  Date.now = clock
  await browser.close()
  server?.close()
}
