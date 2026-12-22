// Exercise every terrain at a reproducible point in an isolated browser profile.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Journey } from '../src/gates/road/world.ts'
import { freshRoad } from '../src/gates/road/sim.ts'
import { realms } from '../src/gates/catalog.ts'

process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'road-sites-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/#road'
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
mkdirSync('qa/results', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const p = await browser.newPage({ viewport: { width: 1240, height: 740 } })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(45000)
  const data = new Map()
  const j = new Journey({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  })
  const snapshot = async (name) => {
    await p.waitForFunction(() => document.querySelector('.rdStage canvas:not([hidden])')?.width > 340)
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    await p.screenshot({ path: 'qa/results/road-' + name + '.jpg', quality: 92 })
  }
  await p.goto(url)
  await p.locator('.rdStart').waitFor()
  assert.equal(await p.locator('canvas[aria-label="公路实景"]:visible').count(), 1)
  await snapshot('departure')
  await p.keyboard.down('w')
  await p.getByText('手动驾驶', { exact: true }).first().waitFor()
  await p.keyboard.up('w')
  await p.keyboard.down('x')
  await p.waitForFunction(() => document.querySelector('.rdDial b').textContent === '00')
  await p.keyboard.up('x')
  await p.keyboard.press('Space')
  await p.locator('.rdTactic').waitFor()
  // Seed each independent case at its entrance. Only the in-memory QA store is used.
  for (let i = 0; i < 5; i++) {
    j.t.focus = j.t.carSite = j.hero.site = i
    j.t.sites[i] = freshRoad(i)
    const r = j.road
    r.time = 10
    Object.assign(r.car, { x: 2, y: 71, velocity: 0, cruise: false })
    Object.assign(r.hero, { x: 2, y: 71 })
    if (i === 0) {
      r.time = 94
      r.storm = 1
    }
    assert.ok(j.save())
    await p.goto('about:blank')
    const screen = await browser.newPage({ viewport: { width: 950, height: 600 } })
    screen.on('pageerror', (e) => errors.push(e.message))
    await screen.addInitScript(
      (entries) => {
        if (location.protocol === 'http:') for (const [k, v] of entries) localStorage.setItem(k, v)
      },
      [...data],
    )
    await screen.goto(url)
    await screen.getByText(realms[0].episodes[i][0], { exact: true }).first().waitFor({ timeout: 45000 })
    await screen.waitForFunction(() => document.querySelector('canvas[aria-label="公路实景"]')?.width > 350)
    await screen.screenshot({ path: 'qa/results/road-site-' + i + '.jpg', quality: 89 })
    await screen.close()
  }
  assert.deepEqual(errors, [])
  console.log('PASS WebGL2, manual takeover, braking, storm and all five episode environments')
} finally {
  await browser.close()
  server.close()
}
