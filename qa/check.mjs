import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFileSync, existsSync, mkdirSync, readdirSync, mkdtempSync } from 'node:fs'
import { once } from 'node:events'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

process.chdir(dirname(dirname(fileURLToPath(import.meta.url))))
const read = (file) => readFileSync(file, 'utf8')
const { scenes, seats, charts } = JSON.parse(read('src/data/book.json'))
const all = scenes.flatMap((s) => s.events)
const entries = [...all, ...scenes]
assert.equal(new Set(entries.map((x) => x.id)).size, entries.length)
const pages = new Set(charts)
for (let n = 0; n <= 12; n++) {
  const inNight = scenes.filter((s) => s.night === n)
  assert.ok(inNight.length)
  if (n) {
    assert.equal([...seats[n]].sort().join(''), 'CDGHLQTXZ')
    assert.equal(inNight.flatMap((s) => s.reviews).length, 2)
    for (const kind of ['>', ':'])
      assert.ok(
        inNight.some((s) => s.events.some((x) => x.kind === kind)),
        n + ' ' + kind,
      )
  }
  for (const s of inNight) {
    for (const o of [...s.events, ...s.reviews]) {
      assert.ok(o.page >= 11 && o.end <= 273 && o.page <= o.end)
      for (let i = o.page; i <= o.end; i++) pages.add(i)
    }
    assert.equal(s.events.at(-1).end, s.end)
    s.events.forEach((e, i) => {
      assert.equal(e.previous, s.events[i - 1]?.id || '')
      assert.ok(!e.reply || e.reply === e.previous)
      assert.ok(!e.sim || i)
    })
  }
}
for (let i = 11; i <= 273; i++) assert.ok(pages.has(i), '未登记 ' + i)
assert.equal(all.filter((x) => x.who === 'L' && x.page === 44 && x.end === 45).length, 1)
assert.equal(
  all.filter((x) => x.page === 45 && x.who === 'X' && x.to === 'ZQ' && x.kind === ':').length,
  1,
)
assert.equal(all.filter((x) => x.page === 47 && x.kind === ':' && x.who === 'U').length, 2)
assert.ok(!all.some((x) => x.who.includes('H') && x.page >= 60 && x.page < 69))
assert.ok(!all.some((x) => x.who.includes('X') && x.page >= 173 && x.page < 175))
assert.equal(all.filter((x) => x.kind === '!').length, 2)
const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((x) =>
  x.isFile(),
)
for (const file of files) {
  assert.match(file.name, /\.(js|css|png|html|svg|woff2)$/)
  if (/\.(js|css|html)$/.test(file.name))
    assert.doesNotMatch(
      read(resolve(file.parentPath, file.name)),
      /[a-z]:[\\/]+(?:users|[^\\/"]*work)[\\/]+|private[\\/]pages|存在主义团体小组的故事\.pdf|\.pdf#page|file:\/\/\//i,
    )
}
console.log('PASS book + distribution', scenes.length, all.length, files.length)
const out = 'qa/results'
mkdirSync(out, { recursive: true })
process.env.ROOM_DIR = mkdtempSync(resolve(tmpdir(), 'twelve-qa-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/'
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium',
].find((x) => x && existsSync(x))
const errors = []
let browser
const btn = (p, name) => p.getByRole('button', { name, exact: true })
import {clickNav as click} from './nav.mjs'
const text = async (p, sel) => p.locator(sel).first().innerText()
const step = async (p) => text(p, '.picked .ev small')
const nav = async (p, i) => p.locator('.sidebar .night').nth(i).click()
const research = async (p) => {
  await p.locator('.modebtn').click()
  await p.locator('.modes button').nth(1).click()
}
const backRead = async (p) => {
  await p.locator('.modebtn').click()
  await p.locator('.modes button').nth(0).click()
}
const savePage = async (p, v) => {
  await p.locator('.modebtn').click()
  await p.getByLabel('已读页码').fill(String(v))
  await click(p, '保存并跳转')
}
const snap = async (p, n) => {
  await p.waitForTimeout(220)
  await p.screenshot({ path: out + '/' + n + '.png' })
}
const page = async (url = base, width = 1440, height = 900) => {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(16000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text())
  })
  await p.goto(url===base?base+'#reader':url)
  if (url === base) await click(p, '团体现场')
  await p.locator('.orbit').waitFor({ timeout: 30000 })
  return p
}
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('twelve-read')))
const send = async (op, body) =>
  fetch(base + 'api/' + op, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
try {
  browser = await chromium.launch({ headless: true, executablePath })
  assert.equal((await fetch(base + 'src/data/book.json')).status, 404)
  assert.equal((await fetch(base + 'private/pages.json')).status, 404)
  const p = await page()
  await snap(p, 'desktop')
  assert.equal(await p.locator('.seat').count(), 9)
  assert.equal(await p.locator('path.gaze').count(), 2)
  const initial = await step(p)
  assert.match(initial, /张孤单和权灵感/)
  await click(p, '逐步')
  await click(p, '人物关系')
  await p.locator('.pathView').waitFor()
  await click(p, '互动明细')
  await p.locator('.chips button').filter({ hasText: '张孤单' }).first().click()
  assert.equal(await p.locator('.feed:visible button').count(), 1)
  await click(p, '团体动力')
  await click(p, '主题对照')
  await p.locator('.sample .textbtn').first().click()
  assert.equal(await p.locator('.compare article').count(), 2)
  await click(p, '团体现场')
  assert.equal(await step(p), initial)
  await click(p, '整段')
  await click(p, '逐步')
  await p.keyboard.press('ArrowRight')
  assert.notEqual(await step(p), initial)
  await p.keyboard.press('ArrowLeft')
  assert.equal(await step(p), initial)
  await click(p, '播放')
  await click(p, '暂停')
  await p.keyboard.press('/')
  await p.locator('.search input').fill('沉默')
  assert.ok((await p.locator('.results button').count()) > 0)
  await p.keyboard.press('Escape')
  await savePage(p, 59)
  await click(p, '多角度解读')
  assert.match(await text(p, '.analysis'), /59/)
  await click(p, '互动记录')
  const at59 = await step(p)
  await research(p)
  await nav(p, 2)
  assert.equal(await p.locator('.seat.absent').count(), 1)
  await snap(p, 'second-night')
  await p.locator('.sceneMenuBtn').click()
  await p.locator('.popList button').last().click()
  await click(p, '多角度解读')
  assert.match(await text(p, '.analysis'), /79–80/)
  await backRead(p)
  assert.equal(await step(p), at59)
  assert.equal(await p.locator('.seat.absent').count(), 0)
  await nav(p, 2)
  assert.ok(await p.locator('dialog.gate').isVisible())
  await click(p, '临时查看本段')
  await p.locator('.sceneMenuBtn').click()
  assert.equal(await p.locator('.popList button').filter({ hasText: '未读场景' }).count(), 6)
  await click(p, '关闭场景列表')
  await click(p, '返回个人进度')
  assert.equal(await step(p), at59)
  await research(p)
  for (let n = 1; n <= 12; n++) {
    await nav(p, n)
    assert.equal(await p.locator('.seat').count(), 9)
    const imgOrder = await p.locator('.seatName').allTextContents()
    assert.deepEqual(
      imgOrder.map((name) => name.slice(0, 3)),
      [...seats[n]].map(
        (x) =>
          [
            '蓝妈妈',
            '韩教育',
            '曹人类',
            '高热忱',
            '权灵感',
            '董英才',
            '许不知',
            '张孤单',
            '带领者',
          ]['LHCGQDXZT'.indexOf(x)],
      ),
    )
  }
  await click(p, '逐步')
  await click(p, '下一步')
  const shared = await step(p)
  await click(p, '分享')
  const url = await text(p, '.modal .url')
  assert.match(url, /#at=e/)
  assert.doesNotMatch(url, /token|room|name|D:|research/)
  await click(p, '关闭')
  const visitor = await page(url)
  await visitor.locator('.gate').waitFor()
  await visitor.reload()
  await visitor.locator('.gate').waitFor()
  assert.doesNotMatch(await text(visitor, '.gate'), /最后的相聚/)
  const original = await state(visitor)
  await click(visitor, '临时查看本段')
  assert.equal(await step(visitor), shared)
  await click(visitor, '返回个人进度')
  assert.deepEqual(await state(visitor), original)
  await visitor.goto(base + '#at=e9999999&pg=45')
  await visitor.locator('.missing').waitFor()
  assert.match(await text(visitor, '.missing'), /45/)
  await click(visitor, '关闭')
  await visitor.close()
  console.log('PASS controls, all seating diagrams, spoiler limits, share + refresh')
  await backRead(p)
  await savePage(p, 11)
  await click(p, '人物关系')
  assert.equal(await p.locator('.picker button').count(), 1)
  await click(p, '团体现场')
  await savePage(p, 45)
  await p.locator('.sceneMenuBtn').click()
  await p.locator('.popList button').filter({ hasText: '目光里的交接' }).click()
  await p.locator('.steps button').nth(4).click()
  await click(p, '笔记与讨论')
  await p.getByLabel('笔记内容').fill('本机私密记录')
  await click(p, '保存')
  await p.reload()
  await click(p, '笔记与讨论')
  assert.match(await text(p, '.notes'), /本机私密记录/)
  await click(p, '互动记录')
  await click(p, '读书会')
  await p.getByPlaceholder('你希望大家怎样称呼你').fill('主持')
  await click(p, '新建读书会')
  const code = await text(p, '.roomcode strong')
  const peer = await page(base + '#room=' + code, 1280, 800)
  await peer.getByPlaceholder('你希望大家怎样称呼你').fill('来宾')
  await click(peer, '加入读书会')
  await click(peer, '跟随主持人')
  await click(p, '关闭')
  await peer.waitForTimeout(1100)
  assert.equal(await step(peer), await step(p))
  await click(p, '逐步')
  await click(p, '上一步')
  await peer.waitForTimeout(1350)
  assert.equal(await step(peer), await step(p))
  await click(p, '人物关系')
  await peer.locator('.picker').waitFor()
  await click(p, '团体现场')
  await peer.locator('.orbit').waitFor()
  await click(p, '笔记与讨论')
  await p.getByLabel('笔记内容').fill('同一个动作')
  await click(p, '发送')
  await p.locator('.notes article').first().waitFor()
  await p.getByLabel('批注位置').selectOption({ index: 1 })
  await p.getByLabel('笔记内容').fill('整个场景的批注')
  await click(p, '发送')
  await p.locator('.notes article').nth(1).waitFor()
  await p.getByLabel('笔记内容').fill('下面几轮才会发生')
  await p.getByLabel('涉及页码').fill('127')
  await click(p, '发送')
  await click(peer, '笔记与讨论')
  await peer.locator('.notes article').nth(1).waitFor()
  assert.doesNotMatch(await text(peer, '.notes'), /私密记录|下面几轮/)
  await peer.getByLabel('记录范围').selectOption('step')
  assert.equal(await peer.locator('.notes article').count(), 1)
  await click(peer, '回复')
  await peer.getByLabel('笔记内容').fill('我看到了')
  await click(peer, '发送')
  await p.getByText('我看到了', { exact: true }).waitFor()
  await peer.getByLabel('记录范围').selectOption('whole')
  assert.equal(await peer.locator('.notes article').count(), 1)
  assert.equal(await peer.locator('.banner').getByText('退出跟随').count(), 1)
  const token = await peer.evaluate(() => JSON.parse(localStorage.getItem('twelve-identity')))
  const denied = await send('close', { token, code })
  assert.equal(denied.status, 400)
  assert.doesNotMatch(read(resolve(process.env.ROOM_DIR, code + '.json')), /本机私密记录/)
  await click(peer, '互动记录')
  await click(p, '互动记录')
  await research(p)
  await nav(p, 7)
  await peer.getByText('讲解已超出进度').waitFor()
  await click(peer, '临时跟看')
  assert.equal(await step(peer), await step(p))
  await click(peer, '退出跟随')
  assert.equal(await step(peer), initial)
  assert.equal((await state(peer)).page, 45)
  await backRead(p)
  await p.waitForTimeout(2200)
  await click(peer, '查看读书会')
  await click(peer, '跟随主持人')
  await peer.context().setOffline(true)
  await peer.waitForTimeout(1250)
  await click(p, '上一步')
  await peer.context().setOffline(false)
  await peer.waitForTimeout(1650)
  assert.equal(await step(peer), await step(p))
  await click(p, '查看读书会')
  await click(p, '关闭房间')
  await click(p, '确认关闭所有人的房间')
  await btn(peer, '读书会').waitFor()
  await peer.close()
  console.log('PASS private notes, invite, sync, follow, replies, authorization + reconnect')
  await research(p)
  await nav(p, 7)
  await p.locator('.sceneMenuBtn').click()
  await p.locator('.popList button').last().click()
  await click(p, '逐步')
  await p.locator('.steps button').last().click()
  assert.match(await text(p, '.seat.absent'), /离席/)
  await nav(p, 8)
  assert.match(await text(p, '.orbit'), /已返回/)
  await click(p, '人物关系')
  await snap(p, 'relations')
  await click(p, '团体动力')
  await click(p, '主题对照')
  await p.locator('.topicPick button').filter({ hasText: '目光' }).click()
  await p.locator('.sample .textbtn').first().click()
  await snap(p, 'compare')
  await p.close()
  const mobile = await page(base, 390, 844)
  await snap(mobile, 'mobile')
  await mobile.locator('.mobileStrip').click()
  await click(mobile, '多角度解读')
  await snap(mobile, 'mobile-notes')
  await mobile.locator('.mobClose').click()
  await click(mobile, '打开目录')
  await mobile.locator('dialog .night').nth(2).click()
  await click(mobile, '临时查看本段')
  await click(mobile, '返回个人进度')
  for (const [width, height] of [
    [320, 700],
    [360, 740],
    [768, 1024],
    [900, 760],
    [1024, 768],
    [1366, 768],
    [1920, 1080],
  ]) {
    await mobile.setViewportSize({ width, height })
    await mobile.waitForTimeout(110)
    assert.ok(
      await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'width ' + width,
    )
    const seat = await mobile
      .locator('.seat')
      .evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()))
    for (const box of seat)
      assert.ok(box.x >= -1 && box.right <= width + 1 && box.y >= 0 && box.bottom <= height)
    if (width === 320 || width === 1366) await snap(mobile, 'width' + width)
  }
  const blocked = await browser.newPage()
  await blocked.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw Error('disabled')
    }
  })
  await blocked.goto(base+'#reader')
  await blocked.getByText('进度只能在本次会话保存').waitFor({ timeout: 5000 })
  assert.deepEqual(errors, [])
  console.log('PASS mobile + narrow screens, unavailable storage, no browser errors')
} finally {
  if (browser) await browser.close()
  server.closeAllConnections()
  server.close()
}
