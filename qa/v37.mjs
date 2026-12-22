import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.GAME_DIR = process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'lab37-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const real = process.argv.includes('--real')
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH })
try {
  const p = await browser.newPage({ viewport: { width: 1380, height: 960 } })
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 140))
  })
  const api = async (op, data = {}) => {
    const res = await p.request.post(base + '/play/' + op, { headers: { origin: base }, data })
    assert.ok(res.ok())
    return res.json()
  }
  if (real) await api('register', { name: '实验室测试', password: 'secret-test-account-123' })
  const home = process.env.V37_SITE || base + '/?online'
  const snap = (name) => p.screenshot({ path: 'qa/results/v37' + name + '.jpg' })
  await p.goto(home + '#world=experiment')
  await p.locator('.exGo').waitFor()
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  if (real) {
    await p.getByLabel('额外 API 句数').selectOption('2')
    await p.getByLabel('AI 评审与调参建议').check()
  } else {
    await click('成员缺席')
    await click('散场私信')
    await click('介入分歧')
    await click('质疑带领者')
  }
  await p.locator('.exGo').click()
  await p.locator('.exResults,[role=alert]').first().waitFor({ timeout: 130000 })
  console.log(await p.locator('[role=alert]').allTextContents())
  await snap('desktop')
  const r = await p.evaluate(() => JSON.parse(localStorage.getItem('circle.37.trials')))
  assert.ok(r)
  console.log(r.tests, r.before, r.after, r.pass, r.calls, r.judge, r.errors)
  if (real) {
    writeFileSync('qa/results/v37-real.json', JSON.stringify(r))
    assert.equal(r.calls, 3)
    assert.ok(r.judge)
    assert.equal(r.trials.at(-1).w.log.filter((x) => x.model).length, 2)
    assert.equal((await api('status')).saves.length, 0)
  } else {
    assert.equal(r.calls, 0)
    assert.equal(r.trials.length, 6)
    assert.equal(r.pair.length, 24)
    const log = r.trials[4].w.log
    assert.ok(!log.slice(log.findIndex((x) => x.kind === 'meet')).some((x) => x.who === 'Z'))
  }
  await p.reload()
  await p.getByLabel('实验回放').selectOption('1')
  await click('播放演变 ↗')
  await p.getByLabel('关系维度').selectOption('2')
  await click('内心')
  await click('播放演变')
  await p.waitForTimeout(1250)
  await click('暂停演变')
  await snap('pulse')
  await p.setViewportSize({ width: 360, height: 790 })
  await click('关系')
  await snap('mobile')
  for (const el of ['.vPulse', '.exShell'])
    assert.ok(await p.locator(el).evaluate((x) => x.scrollWidth <= x.clientWidth + 2), el)
  await p.keyboard.press('Escape')
  if (r.pass) await click('应用候选参数')
  await click('还原实验前参数')
  assert.equal(await p.evaluate(() => localStorage.getItem('circle.37.preset')), null)
  await p.goto(home + '#world=rounds&lab=37')
  await p.locator('.raLab[open]').waitFor()
  assert.ok((await p.locator('.raLab').innerText()).includes('我只说自己的'))
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  assert.deepEqual(errors, [])
  console.log('PASS V3.7')
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
