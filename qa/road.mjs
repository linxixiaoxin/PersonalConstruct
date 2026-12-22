import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright'

process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'road-game-'))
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
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(45000)
  const k = (code) => page.keyboard.press(code)
  const shot = async (name) => {
    await page.waitForFunction(() => document.querySelector('.rdStage canvas:not([hidden])')?.width > 340)
    await page.screenshot({ path: 'qa/results/drive-' + name + '.jpg', quality: 92 })
  }
  await page.goto(url)
  await page.locator('.rdStart').waitFor()
  await shot('start')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => document.querySelector('.rdStage canvas:not([hidden])').width < 800)
  await shot('mobile')
  await page.locator('.rdStart button').tap()
  await page.locator('.rdStick').waitFor()
  await page.setViewportSize({ width: 1366, height: 768 })
  await k('Digit3')
  await page.getByText('手动驾驶', { exact: true }).first().waitFor()
  await k('Digit1')
  await k('e')
  await page.locator('.rdApp.onFoot').waitFor()
  await shot('foot')
  await k('Space')
  await page.locator('.rdTactic').waitFor()
  await k('Enter')
  await page.locator('textarea').fill('走到维修间，然后包扎')
  await page.getByText('本地解析', { exact: true }).click()
  await page.getByText('加入战术队列', { exact: true }).click()
  await page.waitForFunction(() => document.querySelectorAll('.rdTactic .rdQueue>div').length === 2)
  await k('k')
  await k('b')
  await page.locator('.rdLog button').filter({ hasText: '手动存档' }).first().click()
  assert.equal(await page.locator('.rdTactic .rdQueue>div').count(), 2)
  await page.reload()
  await page.locator('.rdTactic').waitFor()
  assert.equal(await page.locator('.rdTactic .rdQueue>div').count(), 2)
  await page.getByRole('button', { name: '删除动作' }).last().click()
  await k('Space')
  await page.getByText(/已在避风区/).waitFor()
  await k('Space')
  await shot('shelter')
  await k('b')
  assert.equal(await page.locator('.rdPanel .rdList').first().locator('button').count(), 2)
  await page.getByText('公路地图', { exact: true }).click()
  await shot('map')
  assert.deepEqual(errors, [])
  console.log(
    'PASS Web UI · touch, cruise, exploration, command preview, tactical copy, save reload, shelter and route map',
  )
} finally {
  await browser.close()
  server.close()
}
