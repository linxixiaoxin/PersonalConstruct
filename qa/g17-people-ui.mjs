import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const url = (process.env.G17_URL ?? 'http://127.0.0.1:4173/') + '#road=g17'
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
mkdirSync('qa/results', { recursive: true })
const viewport = { width: 1240, height: 760 }
let page
const ready = async (context) => {
  page = await context.newPage()
  page.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  page.setDefaultTimeout(40000)
  await page.goto(url)
  await page.locator('.g17Info').waitFor()
}
const shot = (name) => page.screenshot({ path: 'qa/results/g17-people-' + name + '.jpg', quality: 90 })
const press = (code) => page.keyboard.press(code)
const click = (name) => page.getByRole('button', { name, exact: true }).click()
try {
  const context = await browser.newContext({ viewport })
  await ready(context)
  await press('n')
  await page.locator('.g17Person').first().waitFor()
  assert.equal(await page.locator('.g17Person').count(), 4)
  await click('人物 0/20')
  assert.equal(await page.locator('.g17Person').count(), 20)
  await page.getByLabel('按常驻地筛选').selectOption('4')
  assert.equal(await page.locator('.g17Person').count(), 4)
  await press('Escape')
  await press('Space')
  await press('t')
  await page
    .getByText(/已停靠/)
    .first()
    .waitFor()
  await press('t')
  await press('t')
  await press('e')
  await page
    .getByText(/走进红岩/)
    .first()
    .waitFor()
  await shot('forecourt')
  await press('f')
  await page
    .getByText(/查看值班簿/)
    .first()
    .waitFor()
  await page.locator('.g17Name').filter({ hasText: '林晚' }).waitFor()
  await shot('room')
  await click('走近林晚')
  await page.locator('.g17Biography').waitFor()
  assert.equal(await page.locator('.g17Relation').count(), 0)
  await click('听听来历')
  assert.equal(await page.locator('.g17Relation').count(), 2)
  await click('一起备货')
  await page.getByText('今天已帮过忙', { exact: true }).waitFor()
  await shot('profile')
  await click('捎走电芯')
  await page.locator('.g17Speech').filter({ hasText: '盐湖急救所' }).waitFor()
  await press('Escape')
  await press('n')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await click('广播')
  assert.ok(await page.getByRole('checkbox').isChecked())
  await press('Escape')
  const snap = await context.storageState()
  const key = snap.origins[0].localStorage.find((item) => item.name.startsWith('gates.road.g17.community.'))
  const value = JSON.parse(key.value)
  assert.equal(value.data.visitors[Object.keys(value.data.visitors)[0]].parcel, 0)
  value.at -= 10 * 60 * 1000
  key.value = JSON.stringify(value)
  await context.close()
  const other = await browser.newContext({ viewport, storageState: snap })
  await ready(other)
  await click('沿线广播')
  await page.getByText('冷柜断电 · 已解决').waitFor()
  await shot('wire')
  assert.equal(
    (await page
      .locator('.g17Board')
      .getByText(/电芯.*盐湖急救所/)
      .count()) > 0,
    true,
  )
  await page.getByRole('checkbox').uncheck()
  await press('Escape')
  await page.reload()
  await click('沿线广播')
  assert.equal(await page.getByRole('checkbox').isChecked(), false)
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    await page.locator('.g17').getAttribute('data-engine'),
    '20 residents, talk, relationship discovery, joint work, parcel, mobile, overnight story and preferences',
  )
} catch (e) {
  await shot('check')
  throw e
} finally {
  await browser.close()
}
