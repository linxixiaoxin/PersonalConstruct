// Optional capture of a complete evacuation from a clean, local QA profile.
import { chromium } from 'playwright'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import assert from 'node:assert/strict'

process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'road-play-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
const viewport = { width: 1088, height: 660 }
mkdirSync('qa/results', { recursive: true })
try {
  const page = await browser.newPage({ viewport, recordVideo: { dir: tmpdir(), size: viewport } })
  const video = page.video()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(90000)
  await page.goto('http://127.0.0.1:' + server.address().port + '/#road')
  await page.locator('.rdStart').waitFor()
  await page.waitForTimeout(1000)
  await page.locator('.rdStart button').click()
  await page.getByText('手动驾驶', { exact: true }).first().waitFor()
  await page.keyboard.press('e')
  await page.locator('.rdApp.onFoot').waitFor()
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  await page.locator('textarea').fill('走到维修间')
  await page.getByText('本地解析', { exact: true }).click()
  await page.getByText('加入战术队列', { exact: true }).click()
  await page.waitForTimeout(900)
  await page.keyboard.press('Space')
  await page.getByText(/已在避风区/).waitFor()
  await page.keyboard.press('Digit3')
  for (let i = 0; i < 210 && !(await page.locator('.rdMission').innerText()).includes('任务完成'); i++) {
    if (await page.locator('.rdTactic').count()) {
      await page.keyboard.press('Space')
      await page.keyboard.press('Digit3')
    }
    await page.waitForTimeout(500)
  }
  assert.match(await page.locator('.rdMission').innerText(), /任务完成/)
  await page.waitForTimeout(1300)
  await page.close()
  await video.saveAs('qa/results/road-play.webm')
  await video.delete()
  assert.deepEqual(errors, [])
  console.log('PASS complete survival from the road to the garage, video saved')
} finally {
  await browser.close()
  server.close()
}
