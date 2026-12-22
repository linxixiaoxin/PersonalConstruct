// Explicitly opt in. Two billable requests using only a temporary account and fictional dialogue.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { minds } from '../src/world/minds.ts'
import { nightPrompt, readNight } from '../world/overnight.mjs'
import { stateOf, promptFor, changesOf } from '../src/world/engine.ts'
if (!process.argv.includes('--real')) throw Error('Pass --real to spend two model calls.')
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
  const site = process.env.NIGHT_SITE
  if (site)
    await p.route('**/play/*', async (route) => {
      const r = route.request()
      const res = await p.request.post(base + new URL(r.url()).pathname, {
        headers: { origin: base },
        data: r.postDataJSON(),
      })
      await route.fulfill({ status: res.status(), json: await res.json() })
    })
  await p.goto((site || base + '/') + '?online#world=live')
  await p.locator('.cwListen').waitFor()
  const id = (await api('status')).saves[0].id
  const get = async () => (await api('get', { id })).world
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  p.setDefaultTimeout(55000)

  const old = await get()
  await p.locator('.cwStatus i').waitFor()
  await click('散场')
  await click('API 散场')
  const response = p.waitForResponse((r) => r.url().endsWith('/night'))
  await p.getByRole('button', { name: /调用 API 生成/ }).click()
  const data = await (await response).json()
  assert.ok(!data.error, data.error)
  await p
    .getByText(/返场时/)
    .first()
    .waitFor()
  await p.reload()
  await p.locator('.cwListen').waitFor()
  await click('散场')
  await p
    .getByText(/返场时/)
    .first()
    .waitFor()
  const w = await get(),
    e = w.log.at(-1)
  assert.equal(w.log.length, old.log.length + 1)
  assert.equal(e.kind, 'meet')
  assert.ok(e.model)
  const pages = Object.entries(e.night)
  assert.equal(pages.length, 9)
  assert.equal(changesOf(e).length, 9)
  assert.equal(pages.filter(([, n]) => n.mail.length === 2).length, 2)
  for (const [id, n] of pages) {
    const m = minds(w).by[id]
    assert.ok(n.wish && n.diary && n.life)
    assert.equal(m.desire, n.wish)
    assert.equal(m.mood, n.feeling)
    assert.equal(m.memory.at(-1).meaning, n.diary)
    assert.notDeepEqual(stateOf(w).get(id, n.peer).scores, stateOf(old).get(id, n.peer).scores)
  }
  const input = promptFor(w).input
  assert.deepEqual(input.inner.night, e.night[input.self.id])
  for (const [id, n] of pages) {
    if (id !== input.self.id) assert.ok(!JSON.stringify(input).includes(n.diary))
    assert.ok(!JSON.stringify(nightPrompt(w)).includes(n.diary))
  }
  assert.throws(() => readNight(w, '{}', 'bad'))
  console.log(
    'PASS',
    e.model,
    '9 diaries, life events, wishes, memories, directed changes, pair chat and reload',
    pages.map(([id, n]) => id + ':' + n.feeling + ' ' + n.stance).join(' '),
  )
  console.log(input.inner.night.life, input.inner.night.diary)
  const model = (await api('models')).models[0].id
  const next = await api('next', { id, seat: 'me', rev: w.log.length, model })
  const turn = next.world.log.at(-1)
  assert.equal(turn.who, input.self.id)
  assert.ok(turn.model)
  console.log('PASS next meeting', turn.model, turn.who, turn.body)
} finally {
  await browser.close()
  server.close()
}
