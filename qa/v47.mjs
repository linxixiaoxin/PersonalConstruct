import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.GAME_DIR = process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'circle47-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH })
const online = process.env.SITE47,
  home = online || base + '/?online'
const real = process.argv.includes('--real')
try {
  const p = await browser.newPage({ viewport: { width: 1350, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e.message)
    errors.push(e.message)
  })
  const shot = (name) => p.screenshot({ path: 'qa/results/47' + name + '.jpg' })
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  const record = JSON.parse(readFileSync('src/world/season47.json'))
  if (!online) {
    const res = await p.request.post(base + '/play/register', {
      headers: { origin: base },
      data: { name: '独立实验员', password: 'independent-test-47' },
    })
    assert.ok(res.ok())
  }
  await p.goto(home + '#world=rounds&lab=47')
  await p.locator('.r47[open]').waitFor()
  for (const [i, n] of record.nights.entries()) {
    await p.locator('.r47Grid button').nth(i).click()
    assert.deepEqual(
      await p.locator('.r47Line p').allTextContents(),
      n.lines.map((e) => e.body),
    )
  }
  await click('潜台词')
  assert.equal(await p.locator('.r47Line blockquote').count(), 8)
  await shot('archive')
  await p.locator('.r47Study>summary').click()
  await p.getByText('揭晓结果',{exact:true}).click()
  assert.match(await p.locator('.r47Study').innerText(),/原设置\s*89[，,]候选\s*84/)
  await p.locator('.r47Study>summary').click()
  await p.setViewportSize({width:360,height:810})
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.setViewportSize({width:1350,height:900})
  console.log('PASS 96 archived lines')
  if (!online && !real) {
    await p.goto(home + '#world=live')
    await p.locator('.cwListen').waitFor()
    await click('沉浸')
    await p.locator('.lnRoom').waitFor()
    assert.equal(await p.locator('.lnFigure').count(), 10)
    await click('听雨')
    await click('关掉雨声')
    await shot('room')
    await p.setViewportSize({ width: 375, height: 815 })
    await shot('phone')
    assert.ok(await p.locator('.lnFigure').first().evaluate(x=>x.getBoundingClientRect().height>36))
    await click('退出沉浸')
    await click('团体脉动')
    await click('内心')
    assert.match(await p.locator('.vScroll').innerText(), /注意力/)
    await p.keyboard.press('Escape')
    await click('平行人生')
    await click('同时推演六条路径')
    await p.locator('.paGrid>div').first().waitFor({ timeout: 90000 })
    assert.equal(await p.locator('.paGrid>div').count(), 6)
    await shot('paths')
    await p.locator('.paPanel').getByRole('button', { name: '关闭' }).click()
    await click('散场')
    await p.getByLabel('再聚间隔').selectOption('30')
    await p.getByText('散场后留一条私信').click()
    await p.getByLabel('私信内容').fill('这是单独给你的话。')
    await p.locator('.glSheet .cwPrimary').click()
    await p
      .getByText(/场外日历/)
      .first()
      .waitFor()
    const call = async (op, data = {}) =>
      (await p.request.post(base + '/play/' + op, { headers: { origin: base }, data })).json()
    const w = (await call('get', { id: (await call('status')).saves[0].id })).world
    assert.equal(w.log.at(-1).days, 30)
    for (const [id, page] of Object.entries(w.log.at(-1).night))
      assert.equal(JSON.stringify(page).includes('这是单独给你的话'), id === 'Z')
    console.log('PASS room, paths, calendar and mail')
  }
  await p.setViewportSize({ width: 1350, height: 900 })
  await p.goto(home + '#world=experiment')
  await p.locator('.exGo').waitFor()
  if (!real) {
    await p.getByText(/长期稳定性 ·/).click()
    await p.getByLabel('推演长度').selectOption(process.argv.includes('--long') ? '100' : '12')
    await click('开始长测')
    await p.locator('.paGrid>div').first().waitFor({ timeout: 320000 })
    console.log(await p.locator('.paGrid>div').first().innerText())
    await click('关闭')
  } else {
    await p.getByLabel('AI 评审与调参建议').check()
    await p.getByLabel('匿名人物辨识').check()
    await p.getByLabel(/随机顺序盲评/).check()
  }
  await p.locator('.exGo').click()
  await p.locator('.exResults,[role=alert]').first().waitFor({ timeout: 150000 })
  const r = await p.evaluate(() => JSON.parse(localStorage.getItem('circle.37.trials')))
  console.log(r?.errors, r?.blind, r?.recognition?.hits, r?.judge, r?.before, r?.after)
  if (real) writeFileSync('qa/results/lab47.json', JSON.stringify(r))
  if (real) assert.ok(r.blind && r.recognition && r.judge)
  assert.equal(r.calls, real ? 3 : 0)
  await p.locator('.exAudit').scrollIntoViewIfNeeded()
  await shot('audit')
  assert.deepEqual(errors, [])
  console.log('PASS V4.7')
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
