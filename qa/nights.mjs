import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { ending, scene } from '../src/world/chapters.ts'
assert.equal(scene('0100000000', 10)[0], '信封里的车票')
assert.notEqual(scene('0000', 4)[2], scene('0001', 4)[2])
assert.equal(
  new Set(['000000000000', '000100100000', '222222222222', '000000010000'].map((p) => ending(p)[0]))
    .size,
  4,
)
process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'night-'))
const { default: server } = await import('../server.mjs')
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
].find((x) => x && existsSync(x))
const browser = await chromium.launch({ executablePath })
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const p = await browser.newPage({ reducedMotion: 'reduce' })
  p.setDefaultTimeout(20000)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto('http://127.0.0.1:' + server.address().port + '/#world=live')
  await p.locator('.tnWhy').first().waitFor()
  await p.getByText('看数值', { exact: true }).click()
  await p.locator('.cwImpact .cwEffect').first().waitFor()
  await p.locator('.nightModes a').first().click()
  const sound = p.locator('.tnSound')
  assert.equal(await sound.getAttribute('aria-pressed'), 'false')
  await sound.click()
  await p.locator('.tnSound[aria-pressed=true]').waitFor()
  assert.equal(await p.locator('.tnGaze path').count(), 8)
  await sound.click()
  assert.equal(await sound.getAttribute('aria-pressed'), 'false')
  await p.getByRole('button', { name: '观察蓝妈妈' }).click()
  assert((await p.locator('.tnStage .tnObserve').innerText()).includes('看向张孤单'))
  await p.getByRole('button', { name: '观察蓝妈妈' }).click()
  mkdirSync('qa/results', { recursive: true })
  for (const width of [320, 390, 760, 1366]) {
    await p.setViewportSize({ width, height: 850 })
    await p.locator('.tnChoice').first().waitFor()
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await p.evaluate(() => window.scrollTo(0, 0))
    await p.screenshot({ path: 'qa/results/night-' + width + '.png', fullPage: true })
  }
  for (const route of [
    '000000000000',
    '111111111111',
    '222222222222',
    '000000010000',
    '000100100000',
  ]) {
    await p.locator('.tnRail button').first().click()
    for (let i = 0; i < 12; i++) {
      const pick = Number(route[i])
      await p.locator('.tnChoice').nth(pick).click()
      if (i === 6) await p.getByText('暂离', { exact: true }).waitFor()
      if (i === 1 && route === '000000000000') {
        await p.locator('.tnMood').first().waitFor()
        await p.screenshot({ path: 'qa/results/night-rain.png', fullPage: true })
      }
      assert((await p.locator('.tnQuote').innerText()).includes(scene(route, i)[4][pick][2]))
      await p.locator('.tnNext').click()
      if (i < 11)
        assert((await p.locator('aside').innerText()).includes(scene(route, i)[4][pick][4]))
    }
    await p.reload()
    assert.equal(await p.locator('.tnEnd h1').innerText(), ending(route)[0])
    console.log('PASS', route, ending(route)[0])
  }
  await p.locator('.tnNext').click()
  await p.locator('.tnWhispers summary').click()
  await p.locator('.tnFork summary').click()
  await p.getByRole('button', { name: '对照第 4 夜', exact: true }).click()
  assert.equal(await p.locator('.tnCompare section').count(), 2)
  await p.locator('.tnFork').screenshot({ path: 'qa/results/night-compare.png' })
  assert.notEqual(...(await p.locator('.tnCompare section > p:first-of-type').allTextContents()))
  await p.getByText('纸条的背面', { exact: true }).click()
  assert((await p.locator('.tnWhispers ol').innerText()).includes('赶末班车'))
  assert.equal(await p.locator('.tnDots').count(), 5)
  await p.locator('.tnEntry').nth(12).click()
  assert.equal(await p.locator('.tnEnd h1').innerText(), ending('000000000000')[0])
  const before = await p.evaluate(()=>localStorage.getItem('circle-twelve-v1'))
  await p.locator('.tnTry summary').click()
  await p.getByLabel('试演夜次').selectOption('7')
  assert.match(await p.locator('.tnTry strong').innerText(),/留给你的座位/)
  assert.equal(await p.evaluate(()=>localStorage.getItem('circle-twelve-v1')),before)
  await p.locator('.tnAdopt').click()
  await p.reload()
  assert.equal(await p.locator('.tnEnd h1').innerText(),'留给你的座位')
  const after = await p.evaluate(()=>JSON.parse(localStorage.getItem('circle-twelve-v1')))
  assert.equal(after.path,'000000010000')
  assert.ok(after.routes.includes('000000000000'))
  await p.goto('http://127.0.0.1:' + server.address().port + '/#world=people')
  await p.locator('.tnNetwork > summary').click()
  assert.equal(await p.locator('.tnGraph button').count(), 10)
  await p.locator('.tnNetwork input').press('Home')
  assert.equal(await p.locator('.tnNetwork .cwHistory').count(), 0)
  await p.locator('.tnNetwork input').press('End')
  await p.locator('.tnNetwork select').first().selectOption('2')
  await p.setViewportSize({ width: 320, height: 820 })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.locator('.tnNetwork .cwHistory').first().click()
  await p.waitForURL(/world=replay/)
  await p.goto('http://127.0.0.1:' + server.address().port + '/#world=studio')
  await p.getByLabel('剧本名').fill('测试短剧')
  await p.getByText('＋ 添加一幕').click()
  await p.getByLabel('开场白').fill('第二幕的秘密')
  await p.getByText('试玩剧本', { exact: true }).click()
  await p.getByRole('alert').filter({ hasText: '没有入口' }).waitFor()
  await p.getByText('第 1 幕', { exact: true }).click()
  await p.getByLabel('接下来').first().selectOption('2')
  await p.reload()
  assert.equal(await p.getByLabel('剧本名').inputValue(), '测试短剧')
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const [draft] = await Promise.all([
    p.waitForEvent('download'),
    p.getByText('导出', { exact: true }).click(),
  ])
  await p.locator('input[type=file]').setInputFiles(await draft.path())
  await p.locator('select[aria-label=草稿] option').nth(1).waitFor({ state: 'attached' })
  await p.getByText('试玩剧本', { exact: true }).click()
  await p.locator('.tnChoice').first().click()
  await p.locator('.tnNext').click()
  await p.getByText('第二幕的秘密').waitFor()
  assert.deepEqual(errors, [])
  console.log('Twelve nights, 36 choices, four endings and route restore passed')
} finally {
  server.close()
  await browser.close()
}
