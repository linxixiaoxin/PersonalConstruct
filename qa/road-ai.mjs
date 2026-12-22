// Run with node qa/road-ai.mjs. No listening sockets, real accounts or provider connections.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateKeyPairSync, sign } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { createWorldRoute } from '../world/routes.mjs'
import { parseAction, simple } from '../src/gates/road/commands.ts'
import { freshRoad, cards, order, step } from '../src/gates/road/sim.ts'
import { garage } from '../src/gates/road/types.ts'

test('本地指令按当前可见卡牌解析，仅简单安全操作直接执行', () => {
  const s = freshRoad()
  const input = { x: 0, y: 0, brake: false, fire: false, aim: null }
  assert.equal(parseAction('拾取扳手', s, cards(s)), null)
  step(s, input, 10)
  order(s, { id: 'ride' })
  const menu = cards(s)
  const parse = (text) => parseAction(text, s, menu)
  assert.deepEqual(
    parse('让林晚掩护，我去拉闸').map((a) => a.id),
    ['help', 'breaker'],
  )
  for (const [text, id] of [
    ['拾取扳手', 'loot'],
    ['问问林晚', 'talk'],
    ['调查旧照片', 'scan'],
  ]) {
    const actions = parse(text)
    assert.equal(actions[0].id, id)
    assert.equal(simple(actions, menu), true)
    assert.equal(simple(actions, [{ ...menu.find((c) => c.id === id), risky: true }]), false)
  }
  const before = structuredClone(s)
  const plan = parse('让林晚掩护，我走到维修间，然后修复电台')
  assert.deepEqual(
    plan.map((a) => a.id),
    ['help', 'move', 'radio'],
  )
  assert.deepEqual(plan[1].point, { x: garage.x, y: garage.y })
  assert.equal(simple(plan, menu), false)
  assert.equal(simple(parse('射击'), menu), false)
  for (const text of [
    '不要射击',
    '如果有人来就鸣笛',
    '拾取扳手，然后毁掉世界',
    '',
    Array(11).fill('拾取扳手').join('，'),
  ]) {
    assert.equal(parse(text), null)
  }
  assert.deepEqual(s, before)
  s.paused = true
  for (const action of plan) order(s, action)
  assert.equal(s.flags.radio, undefined)
  s.paused = false
  step(s, input, 10)
  assert(s.flags.help && s.flags.radio)
})

