import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright'
process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'gates-'))
const { default: server } = await import('../server.mjs')
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/'
mkdirSync('qa/results', { recursive: true })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 850 } })
  p.setDefaultTimeout(9500)
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  const click = (name) => p.getByRole('button', { name }).first().click()
  const snap = async (name) => {
    await p.locator('.gtHero').waitFor()
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    await p.screenshot({
      path: 'qa/results/gates-' + name + '.jpg',
      quality: 84,
    })
  }
  await p.goto(base + '#gates')
  await snap('home')
  await click('选择途径')
  await p.getByLabel('姓名').fill('小舟')
  await click('觉醒机械途径')
  await click('进入副本')
  await click('帮林晚')
  await p.reload()
  await p.getByText(/小舟/).first().waitFor()
  await click('修复故障')
  await click('穿过封锁线')
  await click('把备用发电机')
  await click('序列途径')
  await click('晋升 · 改装师')
  await click('同行者')
  await click('邀请同行')
  await click('世界之门')
  await click('雾港怪谈')
  await click('进入副本')
  await p.setViewportSize({ width: 375, height: 800 })
  await snap('mobile')
  await click('林晚 · 支援')
  await click('各走各的路')
  await click('让渡船靠岸')
  await click('沉默着')
  await click('个人基地')
  await click('基地休整')
  await click('基地休整')
  await click('基地休整')
  await click('世界之门')
  await click('末日公路')
  await click('进入副本')
  await snap('return')
  await click('命运档案')
  await p
    .getByText(/组建北行车队/)
    .first()
    .waitFor()
  await p.goto(base + '#life=home')
  await p.locator('.hmCover').waitFor()
  await p.getByText('万界中枢', { exact: false }).first().click()
  await p.locator('.gtHero').waitFor()
  await click('撤回中枢')
  await click('霓虹下城')
  await click('进入副本')
  await click('义体超频')
  await click('追查隐藏线索')
  await click('各走各的路')
  await click('送回记忆芯片')
  await click('让原主保留副本')
  await p
    .getByRole('status')
    .filter({ hasText: '居民拿回了第一段童年' })
    .waitFor()
  await snap('neon')
  assert(!/undefined|NaN/.test(await p.locator('.gt').innerText()))
  assert.deepEqual(errors, [])
  console.log('Gates desktop, mobile, save, return and legacy route passed')
} finally {
  await browser.close()
  server.close()
}
