import { chromium } from 'playwright'
import { existsSync, mkdtempSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const site = process.argv[2]
let server
if (!site) {
  process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'original-qa-'))
  ;({ default: server } = await import('../server.mjs'))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
}
const base = site || 'http://127.0.0.1:' + server.address().port + '/'
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
})
const p = await browser.newPage({ viewport: { width: 1360, height: 820 }, reducedMotion: 'reduce' })
p.setDefaultTimeout(30000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
const el = (s) => p.locator(s)
const see = async (s) => el(s).first().waitFor()
const hit = async (s) => el(s).first().click()
const fit = async () =>
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), p.url())
async function shot(name) {
  await p.waitForLoadState('networkidle')
  await fit()
  await p.screenshot({
    path: 'qa/results/wy-' + (site ? 'web-' : '') + name + '.jpg',
    quality: 83,
    fullPage: true,
  })
}
const events = JSON.parse(readFileSync('src/data/book.json', 'utf8')).scenes.flatMap((s) => s.events)
const names = ['蓝妈妈', '韩教育', '曹人类', '高热忱', '权灵感', '董英才', '许不知', '张孤单', '带领者']
try {
  mkdirSync('qa/results', { recursive: true })
  await p.goto(base)
  await see('.wyHero')
  assert.equal(await el('.wyHero h1').innerText(), '忘忧十二夜')
  await shot('home')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('phone')
  await hit('.wyModes a')
  await see('.wyPicks')
  await shot('guess')
  await hit('.wyPicks button')
  await see('.wyResult')
  await hit('.wyEnd button')
  await el('.wyPicks button').last().click()
  await p.reload()
  await see('.wyResult')
  assert.match(await el('.wyResult').innerText(), /第一次选择/)
  await hit('.wyEnd .wyMain')
  await see('button.wyMain')
  assert.equal(await el('.wyLine').count(), 0)
  const answers = new Set()
  for (let i = 1; i <= 36; i++) {
    await p.goto(base + '#listen=' + i)
    await p.waitForFunction(
      (i) => document.querySelector('.wyParts [aria-current]')?.hash === '#listen=' + i,
      i,
    )
    if (await el('button.wyMain').count()) await hit('button.wyMain')
    await see('.wyPicks')
    if (!(await el('.wyResult').count())) await hit('.wyPicks button')
    await see('.wyResult')
    const hash = await el('.wyResult + .wyEnd a[target]').getAttribute('href')
    const id = new URL(hash, base).hash.slice(4).split('&')[0]
    const e = events.find((x) => x.id === id)
    assert.equal(e.kind, '>')
    assert.equal(await el('.wyResult .wyLine p').innerText(), e.text)
    assert.equal((await el('.wyPicks .right').innerText()).trim(), names['LHCGQDXZT'.indexOf(e.who)])
    assert.equal(new Set(await el('.wyPicks button').allTextContents()).size, 3)
    answers.add(id)
    await fit()
  }
  assert.equal(answers.size, 36)
  assert.equal(await p.evaluate(() => localStorage.getItem('twelve-read')), null)
  console.log('PASS 36 source-linked interactions, spoiler gate, first guess, isolated progress')
  await p.goto(base)
  await hit('.wyLaunch .wyMain')
  await see('.siteHead')
  await p.goto(base)
  await hit('.wyOther [href="/#life=home"]')
  await see('.hmCover')
  await hit('.hmLogo')
  await hit('.wyOther [href="/#gates"]')
  await see('.gtHero')
  await hit('.gtTop a')
  await hit('.wyStory')
  await see('.tnChoice')
  await hit('.tnChoice')
  await see('.tnNext')
  await p.reload()
  await see('.tnNext')
  await hit('.tnExtras a[href="/"]')
  await hit('.wyModes [href*="circle"]')
  await see('.pgGate')
  await fit()
  assert.deepEqual(errors, [])
  console.log('PASS home / reader / human / gates / classic story / multiplayer', base)
} finally {
  await browser.close()
  server?.close()
}
