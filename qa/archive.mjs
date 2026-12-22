import { chromium } from 'playwright'
import { once } from 'node:events'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
process.env.GAME_DIR = process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'archive-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const home = process.argv[2] || 'http://127.0.0.1:' + server.address().port + '/'
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH })
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 845 } })
  const errors = [],
    calls = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (r.method() === 'POST') calls.push(r.url())
  })
  await p.goto(home + '#world=rounds')
  await p.waitForSelector('.seasonNights')
  const season = JSON.parse(readFileSync('src/world/season.json', 'utf8'))
  assert.equal(season.length, 12)
  await p.locator('.seasonPanel summary').click()
  await p.getByLabel('追踪人物').selectOption('Z')
  for (const [i, night] of season.entries()) {
    await p.locator('.seasonNights button').nth(i).click()
    assert.equal(await p.getByLabel('追踪人物').inputValue(), 'Z')
    assert.equal(await p.locator('.seasonScores b').count(), 4)
    assert.deepEqual(
      await p.locator('article p').allTextContents(),
      night.lines.map(
        (e) => (e.kind === 'speech' ? '' : e.kind === 'silent' ? '停顿 · ' : '动作 · ') + e.body,
      ),
    )
    if (i > 0)
      assert.ok(
        (await p.locator('.seasonPanel').innerText()).includes(
          night.profiles.find((x) => x.id === 'Z').page.diary,
        ),
      )
  }
  const ref = season
    .flatMap((n) => n.lines.map((e, i) => ({ ...e, night: n.night, i })))
    .find((e) => e.refNight && e.refNight !== e.night)
  assert.ok(ref)
  await p
    .locator('.seasonNights button')
    .nth(ref.night - 1)
    .click()
  await p.locator('#turn-' + (ref.i + 1) + ' .raRef').click()
  await p.locator('#turn-' + ref.ref + '.selected').waitFor()
  assert.ok(p.url().includes('run=night' + ref.refNight + '&turn='))
  await p.reload()
  await p.locator('#turn-' + ref.ref + '.selected').waitFor()
  await p.evaluate(() => window.scrollTo(0, 0))
  await p.screenshot({ path: 'qa/results/season-mobile.jpg' })
  await p.getByText('早期四组', { exact: false }).click()
  await p.waitForSelector('.raRuns')
  const runs = JSON.parse(readFileSync('src/world/test-rounds.json', 'utf8')).reverse()
  for (const [i, r] of runs.entries()) {
    await p.locator('.raRuns button').nth(i).click()
    assert.deepEqual(
      await p.locator('article p').allTextContents(),
      r.lines.map(
        (e) => (e.kind === 'speech' ? '' : e.kind === 'silent' ? '停顿 · ' : '动作 · ') + e.body,
      ),
    )
  }
  await p.locator('.raRuns button').first().click()
  await p.getByText('看潜台词', { exact: true }).click()
  assert.equal(await p.locator('.raNote').count(), 30)
  await p.getByLabel('筛选发言人').selectOption('X')
  assert.equal(
    await p.locator('article').count(),
    runs[0].lines.filter((e) => e.who === 'X').length,
  )
  await p.getByLabel('跳到轮次').selectOption('16')
  await p.locator('#turn-16.selected').waitFor()
  await p.reload()
  await p.locator('#turn-16.selected').waitFor()
  await p.locator('.raRef').first().click()
  for (const width of [320, 390, 1366]) {
    await p.setViewportSize({ width, height: 850 })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    if (width === 390) {
      await p.evaluate(() => window.scrollTo(0, 0))
      await p.screenshot({ path: 'qa/results/archive-mobile.jpg' })
    }
  }
  assert.deepEqual(calls, [])
  assert.deepEqual(errors, [])
  console.log('PASS 12 meetings, 106 + 110 turns, profiles, filters, subtext, backlinks, direct links, no POSTs or overflow')
} finally {
  await browser.close()
  server.close()
}
