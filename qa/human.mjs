import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright'
process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'human-qa-'))
const { default: server } = await import('../server.mjs')
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/'
const p = await browser.newPage({ viewport: { width: 1360, height: 820 }, reducedMotion: 'reduce' })
p.setDefaultTimeout(25000)
const errors = []
p.on('pageerror', (e) => errors.push(String(e)))
const l = (q) => p.locator(q)
const click = async (name) => p.getByRole('button', { name, exact: true }).first().click()
const fit = async () =>
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
const card = (name) => l('.hmCard').filter({ hasText: name }).first().click()
const pageButton = () => l('.hmPage .hmPrimary').click()
const snap = async (name) => {
  await fit()
  await p.screenshot({ path: 'qa/results/hm-' + name + '.jpg', quality: 87 })
}
const saves = async () =>
  p.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith('human.theatre.v1:'))
      .map((k) => JSON.parse(localStorage.getItem(k))),
  )
try {
  mkdirSync('qa/results', { recursive: true })
  await p.goto(base + '#life=home')
  await l('.hmCover').waitFor()
  await snap('home')
  await l('.hmDock a').first().click()
  await l('.siteHead').waitFor()
  await p.goto(base + '#life=home')
  await l('.hmDock a[href="/#world=live"]').click()
  await l('.cwLive').waitFor()
  await l('.nightModes a[href="/#life=home"]').click()
  await click('开始故事')
  await click('走进第一夜')
  await l('.hmOption').first().click()
  await card('私下核实')
  await p.reload()
  await card('约好不再转述')
  assert.equal(await l('.hmCard').count(), 0)
  await click('结束今晚')
  await click('进入下一夜')
  await l('.hmOption').nth(3).waitFor()
  await snap('bonus')
  await l('.hmOption').nth(3).click()
  await pageButton()
  await pageButton()
  assert.match(await l('.hmPage').innerText(), /旧课程表/)
  await l('.hmWish').click()
  await l('.hmWishes button').nth(4).click()
  for (let n = 3; n <= 12; n++) {
    await l('.hmOption').first().click()
    if ([4, 7, 10].includes(n)) {
      await card('私下核实')
      await card('约好不再转述')
    }
    await pageButton()
    await pageButton()
  }
  await l('.hmFate').first().waitFor()
  assert.equal(await l('.hmPage .hmFate').count(), 9)
  assert.match(await l('.hmPage').innerText(), /守密人 · 心愿达成/)
  await snap('ending')
  const original = (await saves())[0]
  await click('翻开另一面 · 那些没听见的话')
  await p.getByLabel('选择回看视角').selectOption('7')
  assert.match(await l('.hmSheet').innerText(), /姐姐/)
  await click('关闭')
  await click('回到某一夜')
  await click('看第4夜')
  await l('.hmSheet .hmPrimary').click()
  assert.equal((await saves()).length, 2)
  assert.equal(await l('.hmScene h1').innerText(), '没有署名的纸条')
  await l('.hmOption').nth(1).click()
  await click('手记')
  assert.match(await l('.hmSheet').innerText(), /对照另一条路线/)
  await l('.hmTabs').getByRole('button',{name:'关系',exact:true}).click()
  await p.getByLabel('关系时间轴').fill('2')
  await click('关闭')
  assert.deepEqual(
    (await saves()).find((v) => v.id === original.id),
    original,
  )
  await click('返回首页')
  await click('另开故事')
  await p.getByLabel('你的身份').selectOption('7')
  await click('走进第一夜')
  await l('.hmOption').nth(3).click()
  assert.match(await l('.hmPage').innerText(), /张孤单/)
  console.log(
    'PASS legacy entries, resume, delayed effect, goal change, twelve nights, nine fates, rewind, preserved route, perspective',
  )
  await click('返回首页')
  await p.setViewportSize({ width: 375, height: 812 })
  await click('下一个世界')
  await snap('cinema')
  await click('开始故事')
  await p.getByLabel('你的身份').selectOption('-2')
  await click('开始旁观')
  await snap('mobile')
  await click('旁观这一夜')
  await click('直接推演到结局')
  await l('.hmFate').first().waitFor()
  assert.equal(await l('.hmPage .hmFate').count(), 5)
  await fit()
  await l('.hmPage summary').click()
  await click('创建重逢世界')
  await l('.cwLive').waitFor()
  assert.match(await l('.cwLive').innerText(), /最后一场放映 · 重逢/)
  await p.goto(base + '#life=home')
  await l('.hmBar button').first().click()
  assert.equal(await l('.hmSave').count(), 4)
  await click('关闭')
  await click('另开故事')
  await click('走进第一夜')
  for (let n = 1; n <= 6; n++) {
    await l('.hmOption').first().click()
    await l('.hmCard').first().click()
    await fit()
    await pageButton()
    await pageButton()
  }
  await l('.hmFate').first().waitFor()
  assert.equal(await l('.hmPage .hmFate').count(), 5)
  assert.deepEqual(errors, [])
  console.log('PASS observer, six nights, mobile, archive, separate continuation, no browser exceptions')
} finally {
  await browser.close()
  server.close()
}
