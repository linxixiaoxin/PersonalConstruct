// Explicitly opt in. Three billable requests using only a temporary account and fictional dialogue.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { changesOf } from '../src/world/engine.ts'
if (!process.argv.includes('--real')) throw Error('Pass --real to spend three model calls.')
process.env.GAME_DIR = process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'live-provider-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH })
try {
  const p = await browser.newPage()
  const api = async (op, data = {}) => {
    const res = await p.request.post(base + '/play/' + op, {
      headers: { origin: base },
      data,
      timeout: 40000,
    })
    const r = await res.json()
    assert.ok(res.ok() && !r.error && !r.guest, r.error || op)
    return r
  }
  await api('register', { name: '静听实测', password: 'isolated-game-qa-123' })
  await p.goto(base + '/?online#world=live')
  await p.locator('.cwListen').waitFor()
  const id = (await api('status')).saves[0].id
  const get = async () => (await api('get', { id })).world
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  p.setDefaultTimeout(55000)
  let calls = 0
  p.on('request', (r) => {
    if (r.url().endsWith('/propose')) calls++
  })
  const lines = p.locator('.cwLine')
  const start = (await get()).log.length
  await p.locator('.cwStatus i').waitFor()
  await click('API 静听')
  await p.getByLabel('本次请求上限').selectOption('3')
  await click('开始 API 静听')
  const waitForTurn = async (n) => {
    await Promise.race([
      lines.nth(n - 1).waitFor(),
      p
        .locator('.cwIssue')
        .waitFor()
        .then(async () => {
          throw Error(await p.locator('.cwIssue').innerText())
        }),
    ])
  }
  await waitForTurn(start + 2)
  await p
    .locator('.cwCompose textarea')
    .fill('蓝妈妈，你还记得刚才说怕打断别人吗？要是现在有人安静下来，你会怎么做？')
  await click('对蓝妈妈说')
  await click('发言')
  await waitForTurn(start + 4)
  await p.locator('.cwApiStart').waitFor()
  const world = await get()
  assert.equal(calls, 3)
  const generated = world.log.slice(start).filter((e) => e.autonomous)
  assert.equal(generated.length, 3)
  assert.notEqual(generated[0].who, generated[1].who)
  assert.equal(generated[2].who, 'L')
  for (const e of generated) {
    assert.ok(e.model && e.body && e.who !== 'me' && e.who !== e.to)
    if (e.recall) assert.ok(world.log.slice(0, world.log.indexOf(e)).some((x) => x.id === e.recall))
    console.log(
      'PASS',
      e.model,
      e.who,
      '→',
      e.to,
      e.body,
      'changes',
      changesOf(e).length,
      'recall',
      !!e.recall,
    )
  }
  await p.reload()
  await lines.nth(world.log.length - 1).waitFor()
  assert.equal(await p.locator('.cwMotive').filter({ hasText: 'API' }).count(), 3)
  console.log('PASS real continuous API through browser, interruption, request limit and reload')
} finally {
  await browser.close()
  server.close()
}
