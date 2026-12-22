import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import {
  stateOf,
  diaryOf,
  changesOf,
  planTurn,
  promptFor,
  parseReply,
} from '../src/world/engine.ts'
import { advance } from '../world/rules.mjs'

process.env.GAME_DIR = process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'initiative-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH })
const p = await browser.newPage({ viewport: { width: 1366, height: 850 } })
const errors = []
const requests = []
p.setDefaultTimeout(process.argv[2] ? 75000 : 35000)
p.on('pageerror', (err) => errors.push(err.message))
p.on('request', (r) => requests.push(r.url()))
const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
const line = p.locator('.cwLine')
const api = async (op, data = {}) =>
  (await p.request.post(base + '/play/' + op, { headers: { origin: base }, data })).json()
const site = process.argv[2]
try {
  if (site) {
    // Test the deployed interface with isolated accounts. No registrations or writes on the public site.
    await p.route('**/play/*', async (route) => {
      const r = route.request()
      const res = await p.request.post(base + new URL(r.url()).pathname, {
        headers: { origin: base },
        data: r.postDataJSON(),
      })
      await route.fulfill({ status: res.status(), json: await res.json() })
    })
  }
  await p.addInitScript(() => {
    const timeout = window.setTimeout
    // Compress reading pauses only. Each utterance still goes through a real save.
    window.setTimeout = (run, delay, ...args) =>
      timeout(run, delay === 1800 || (delay >= 3200 && delay <= 9500) ? 130 : delay, ...args)
  })
  await p.goto((site || base + '/') + '?online#world=live', { waitUntil: 'domcontentloaded' })
  await p.getByText('第一次来？注册账号').click()
  await p.locator('[name=name]').fill('静听测试')
  await p.locator('[name=password]').fill('test-listening-only')
  await click('注册并开始')
  await line.nth(3).waitFor()
  const id = (await api('status')).saves[0].id
  const get = async () => (await api('get', { id })).world
  const original = await get()
  await click('持续静听')
  await line.nth(31).waitFor()
  await click('暂停静听')
  await p.waitForTimeout(360)
  const stopped = await line.count()
  await p.waitForTimeout(450)
  assert.equal(await line.count(), stopped)
  const w = await get()
  const auto = w.log.slice(4)
  assert.ok(auto.length >= 28)
  assert.equal(auto.length, stopped - 4)
  assert.ok(new Set(auto.map((e) => e.body)).size >= 25)
  assert.ok(auto.every((e) => e.who !== 'me' && e.to !== 'me' && e.who !== e.to))
  assert.ok(new Set(auto.map((e) => e.who)).size >= 6)
  assert.ok(auto.some((e) => e.scene?.phase === 'aside'))
  assert.ok(auto.every((e) => changesOf(e).length === (e.who === 'T' ? 0 : 2)))
  assert.ok(!requests.some((s) => s.endsWith('/next')))
  assert.equal((await api('listen', { id, rev: 0 })).world, undefined)
  console.log(
    'PASS',
    auto.length,
    'continuous turns, no player or model calls,',
    new Set(auto.map((e) => e.who)).size,
    'speakers',
  )
  mkdirSync('qa/results', { recursive: true })
  for (const width of [1366, 820, 390, 320]) {
    await p.setViewportSize({ width, height: 850 })
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'page overflow ' + width,
    )
    const head = p.locator('.cwChatHead')
    assert.ok(
      await head.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      'header overflow ' + width,
    )
    if (width === 1366 || width === 390)
      await p.screenshot({
        path: 'qa/results/initiative-' + width + '.jpg',
        quality: 80,
        fullPage: true,
      })
  }
  await p.setViewportSize({ width: 1366, height: 850 })
  await p.reload({ waitUntil: 'domcontentloaded' })
  await line.nth(stopped - 1).waitFor()
  await line.locator('.cwImpact').last().click()
  await p.locator('.cwDiary summary').click()
  assert.ok((await p.locator('.cwDiary button').count()) > 0)
  await p.locator('.cwDiary button').first().click()
  await p.waitForURL(/world=replay/)
  await click('团体现场')
  await click('持续静听')
  await line.nth(stopped).waitFor()
  const box = p.locator('.cwCompose textarea')
  await box.fill('我想插一句。')
  await p.waitForTimeout(600)
  const n = (await get()).log.length
  assert.ok(n > stopped && n <= stopped + 4)
  await p.waitForTimeout(500)
  assert.equal((await get()).log.length, n)
  await click('对蓝妈妈说')
  await click('发言')
  await p.locator('.cwLine.mine').last().waitFor()
  await line.nth(n + 1).waitFor()
  await click('暂停静听')
  const after = await get()
  assert.equal(after.log[n + 1].who, 'L')
  assert.equal(after.log[n + 1].to, 'me')
  assert.equal(after.log[n + 1].recall, after.log[n].id)
  assert.equal(after.log[n].reactions[0].from, 'L')
  assert.ok(!after.log[n].impact)
  // A player can submit even if a slow network has not returned the last saved line.
  let release, started
  const begun = new Promise((resolve) => {
    started = resolve
  })
  const blocked = new Promise((resolve) => {
    release = resolve
  })
  await p.route(
    '**/play/listen',
    async (route) => {
      started()
      await blocked
      await route.fallback()
    },
    { times: 1 },
  )
  await click('持续静听')
  await begun
  await box.fill('许不知，我愿意听，慢慢来。')
  await box.press('Enter')
  release()
  await p.locator('.cwLine.mine').filter({ hasText: '许不知，我愿意听，慢慢来。' }).waitFor()
  await line.nth(after.log.length + 2).waitFor()
  await click('插话')
  await p.waitForTimeout(300)
  const during = await get()
  assert.equal(during.log[after.log.length + 1].who, 'me')
  assert.equal(during.log[after.log.length + 2].who, 'X')
  assert.equal(during.log[after.log.length + 2].to, 'me')
  await click('继续静听')
  await line.nth(during.log.length).waitFor()
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await p.getByRole('button', { name: '持续静听', exact: true }).waitFor()
  await p.waitForTimeout(350)
  const hidden = (await get()).log.length
  await p.waitForTimeout(400)
  assert.equal((await get()).log.length, hidden)
  assert.ok(!requests.some((s) => s.endsWith('/next')))
  assert.deepEqual(errors, [])
  console.log(
    'PASS persisted memories, reaction links and replay, mobile, interruption and invitation',
  )

  const actors = w.people.filter((p) => !p.player)
  for (let i = 0; i < 142; i++) advance(w, 'listen', {})
  assert.ok(w.log.filter((e) => e.scene?.topic === 'personal').length > 4)
  assert.ok(w.log.every((e) => e.who !== e.to))
  assert.ok(new Set(w.log.map((e) => e.body)).size > 120)
  const guides = w.log.filter((e) => e.who === 'T')
  assert.ok(guides.length <= Math.ceil(w.log.length / 24))
  assert.ok(guides.every((e) => e.to === '*' && !/[?？]|说说|请大家/.test(e.body)))
  assert.ok(w.log.some((e) => e.initiative === '抓住细节'))
  assert.ok(w.log.some((e) => e.initiative === '另起话头'))
  assert.ok(
    actors
      .filter((p) => p.id !== 'T')
      .every((p) => w.log.some((e) => e.who === p.id && e.scene?.phase === 'invite')),
  )
  assert.ok(actors.every((p) => diaryOf(w, p.id).some((d) => d.feeling)))
  assert.ok(w.log.some((e) => e.initiative === '想起旧话'))
  for (const [i, e] of w.log.entries()) {
    if (e.recall) assert.ok(w.log.slice(0, i).some((x) => x.id === e.recall))
    for (const c of changesOf(e)) {
      assert.notEqual(c.from, 'me')
      assert.notEqual(c.from, c.to)
      assert.ok(c.delta.every((n) => Math.abs(n) <= 5))
    }
  }
  const pair = {
    ...original,
    log: [],
    people: actors.slice(0, 2),
    ties: [
      { from: actors[0].id, to: actors[1].id, scores: [32, 15, 60, 40], view: '刚刚有过分歧' },
    ],
  }
  for (let i = 0; i < 3; i++) advance(pair, 'listen', {})
  assert.equal(pair.log[0].scene.topic, 'repair')
  assert.ok(stateOf(pair).get(actors[0].id, actors[1].id).scores[2] < 60)
  assert.ok(!pair.log.some((e) => e.scene.phase === 'aside'))
  const fork = advance(w, 'fork', { at: 4, title: '旧聚会' })
  assert.deepEqual(stateOf(fork).history, original.log)
  assert.ok(actors.every((p) => diaryOf(fork, p.id).every((d) => d.at <= 4)))
  const end = w.log.length
  advance(w, 'meet', { context: '第二次见面' })
  for (let i = 0; i < 14; i++) advance(w, 'listen', {})
  assert.ok(
    w.log.slice(end).some((e) => w.log.slice(0, end).some((x) => x.id === e.recall)),
    'recall across meetings',
  )
  const alt = structuredClone(original)
  const toward = (a, b) => stateOf(alt).get(a, b).scores
  const old = toward('X', 'me')
  for (let i = 0; i < 3; i++)
    advance(alt, 'say', { seat: 'me', kind: 'speech', to: 'X', body: '闭嘴！' })
  assert.ok(toward('X', 'me')[0] < old[0])
  assert.equal(planTurn(alt).mood, '戒备')
  advance(alt, 'say', { seat: 'me', kind: 'speech', to: 'X', body: '对不起！' })
  assert.ok(toward('X', 'me')[2] < 35)
  advance(alt, 'rating', { seat: 'me', to: 'X', body: 'HIDDEN_RATING', delta: [0, 1, 0, 0] })
  advance(alt, 'say', {
    seat: 'me',
    kind: 'speech',
    to: 'X',
    recipients: ['X', 'H'],
    body: '我想听听。',
  })
  for (let i = 0; i < 2; i++) advance(alt, 'listen', {})
  assert.deepEqual(new Set(alt.log.slice(-2).map((e) => e.who)), new Set(['X', 'H']))
  const actor = planTurn(alt).actor
  alt.log[0].note = 'NOT_MY_NOTE'
  alt.log.push({
    id: 'secret',
    who: 'pal',
    to: 'me',
    body: 'PRIVATE_AFTER',
    kind: 'speech',
    after: true,
  })
  const model = promptFor(alt).input
  if (actor.id !== 'Z') assert.doesNotMatch(JSON.stringify(model), /NOT_MY_NOTE/)
  assert.doesNotMatch(JSON.stringify(model), /HIDDEN_RATING|PRIVATE_AFTER/)
  const memory = promptFor(w).input.diary[0]
  const parsed = parseReply(
    w,
    JSON.stringify({ body: '那句话我还记得。', kind: 'speech', to: '*', recall: memory.id }),
  )
  assert.equal(parsed.recall, memory.id)
  console.log(
    'PASS member initiative, quiet leader, topic changes, cross-meeting recall, fork boundaries, relationship repair, privacy and AI memory references',
  )
  await (await import('./life-circle.mjs')).checkLife({ p, original, get, click, line })
} catch (error) {
  console.log(
    'Last actions',
    requests.slice(-6).map((s) => s.split('/').pop()),
    errors,
    await p.locator('.cwIssue,.cwListenHint').allTextContents(),
    await line.count(),
  )
  throw error
} finally {
  await browser.close()
  server.close()
}
