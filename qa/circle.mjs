import { chromium } from 'playwright'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'

process.env.GAME_DIR = mkdtempSync(join(tmpdir(), 'game-test-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
})
try {
  const errors = []
  const page = async (width) => {
    const p = await browser.newPage({ viewport: { width, height: 850 } })
    p.setDefaultTimeout(8000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(base + '/?online')
    return p
  }
  async function enter(p, name, create) {
    if (create) await p.getByText('第一次来？注册账号').click()
    await p.locator('[name=name]').fill(name)
    await p.locator('[name=password]').fill('test-play-only-984')
    await p.getByRole('button', { name: create ? '注册并开始' : '登录', exact: true }).click()
    await p.locator('.cwLive').waitFor()
  }
  const p = await page(1360)
  await enter(p, '小雨', true)

  await p.locator('.circleEntry').click()
  await p.locator('.crWrap>label input').fill('阿云')
  await p.getByText('创建房间', { exact: true }).click()
  await p.locator('.crFeed').waitFor()
  const url = p.url()
  assert.ok(url.includes('invite='))
  const q = await page(390)
  await q.goto(url)
  await enterInvited()
  async function enterInvited() {
    await q.getByText('第一次来？注册账号').click()
    await q.locator('[name=name]').fill('小夏')
    await q.locator('[name=password]').fill('fixture-only-1234')
    await q.getByText('注册并开始').click()
    await q.locator('.crWrap>label input').fill('阿夏')
    await q.getByText('加入房间', { exact: true }).click()
    await q.locator('.crFeed').waitFor()
  }
  await p.locator('.crCast').getByText('蓝妈妈 · AI', { exact: true }).click()
  await p.locator('.crCast').getByText('许不知 · AI', { exact: true }).click()
  assert.equal(await p.locator('.crCast [aria-pressed=true]').count(), 2)
  await p.locator('.crWrap textarea').fill('不能被轮询发送的草稿')
  const readRequest = await p.waitForRequest(
    (r) => r.url().endsWith('/circle') && r.postDataJSON().action === 'read',
    { timeout: 12000 },
  )
  assert.equal(readRequest.postDataJSON().body, undefined)
  await q.getByText('阿云 正在输入…').waitFor({ timeout: 16000 })
  assert.equal(await q.getByText('不能被轮询发送的草稿').count(), 0)
  await q.locator('.cwMic').waitFor()
  await q.getByText('隐藏心声', { exact: true }).click()
  await q.getByText('看数值', { exact: true }).click()
  for (const [a, b, text] of [
    [p, q, '我刚下班，想找人聊聊。'],
    [q, p, '我在听，你今天过得怎么样？'],
  ]) {
    await a.locator('.crWrap textarea').fill(text)
    await a.getByText('发言', { exact: true }).click()
    await b.getByText(text, { exact: true }).waitFor({ timeout: 15000 })
  }
  assert.match(await q.locator('.crFeed article').first().innerText(), /蓝妈妈、许不知/)
  if (process.env.CIRCLE_TEST_AI === 'yes') {
    const result = p.waitForResponse(
      (r) => r.url().endsWith('/circle') && r.request().postDataJSON().action === 'next',
      { timeout: 35000 },
    )
    await p.getByText('请 AI 接话').click()
    const data = await (await result).json()
    assert.ok(data.log?.at(-1)?.model, data.error)
    await q.locator('.crFeed article').nth(2).waitFor({ timeout: 16000 })
    assert.equal(
      await q.locator('.crFeed article').last().locator('div').first().innerText(),
      data.log.at(-1).body,
    )
    console.log('AI reply shared')
  }
  assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  p.on('dialog', (d) => d.accept())
  await p.getByText('本次散场 · 保留房间').click()
  await q.getByText('本次聚会已散场').waitFor({ timeout: 20000 })
  await q.getByText('发展时间线与关系网络').click()
  await q.locator('.crHistory svg').waitFor()
  await q.locator('.crMilestones button').last().click()
  await q.locator('.crTie').first().waitFor()
  assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.getByLabel('下次聚会的话题').fill('我们的第二次聚会')
  await p.getByText('开始下一次聚会').click()
  await p.locator('h3').filter({ hasText: '我们的第二次聚会' }).waitFor()
  await q.getByText('暂离并保留座位').click()
  await q.getByText('我的', { exact: true }).click()
  await q.getByText('回到座位 →').click()
  await q.locator('h3').filter({ hasText: '我们的第二次聚会' }).waitFor()
  await q.locator('.crCast').getByText('阿夏 · 我').waitFor()
  await p.getByText('结束房间').click()
  await p.getByText('创建房间', { exact: true }).waitFor()
  await q.locator('[role=alert]').waitFor({ timeout: 15000 })
  assert.deepEqual(errors, [])
  console.log('PASS circle invitation, mobile, shared messages, close')
} finally {
  await browser.close()
  server.close()
}
