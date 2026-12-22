import { chromium } from 'playwright'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { afterHours, threads } from '../src/world/afterHours.ts'
import { scene, quietTurns } from '../src/world/chapters.ts'
assert.deepEqual(quietTurns('020000002002'), [])
assert.deepEqual(quietTurns('200102'), [0])
import { ensemble } from '../world/ensemble.mjs'
for (const route of ['000000000000', '111111111111', '222222222222', '010202110012']) {
  const { logs } = afterHours(route)
  const knowledge = threads.map((t) => new Set([t.owner]))
  for (const l of logs) {
    assert(knowledge[l.topic].has(l.from))
    if (l.to) {
      assert(!knowledge[l.topic].has(l.to))
      knowledge[l.topic].add(l.to)
    }
  }
  for (let n = 0; n < 12; n++) {
    assert.deepEqual(scene(route, n), scene(route.slice(0, n), n))
    assert.deepEqual(
      afterHours(route.slice(0, n)).logs,
      logs.filter((l) => l.night <= n),
    )
  }
}
assert.equal(afterHours('00000').known[1].size, 1)
assert.equal(afterHours('00000').logs.filter(l=>l.topic===0).length,1)
assert.equal(afterHours('00010').known[1].size, 3)
assert.notEqual(scene('00000', 5)[4][2][0], scene('00010', 5)[4][2][0])
let stored
const db = {
  getWithMetadata: () => structuredClone(stored),
  setJSON: (key, data) => {
    stored = { data: structuredClone(data), etag: 'v' }
    return { modified: true }
  },
}
const { code } = await ensemble(db, 'a', { action: 'create' }, 0)
const act = (id, action, more = {}) => ensemble(db, id, { action, code, ...more }, 1)
for (const id of 'bcdef') await act(id, 'join')
await assert.rejects(act('g', 'join'))
await assert.rejects(act('b', 'start'))
await act('a', 'start')
await assert.rejects(act('g', 'read'))
await assert.rejects(ensemble(db, 'a', { action: 'read', code }, 86400001))
for (let at = 0; at < 12; at++) {
  for (const [i, id] of [...'abcdef'].entries()) {
    await act(id, 'vote', { at, pick: i % 3 })
    if (i === 0) {
      await assert.rejects(act(id, 'vote', { at, pick: 1 }))
      const other = await act('b', 'read')
      assert.equal(other.mine, null)
      assert(!('votes' in other))
      assert.equal(other.path.length, at)
    }
  }
}
const final = await act('a', 'read')
assert.equal(final.phase, 'done')
assert.equal(final.path, '012012012012')
await act('a', 'leave')
await assert.rejects(act('b', 'read'))
const second = await ensemble(db, 'a', { action: 'create' }, 10)
const change = (id, action, more = {}) =>
  ensemble(db, id, { action, code: second.code, ...more }, 11)
await change('b', 'join')
await change('a', 'start')
await change('a', 'vote', { at: 0, pick: 2 })
await change('b', 'leave')
assert.equal((await change('a', 'read')).phase, 'waiting')
await change('b', 'join')
await change('a', 'start')
assert.equal((await change('b', 'vote', { at: 0, pick: 1 })).path, '2')
assert.equal((await change('a', 'join')).size, 2)
console.log('PASS secret provenance, route isolation, six-seat ballot, ties, expiry, closure')
process.env.GAME_DIR = mkdtempSync(join(tmpdir(), 'ensemble-'))
process.env.WORLD_DIR = join(process.env.GAME_DIR, 'world')
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
})
const errors = []
try {
  async function seat(name, width) {
    const p = await browser.newPage({ viewport: { width, height: 850 } })
    p.setDefaultTimeout(20000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(base + '/?online#world=ensemble')
    await p.getByText('第一次来？注册账号').click()
    await p.locator('[name=name]').fill(name)
    await p.locator('[name=password]').fill('fixture-only-293A')
    await p.getByText('注册并开始', { exact: true }).click()
    await p.locator('.tnTeam').waitFor()
    return p
  }
  const a = await seat('一号', 320),
    b = await seat('二号', 950)
  await a.getByText('创建房间', { exact: true }).click()
  const invite = await a.locator('code').innerText()
  await b.locator('.tnTeam input').fill(invite)
  await b.getByText('加入房间', { exact: true }).click()
  await a.getByText('开始围坐').click()
  await b.getByText('第一次围坐').waitFor()
  await a.locator('.tnChoice').first().click()
  await a.getByText('1 / 2 人已投票').waitFor()
  await b.locator('.tnChoice').nth(1).click()
  for (const p of [a, b]) {
    await p.getByText('散场后的雨').waitFor()
    assert.equal(await p.locator('.tnObserve h2').innerText(), '问她想听什么')
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await b.reload()
  await b.getByText('散场后的雨').waitFor()
  await a.getByText('关闭房间', { exact: true }).click()
  await a.getByText('确定关闭', { exact: true }).click()
  await b.getByText('房间已关闭或过期。').waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS two independent accounts, join, poll, voting, reload and close')
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
