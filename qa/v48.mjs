import { chromium } from 'playwright'
import { readFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import assert from 'node:assert/strict'
process.env.GAME_DIR = process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'circle48-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const home = process.env.SITE48 || 'http://127.0.0.1:' + server.address().port + '/?online'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
})
try {
  const p = await browser.newPage({ viewport: { width: 1260, height: 860 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  for (const lab of [48, 49]) {
    const record = JSON.parse(readFileSync('src/world/season' + lab + '.json'))
    await p.goto('about:blank')
    await p.goto(home + '#world=rounds&lab=' + lab)
    const root = p.locator('.r48[open]')
    await root.waitFor()
    if(lab===49){assert.match(await root.innerText(),/13\s*\/\s*32/)}
    for (const [i, n] of record.nights.entries()) {
      await root.locator('nav button').nth(i).click()
      assert.deepEqual(
        await root.locator(':scope > .voice48 p').allTextContents(),
        n.lines.map((e) => e.body),
      )
    }
    await root.getByText('潜台词', { exact: true }).click()
    await root.getByText('遮名试读', { exact: true }).click()
    assert.doesNotMatch(
      await root.locator(':scope > .voice48').first().innerText(),
      /模型猜|韩教育|蓝妈妈|张孤单|权灵感|董英才|曹人类|高热忱|许不知/,
    )
    await root.getByText('揭晓人物', { exact: true }).click()
    await root.locator('details summary').first().click()
    await p.setViewportSize({ width: 360, height: 820 })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    await p.reload()
    await root.waitFor()
    if(lab===49){assert.match(await root.innerText(),/13\s*\/\s*32/)}
    assert.deepEqual(
      await root.locator(':scope > .voice48 p').allTextContents(),
      record.nights.at(-1).lines.map((e) => e.body),
    )
    assert.deepEqual(errors, [])
    console.log(home, 'PASS archive, mask, mobile, deep link', record.nights.length)
  }
} finally {
  await browser.close()
  server.close()
}

