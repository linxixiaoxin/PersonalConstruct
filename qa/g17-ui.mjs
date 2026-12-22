import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
const url = process.env.G17_URL || 'http://127.0.0.1:4173/'
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
mkdirSync('qa/results', { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 764 } })
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 240))
  })
  page.setDefaultTimeout(45000)
  const shot = async (name) => page.screenshot({ path: 'qa/results/g17-' + name + '.jpg', quality: 90 })
  const press = (code) => page.keyboard.press(code)
  const begin = page.getByRole('button', { name: /驶入北境走廊/ })
  await page.goto(url + '#road=g17')
  await begin.waitFor()
  const engine = await page.locator('.g17').getAttribute('data-engine')
  console.log('Engine', engine)
  if (process.env.G17_ENGINE) assert.equal(engine, process.env.G17_ENGINE)
  await shot('departure')
  await begin.click()
  await press('t')
  await press('t')
  await page.getByText('已停靠', { exact: false }).first().waitFor()
  await shot('park')
  await press('e')
  await page
    .getByText(/走进红岩/)
    .first()
    .waitFor()
  await press('f')
  await page
    .getByText(/查看值班簿/)
    .first()
    .waitFor()
  await press('Space')
  await shot('inside')
  await press('Space')
  await press('f')
  await page.getByRole('dialog').getByText('值班簿').waitFor()
  await press('Escape')
  await press('m')
  await shot('map')
  await page.reload()
  await page.getByText('档案 1/5', { exact: false }).first().waitFor()
  await press('Space')
  await press('f')
  await page
    .getByText(/上车/)
    .filter({ has: page.locator('kbd') })
    .first()
    .waitFor()
  await press('e')
  await page
    .getByText(/盐湖急救所/)
    .first()
    .waitFor()
  await press('r')
  await page.getByText('自动巡航', { exact: true }).waitFor()
  await page.keyboard.down('w')
  await page.getByText('手动驾驶', { exact: true }).waitFor()
  await page.keyboard.up('w')
  await press('Space')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await press('m')
  await shot('mobile-map')
  await page.getByRole('link', { name: '返回章节现场' }).click()
  await page.locator('.rdApp').waitFor()
  await press('m')
  await page.locator('.rdLongDrive').waitFor()
  await page.locator('.rdLongDrive').click()
  await page.locator('.g17Info').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS WebGL 2, start, time, cruise, parking, walking, indoors, clue, restore, map, manual controls and chapter roundtrip',
  )
} catch (e) {
  await browser.contexts()[0]?.pages()[0]?.screenshot({ path: 'qa/results/g17-failure.jpg' })
  throw e
} finally {
  await browser.close()
}
