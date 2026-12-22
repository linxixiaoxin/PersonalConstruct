import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtempSync, readFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright'
import { createWorldRoute } from '../world/routes.mjs'
import { change, stateOf, promptFor, parseReply, speaker } from '../src/world/engine.ts'

const dir = mkdtempSync(join(tmpdir(), 'circle-test-'))
process.env.WORLD_DIR = join(dir, 'unused')
process.env.ROOM_DIR = join(dir, 'rooms')
const { default: site } = await import('../server.mjs')
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const encoded = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
const calls = [],
  nonces = new Map(),
  errors = []
let mode = '',
  refreshed = 0,
  revoked = 0
async function fake(url, o = {}) {
  if (url.endsWith('/openid-configuration'))
    return Response.json({ revocation_endpoint: 'https://auth.openai.com/revoke' })
  if (url.endsWith('/revoke')) {
    revoked++
    return new Response('')
  }
  if (url.endsWith('/token')) {
    const fields = Object.fromEntries(o.body)
    assert.equal(fields.resource, 'https://api.openai.com/v1')
    const client = fields.client_id
    if (fields.grant_type === 'refresh_token') {
      refreshed++
      return Response.json({
        access_token: 'access-' + client,
        expires_in: 3700,
        refresh_token: 'refresh-new',
      })
    }
    assert.equal(fields.redirect_uri, base + 'auth/callback')
    assert.ok(fields.code_verifier)
    const header = encoded({ alg: 'RS256', kid: 'qa' })
    const payload = encoded({
      sub: client,
      email: client + '@example.invalid',
      iss: 'https://auth.openai.com',
      aud: client,
      exp: Math.round(Date.now() / 1000) + 3600,
      nonce: nonces.get(client),
    })
    const input = header + '.' + payload
    const jwt =
      input + '.' + sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')
    return Response.json({
      access_token: 'access-' + client,
      id_token: jwt,
      refresh_token: 'refresh-' + client,
      expires_in: 30,
      scope: 'openid chatgpt.tokens.use.direct',
    })
  }
  if (url.endsWith('/jwks.json'))
    return Response.json({
      keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'qa', use: 'sig' }],
    })
  if (url.endsWith('/models'))
    return Response.json({
      models: [
        { visibility: 'list', slug: 'test', display_name: 'Test' },
        { visibility: 'hide', slug: 'never' },
      ],
    })
  assert.equal(url, 'https://api.openai.com/v1/responses')
  const request = JSON.parse(o.body),
    game = JSON.parse(request.input[0].content)
  assert.equal(request.stream, true)
  assert.equal(request.store, false)
  assert.equal(request.model, 'test')
  calls.push({ account: o.headers.Authorization, game })
  if (mode === 'quota')
    return Response.json(
      { error: { code: 'subscription_sharing_usage_limit_exceeded' } },
      { status: 429 },
    )
  if (mode === 'stall')
    await new Promise((done, reject) => {
      const timer = setTimeout(done, 5000)
      o.signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(Error('aborted'))
      })
    })
  const reply = {
    kind: 'speech',
    to: 'me',
    gaze: 'me',
    body: '测试回应' + calls.length,
    notice: '你停顿了。',
    note: '我有点紧张。',
    wish: '听清楚。',
    recall: game.recent.at(-1)?.id,
    impact: { to: 'me', delta: [19, 2, -2, 0], why: '你让我说完了。', major: false },
  }
  const delta =
    'data: ' +
    JSON.stringify({ type: 'response.output_text.delta', delta: JSON.stringify(reply) }) +
    '\n\n'
  const end =
    'data: ' +
    JSON.stringify({ type: 'response.completed', response: { usage: { total_tokens: 89 } } }) +
    '\n\n'
  return new Response(delta + (mode === 'partial' ? '' : end))
}
let route = createWorldRoute(dir, fake)
const server = createServer((r, s) =>
  r.url.startsWith('/world/') || r.url.startsWith('/auth/')
    ? route(r, s)
    : site.emit('request', r, s),
)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/'
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
].find((x) => x && existsSync(x))
mkdirSync('qa/results', { recursive: true })
const browser = await chromium.launch({ executablePath, headless: true })
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  const l = (s) => p.locator(s),
    button = (name) => p.getByRole('button', { name, exact: true }).first(),
    click = (name) => button(name).click()
  const snap = (name) => p.screenshot({ path: 'qa/results/' + name + '.png', fullPage: true })
  p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => errors.push(e.message))
  const api = (op, v = {}) =>
    p.evaluate(
      async ({ op, v }) =>
        (
          await fetch('/world/' + op, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(v),
          })
        ).json(),
      { op, v },
    )
  const current = async () => {
    const s = await api('status')
    return (await api('get', { id: s.saves[0].id })).world
  }
  const fit = async (width, height = 850) => {
    await p.setViewportSize({ width, height })
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'overflow at ' + width + ' ' + p.url(),
    )
  }
  let loginCount = 0
  await p.route('https://auth.openai.com/**', async (r) => {
    const u = new URL(r.request().url()),
      q = u.searchParams,
      client = 'client' + ++loginCount
    assert.equal(u.pathname, '/api/accounts/authorize')
    assert.equal(q.get('code_challenge_method'), 'S256')
    assert.equal(q.get('client_id'), 'dynamic_agent_client')
    assert.equal(q.get('redirect_uri'), base + 'auth/callback')
    nonces.set(client, q.get('nonce'))
    const callback =
      base +
      'auth/callback?' +
      new URLSearchParams({ code: 'test', state: q.get('state'), client_id: client })
    await r.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<a href="' + callback + '">QA login</a>',
    })
  })
  await p.goto(base+'#world=live')
  await l('.cwMap').waitFor()
  assert.equal(await l('.cwSeat').count(), 10)
  assert.equal(await l('.cwLine').count(), 4)
  await snap('world')
  for (const width of [320, 390, 760, 820, 1024, 1366]) {
    await fit(width)
    if (width === 390) await snap('phone')
  }
  await click('接一句')
  await l('[role=dialog]').waitFor()
  await click('关闭')
  assert.equal(calls.length, 0)
  const initial = await current()
  const addressed = structuredClone(initial)
  addressed.people.find((p) => p.id === 'L').secret = 'SECRET_BLUE'
  addressed.people.find((p) => p.id === 'X').secret = 'SECRET_X'
  addressed.log.push({ kind: 'speech', who: 'me', id: 'last', to: 'L', body: '请你说说？' })
  const request = promptFor(addressed)
  assert.equal(request.input.self.id, 'L')
  assert.match(JSON.stringify(request), /SECRET_BLUE/)
  assert.doesNotMatch(JSON.stringify(request), /SECRET_X/)
  const e = parseReply(
    addressed,
    JSON.stringify({
      kind: 'speech',
      body: '谢谢。',
      to: 'me',
      impact: { to: 'me', delta: [30, 80, -50, 9], why: '被倾听', major: true },
    }),
  )
  assert.deepEqual(e.impact.delta, [15, 15, -15, 9])
  assert.equal(e.who, speaker(addressed).id)
  assert.equal(stateOf(initial).get('Z', 'X').scores[0], 54)
  assert.equal(stateOf(initial).get('X', 'Z').scores[0], 50)
  assert.equal(change(initial, 'Z', 'X', [20, 0, 0, 0], 'test').delta[0], 5)
  await click('人物世界')
  await l('.cwGrid').waitFor()
  assert.equal(await l('.cwCell').count(), 90)
  await snap('world-people')
  await click('交换两人视角')
  await p.getByLabel('切换视角', { exact: true }).selectOption('me')
  await l('.cwRate summary').click()
  await l('.cwRate input[type=range]').first().press('ArrowRight')
  await p.getByPlaceholder('哪件事改变了你的感觉？').fill('只给自己看的印象')
  await click('记下变化')
  await l('.cwRate + h3 + .cwHistory').first().waitFor()
  await fit(365)
  await fit(1366)
  await click('回到现场')
  await click('对蓝妈妈说')
  await l('.cwBox textarea').fill('我想听听你在想什么。')
  await click('发言')
  await l('.cwLine.mine').waitFor()
  assert.equal((await current()).log.at(-1).to, 'L')
  await p.reload()
  await l('.cwLine.mine').waitFor()
  await click('经历回放')
  await l('.cwBar').getByText('播放').click()
  await l('.cwBar').getByText('暂停').click()
  assert.equal(await p.getByLabel('回放进度').inputValue(), '0')
  await p.getByLabel('回放进度').press('End')
  await click('上一条')
  await click('从这里分支')
  await p.getByLabel('分支名称').fill('另一种说法')
  await click('进入分支')
  await l('.cwMap').waitFor()
  assert.equal((await current()).log.length, 5)
  await click('暂时沉默')
  await l('.cwLine.mine').waitFor()
  await click('经历回放')
  await p.getByLabel('对比分支').selectOption(initial.id)
  await l('.cwComparison').waitFor()
  assert.match(await l('.cwComparison').innerText(), /共同经历 5 条/)
  await snap('world-replay')
  await click('世界设定')
  await fit(390)
  await fit(1366)
  await p.getByPlaceholder('下一次见面，在什么情境？').fill('隔周重新聚会')
  await click('开始下一次聚会')
  await l('.cwMap').waitFor()
  assert.equal(stateOf(await current()).meeting, 2)
  await click('世界设定')
  await p.getByLabel('世界起点').selectOption('8')
  await l('.cwSetup summary').first().click()
  await l('.cwSetup .cwProof').first().waitFor()
  await p.getByLabel('世界起点').selectOption('-1')
  await p.getByLabel('双人同屏 · 加入伙伴').check()
  await snap('world-settings')
  await p.reload()
  await l('.cwSetup').waitFor()
  assert.equal(await p.getByLabel('世界起点').inputValue(), '-1')
  assert.ok(await p.getByLabel('双人同屏 · 加入伙伴').isChecked())
  await l('.cwSetup .cwPrimary').click()
  await l('.cwMap').waitFor()
  assert.equal(await l('.cwSeat').count(), 7)
  console.log(
    'PASS classroom, perspective isolation, ratings, fork, comparison, new meeting, book & executive worlds',
  )
  const login = async (i) => {
    await l('.cwAccount').nth(i).locator('.cwLogin').click()
    // On Windows the callback saves the test account via a separate PowerShell process.
    await p.getByText('QA login').click({ timeout: process.platform === 'win32' ? 45000 : 9000 })
    await l('[role=dialog]').waitFor()
    await click('知道了')
    await l('.cwAccount select[aria-label="当前模型"] option[value="test"]').waitFor({
      state: 'attached',
    })
  }
  await click('世界设定')
  await login(0)
  await login(1)
  assert.equal(refreshed, 2)
  const info = await api('status')
  assert.equal(info.accounts.length, 2)
  assert.doesNotMatch(JSON.stringify(info), /refresh-|access-|id_token/)
  if (process.platform === 'win32')
    assert.equal(readFileSync(join(dir, 'accounts.bin')).includes('access-client'), false)
  await click('回到现场')
  await click('对舒宁说')
  await l('.cwBox textarea').fill('你想保留哪些预算？')
  await click('发言')
  await l('.cwLine.mine').waitFor()
  await click('接一句')
  await p.getByText('测试回应1', { exact: true }).first().waitFor()
  assert.equal(calls[0].account, 'Bearer access-client2')
  assert.equal(calls[0].game.self.id, 'L')
  assert.doesNotMatch(JSON.stringify(calls[0].game), /私下承诺/)
  assert.deepEqual((await current()).log.at(-1).impact.delta, [5, 2, -2, 0])
  await click('伙伴 · 换座')
  await l('.cwStatus i').waitFor()
  await click('自动接话')
  await l('[role=dialog] input').first().press('Home')
  await click('开始接话')
  await p.getByText('测试回应2', { exact: true }).first().waitFor()
  assert.equal(calls[1].account, 'Bearer access-client1')
  assert.equal((await current()).log.length, 3)
  mode = 'stall'
  const begun = p.waitForRequest('**/world/next')
  await click('接一句')
  await begun
  await p.waitForTimeout(180)
  await l('.cwBox textarea').fill('打断')
  await click('发言')
  await p.getByText('打断', { exact: true }).first().waitFor()
  await p.waitForTimeout(250)
  assert.equal((await current()).log.length, 4)
  for (const [m, err] of [
    ['quota', '限额'],
    ['partial', '回复中断'],
  ]) {
    mode = m
    await click('接一句')
    await l('.cwIssue').filter({ hasText: err }).waitFor()
    assert.equal((await current()).log.length, 4)
    await click('关闭提示')
  }
  route = createWorldRoute(dir, fake)
  await p.reload()
  await l('.cwStatus i').waitFor()
  assert.equal((await current()).log.length, 4)
  await click('世界设定')
  await l('.cwAccount').first().getByText('退出并撤销授权').click()
  await l('.cwAccount').first().locator('.cwLogin').waitFor()
  assert.equal(revoked, 1)
  const outside = await fetch(base + 'world/status', {
    method: 'POST',
    headers: { Origin: 'https://example.invalid', 'Content-Type': 'application/json' },
    body: '{}',
  })
  assert.equal(outside.status, 403)
  const isolated = await fetch(base + 'world/status', {
    method: 'POST',
    headers: { Origin: base.slice(0, -1), 'Content-Type': 'application/json' },
    body: '{}',
  })
  assert.deepEqual(await isolated.json(), { saves: [], accounts: [] })
  console.log(
    'PASS isolated OAuth fixtures, dual identity and usage, refresh, revocation, interruption, quota and storage',
  )
  await p.getByText('书架', { exact: true }).click()
  await l('.atLanes').waitFor()
  await click('互动方式')
  await click('展开全书变化')
  assert.equal(await l('.atLane i').count(), 108)
  await click('切换书籍')
  await l('.shelfCases button').nth(1).click()
  await l('.atLane.jury').first().waitFor()
  assert.equal(await l('.atLane.jury i').count(), 96)
  await click('对读两人')
  await snap('jury')
  for (const width of [320, 390, 768, 900, 1080]) await fit(width)
  await l('.goWorld').click()
  await l('.cwStage').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS two book atlases, navigation and mobile widths')
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