const origin = 'http://127.0.0.1:41329'
// Feed Node-style request/response streams directly to the production router.
function client(route) {
  let cookie = ''
  return async (op, data = {}, callback = false) => {
    const req = Object.assign(Readable.from([JSON.stringify(data)]), {
      method: callback ? 'GET' : 'POST',
      url: callback ? op : '/world/' + op,
      socket: { localPort: 41329, remoteAddress: '127.0.0.1' },
      headers: { host: origin.slice(7), origin, 'content-type': 'application/json', cookie },
    })
    const res = new EventEmitter()
    let status, body, location
    res.setHeader = (name, value) => {
      if (name === 'Set-Cookie') cookie = value.split(';')[0]
    }
    res.writeHead = (code, headers) => {
      status = code
      location = headers.Location
    }
    res.end = (value) => {
      if (value) body = JSON.parse(value)
    }
    await route(req, res)
    return { status, body, location }
  }
}
function provider() {
  // Self-contained fixture, freshly generated on every run. No existing identity is consulted.
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const base64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const api = {
    calls: [],
    nonce: '',
    reply: { steps: ['help', 'radio'], idea: '先请同伴掩护。' },
    hold: null,
  }
  api.fetch = async (url, options) => {
    if (url.endsWith('/token')) {
      const head = base64({ alg: 'RS256', kid: 'fixture' })
      const body = base64({
        sub: 'qa',
        iss: 'https://auth.openai.com',
        exp: Math.floor(Date.now() / 1000) + 600,
        aud: 'qa-road',
        nonce: api.nonce,
      })
      const jwt = head + '.' + body
      return Response.json({
        access_token: 'qa-only',
        expires_in: 600,
        scope: 'openid chatgpt.tokens.use.direct',
        id_token: jwt + '.' + sign('RSA-SHA256', Buffer.from(jwt), privateKey).toString('base64url'),
      })
    }
    if (url.endsWith('/jwks.json')) {
      return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'fixture', use: 'sig' }] })
    }
    if (url.endsWith('/models')) return Response.json({ models: [{ visibility: 'list', slug: 'qa' }] })
    assert.equal(url, 'https://api.openai.com/v1/responses')
    const payload = JSON.parse(options.body)
    api.calls.push(payload)
    const reply = typeof api.reply === 'string' ? api.reply : JSON.stringify(api.reply)
    if (api.hold) {
      const pending = api.hold
      api.hold = null
      pending.started.resolve(options.signal)
      // Deliberately return the stale result even after cancellation.
      await pending.release.promise
    }
    const chunk = { type: 'response.output_text.delta', delta: reply }
    const end = { type: 'response.completed', response: { usage: { total_tokens: 0 } } }
    return new Response([chunk, end].map((x) => 'data: ' + JSON.stringify(x) + '\n\n').join(''))
  }
  return api
}
test('公路行动路由与隔离模拟提供方', { timeout: 15000 }, async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'qa-road-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const api = provider()
  const route = createWorldRoute(folder, api.fetch)
  const send = client(route)
  const request = {
    text: '先掩护我再修电台',
    scene: '加油站 · 徒步',
    model: 'qa',
    account: 'none',
    choices: [
      { id: 'help', label: '请求掩护', hint: '请求支援', memory: 'PRIVATE_MEMORY' },
      { id: 'radio', label: '修复电台', hint: '重新接线' },
      { id: 'not valid', label: 'PRIVATE_LABEL', hint: 'PRIVATE_HINT' },
    ],
    log: ['PRIVATE_LOG'],
    save: { bag: 'PRIVATE_BAG' },
    thoughts: ['PRIVATE_MIND'],
    world: { id: 'PRIVATE_SAVE' },
  }
  const road = (overrides = {}) => send('road', { ...request, ...overrides })
  await t.test('未登录与未授权时禁止模型调用', async () => {
    assert.equal((await road()).status, 401)
    assert.equal((await send('status')).status, 200)
    assert.equal((await road()).status, 400)
    assert.equal(api.calls.length, 0)
  })
  // Follow the local callback contract without navigating to the supplied authorization URL.
  const startup = await send('login', { seat: 'me' })
  const params = new URL(startup.body.url).searchParams
  api.nonce = params.get('nonce')
  const cb = new URLSearchParams({ client_id: 'qa-road', state: params.get('state'), code: 'qa-only' })
  const auth = await send('/auth/callback?' + cb, {}, true)
  assert.equal(auth.status, 303)
  request.account = new URLSearchParams(auth.location.split('#')[1]).get('account')
  assert(request.account)
  await t.test('隔离其他会话，空列表、未知模型不调用生成', async () => {
    const other = client(route)
    await other('status')
    assert.equal((await other('road', request)).status, 400)
    assert.equal((await road({ choices: [] })).status, 400)
    assert.equal((await road({ model: 'not-available' })).status, 400)
    assert.equal(api.calls.length, 0)
  })
  await t.test('仅发送可见的场景、指令和有限卡牌，不传存档、内心或日志', async () => {
    api.reply = {
      steps: ['help', 'radio'],
      idea: '先请求掩护。',
      speech: 'PRIVATE_SPEECH',
      result: { hp: 100 },
    }
    const r = await road()
    assert.equal(r.status, 200)
    assert.deepEqual(r.body, { steps: ['help', 'radio'], idea: '先请求掩护。', speech: '' })
    const payload = api.calls.at(-1)
    assert.equal(payload.store, false)
    assert.equal(payload.input.length, 1)
    assert.doesNotMatch(JSON.stringify(payload), /PRIVATE_/)
    assert.deepEqual(JSON.parse(payload.input[0].content), {
      text: request.text,
      scene: request.scene,
      choices: request.choices.slice(0, 2).map(({ id, label, hint }) => ({ id, label, hint })),
    })
    const choices = Array.from({ length: 60 }, (_, i) => ({
      id: 'item:' + i,
      label: '甲'.repeat(60),
      hint: '乙'.repeat(100),
    }))
    api.reply = { steps: ['item:44'] }
    assert.equal((await road({ choices, text: '文'.repeat(320), scene: '景'.repeat(80) })).status, 200)
    const input = JSON.parse(api.calls.at(-1).input[0].content)
    assert.equal(input.choices.length, 45)
    assert(input.choices.every((x) => x.hint.length <= 85 && x.label.length <= 40))
    assert(input.text.length <= 280 && input.scene.length <= 70)
    api.reply = { steps: ['item:45'] }
    assert.equal((await road({ choices })).status, 400)
  })
  await t.test('整批拒绝未列出的行动、超长序列、格式错误，仅交谈可返回台词', async () => {
    for (const reply of [
      { steps: ['help', 'world:sell'] },
      { steps: ['talk'] },
      { steps: Array(7).fill('help') },
      { steps: [{ id: 'help' }] },
      'not json',
    ]) {
      api.reply = reply
      const r = await road()
      assert.equal(r.status, 400)
      assert.deepEqual(Object.keys(r.body), ['error'])
    }
    api.reply = { steps: ['talk'], idea: '试着询问', speech: '你好\n' + '啊'.repeat(120) }
    const r = await road({ choices: [{ id: 'talk', label: '交谈', hint: '询问同伴' }] })
    assert.equal(r.status, 200)
    assert.equal(r.body.speech.length, 110)
    assert(!r.body.speech.includes('\n'))
  })
  await t.test('并发限制和取消后迟到回复均不影响新指令', async () => {
    const held = { started: Promise.withResolvers(), release: Promise.withResolvers() }
    api.hold = held
    api.reply = { steps: ['radio'], idea: '过时方案' }
    const stale = road()
    const signal = await Promise.race([
      held.started.promise,
      stale.then(() => {
        throw Error('未到达模拟提供方')
      }),
    ])
    assert.equal((await road()).status, 400)
    assert.equal((await send('cancel')).status, 200)
    assert(signal.aborted)
    api.reply = { steps: ['help'], idea: '新方案' }
    assert.deepEqual((await road()).body.steps, ['help'])
    held.release.resolve()
    const response = await stale
    assert.equal(response.status, 400)
    assert.doesNotMatch(JSON.stringify(response.body), /过时方案/)
    assert.deepEqual((await send('status')).body.saves, [])
  })
})
