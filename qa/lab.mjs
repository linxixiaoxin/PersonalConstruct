import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright'
import { promptFor } from '../src/world/engine.ts'
import { stories, continuation } from '../src/lab/stories.ts'
import { ballot, orders } from '../src/lab/voteRules.ts'

assert.equal(stories.length, 7)
const proof = readFileSync('src/data/book.json', 'utf8')
for (const c of stories) {
  assert.equal(new Set(c.roles.map((r) => r[7])).size, 3)
  assert.equal(new Set(c.moves.flatMap((m) => m.ends.map((e) => e[1]))).size, 6)
  if (c.source.startsWith('/'))
    assert.ok(proof.includes(new URL(c.source, 'http://example.org').hash.slice(4, 16)))
  else if (c.source) assert.equal(new URL(c.source).protocol, 'https:')
  for (const m of c.moves) {
    assert.notEqual(m.first, m.next)
    for (const e of m.ends) {
      assert.ok(e.every((s) => s.trim().length))
      const setup = continuation(c, c.moves.indexOf(m), m.ends.indexOf(e), true)
      assert.ok(setup.context.includes(e[2]))
      assert.equal(setup.ties.length, 2)
      assert.ok(m.echo.every((s) => s.trim().length && !setup.context.includes(s)))
      assert.equal(setup.ties[0].from, c.roles[m.first][7])
      assert.equal(setup.ties[1].from, c.roles[m.next][7])
      for (const role of c.roles) assert.ok(!setup.context.includes(role[5]))
      const input = promptFor({ ...setup, id: 'test', log: [], updated: 0 }).input
      for (const t of setup.ties)
        assert.equal(JSON.stringify(input).includes(t.view), t.from === input.self.id)
      for (const role of c.roles)
        if (role[7] !== input.self.id) assert.ok(!JSON.stringify(input).includes(role[5]))
    }
  }
}
for (const own of [false, true])
  for (const mode of Object.keys(orders))
    for (let i = 0; i <= 6; i++)
      for (let j = 1; j <= 3; j++) {
        const b = ballot(own, mode, i, j)
        assert.equal(new Set(b.rows.map((x) => x.id)).size, 7)
        assert.equal(b.rows[i].publicVote, own)
        assert.equal(b.initial, 2 + Number(own))
        if (mode === 'blind') assert.deepEqual(b.changes, [])
        assert.equal(b.yes, b.rows.filter((x) => x.publicVote).length)
      }
assert.equal(ballot(false, 'open', 6, 2).yes, 6)
assert.equal(ballot(false, 'open', 0, 2).yes, 2)
assert.equal(ballot(false, 'last', 6, 2).yes, 2)
console.log('PASS 42 distinct paths with limited character perspectives, 126 ballot setups')
const dir = mkdtempSync(join(tmpdir(), 'theatre-test-'))
process.env.WORLD_DIR = join(dir, 'worlds')
process.env.ROOM_DIR = join(dir, 'rooms')
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port + '/'
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
].find((x) => x && existsSync(x))
const browser = await chromium.launch({ executablePath, headless: true })
const errors = []
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => errors.push(e.message))
  const l = (s) => p.locator(s)
  const button = (name) => p.getByRole('button', { name, exact: true })
  const click = async (name) => button(name).click()
  const tap = async (selector, i = 0) =>
    l(selector)
      .nth(i)
      .evaluate((el) => el.click())
  const to = async (where, sel) => {
    await p.goto(base + '#world=' + where)
    await l(sel).first().waitFor()
  }
  const fits = async (tag) => {
    for (const width of [320, 390, 800, 960, 1024, 1440]) {
      await p.setViewportSize({ width, height: 890 })
      const size = await p.evaluate(() => document.documentElement.scrollWidth)
      assert.ok(size <= width + 1, tag + ' ' + width + '→' + size)
    }
  }
  await to('live', '.observeBtn')
  await click('观察手记')
  await p.getByLabel('预测谁会发言').selectOption('me')
  await p.getByLabel('我看到的信号').fill('一个空位')
  await p.getByLabel('另一种解释').fill('在听')
  await click('封存预测')
  assert.match(await l('.labBet').innerText(), /待观察 0\/3/)
  await click('回到现场')
  await l('.cwBox textarea').fill('我想听听你对鲸鱼的看法。')
  await click('发言')
  await l('.cwLine.mine').last().waitFor()
  await click('观察手记')
  await p.reload()
  assert.match(await l('.labBet').innerText(), /出现了/)
  await p.getByLabel('修正我的判断').fill('问一次也可能只是想接话。')
  await p.getByPlaceholder('输入对话里的词').fill('鲸鱼')
  assert.equal(await l('.labRecordList .labEvent:visible').count(), 1)
  await fits('observation')
  await l('.labRecordList .labEvent:visible').click()
  await l('.cwBar').waitFor()
  await to('observe', '.labBet')
  assert.match(await p.getByLabel('修正我的判断').inputValue(), /接话/)
  await p.getByLabel('预测谁会发言').selectOption('me')
  await p.getByLabel('我看到的信号').fill('重试')
  await p.getByLabel('另一种解释').fill('还没轮到')
  await click('封存预测')
  await click('世界设定')
  await p.getByPlaceholder('下一次见面，在什么情境？').fill('换个主题')
  await click('开始下一次聚会')
  await click('观察手记')
  assert.match(await l('.labBet').first().innerText(), /提前结束/)
  await click('所有聚会')
  assert.ok((await l('.labHypothesis').count()) >= 1)
  console.log('PASS live forecast, evidence, word search, replays, revision')
  await to('cases', '.labStory')
  assert.equal(await l('.labStory').count(), 7)
  await click('下一个案例')
  assert.equal(await l('.labHero h2').innerText(), stories[1].title)
  await click('上一个案例')
  await tap('.labTabs button', 2)
  assert.equal(await l('.labStory').count(), 2)
  await tap('.labTabs button')
  await fits('lobby')
  await l('.voteLink:not(.labMulti)').click()
  await click('封存并开票')
  assert.match(await l('.voteResult h2').innerText(), /6 票照常办/)
  assert.equal(await l('.votes .changed').count(), 4)
  await click('负责人最后说')
  assert.match(await l('.voteResult h2').innerText(), /2 票照常办/)
  await click('同时写票')
  assert.equal(await l('.votes .changed').count(), 0)
  await click('负责人先说')
  await p.getByLabel('我的发言顺序').press('Home')
  assert.match(await l('.voteResult h2').innerText(), /2 票照常办/)
  await fits('ballot')
  await p.reload()
  await l('.votes').waitFor()
  await click('重置首轮')
  await button('封存并开票').waitFor()
  console.log('PASS lobby, filters and ballot reversal')
  for (const c of stories) {
    await to('cases&story=' + c.id, '.labListeners')
    assert.equal(await l('.labBanner h1').textContent(), c.title)
    for (const [i, m] of c.moves.entries()) {
      await tap('.labListeners button', i)
      assert.equal(await l('.labSecret').count(), 1)
      await tap('.labOptions button', i)
      await tap('.labPredict button', m.first)
      await tap('.labPredict button', 3 + i)
      if (!i) {
        await p.getByLabel('预测理由').fill('只给自己看的独立理由')
        await click('邀请伙伴盲猜')
        await tap('.mind button', m.next)
        await click('收好预测，交给伙伴')
        await click('我是伙伴，开始预测')
        assert.equal(await l('.labSecret').count(), 0)
        assert.ok(!(await l('.labStage').innerText()).includes('独立理由'))
        assert.equal(await p.getByLabel('预测理由').inputValue(), '')
        await tap('.labPredict button', m.next)
        await tap('.mind button', m.first)
        await click('揭开两份预测')
        assert.match(await l('.labMind').innerText(), /确实这样选了/)
        assert.equal(await l('.labResult').count(), 2)
      } else await click('说出这句话')
      assert.equal(await l('.labPlay .labVoice p').first().innerText(), m.answer)
      for (const [j, e] of m.ends.entries()) {
        await tap('.labOptions button', j)
        assert.equal(await l('.labEnding h2').innerText(), e[1])
        assert.equal(await l('.labSecret').count(), 3)
        assert.equal(await l('.labEcho>p').innerText(), m.echo[2])
        if (!i && !j) {
          await p.getByLabel('本局复盘').fill('原先的解释')
          await click('保存复盘')
          if (c === stories[0]) {
            await p.reload()
            assert.equal(await p.getByLabel('本局复盘').inputValue(), '原先的解释')
            await fits('compare')
          }
        }
        if (!i && j) assert.match(await l('.labPrior').innerText(), /原先的解释/)
        if (!j) await click('退回最后一次选择')
      }
      if (i < 2) await click('换句话重试')
    }
    assert.match(await l('.labPlay').innerText(), /已探索 6 \/ 6/)
    assert.ok((await l('.labChip').count()) >= 2)
  }
  await fits('ending')
  await l('.labContinue summary').click()
  await p.getByLabel('加入同屏伙伴').check()
  await p.getByLabel('把核对问题放入发言草稿').check()
  await click('创建现场')
  await l('.cwBox').waitFor()
  assert.match(await l('body').innerText(), new RegExp(stories.at(-1).title))
  assert.equal(await l('.cwBox textarea').inputValue(), stories.at(-1).moves[2].echo[2])
  await click('我 · 换座')
  assert.equal(await l('.cwBox textarea').inputValue(), '')
  await button('伙伴 · 换座').waitFor()
  await to('observe', '.labBars')
  assert.equal(await l('.labBet').count(), 0)
  assert.equal(await l('.labBars').count(), 5)
  await to('cases', '.labLedger')
  assert.match(await l('.labLedger').innerText(), /7 个故事/)
  assert.equal(await l('.labPips .done').count(), 42)
  console.log(
    'PASS all 42 endings in browser, partner hand-off, notes, replay, transfer, independent saves',
  )
  await to('library', '.kbCenter')
  const index = () =>
    l('.kbIndex .kbTopic').evaluateAll((list) =>
      list.map((el) => [el.getAttribute('href'), el.textContent.trim()]),
    )
  const topics = await index()
  assert.equal(new Set(topics.map(([href]) => href)).size, 16)
  for (const [href, title] of topics) {
    await p.goto(base + href)
    await l('article.kbCenter>h2').filter({ hasText: title }).waitFor()
    assert.ok((await l('.kbCues div').count()) >= 2, title)
    assert.ok((await l('.kbSources a').count()) > 0, title)
    assert.ok((await l('.kbExample').count()) > 0, title)
    const links = await l('.kbBook details a').evaluateAll((list) =>
      list.map((el) => [el.hash.slice(4, 16), el.textContent]),
    )
    assert.ok(
      links.length > 0 &&
        links.every(([id, caption]) => proof.includes(id) && /第 \d+ 页/.test(caption)),
      title,
    )
  }
  await fits('library')
  await click('收藏')
  await p.getByLabel('本条观察笔记').fill('一次例外')
  await click('保存笔记')
  await p.reload()
  await tap('.labTabs a', 3)
  await l('.kbCitation').waitFor()
  assert.match(await l('.kbCitation').innerText(), /一次例外/)
  await p.getByLabel('搜索知识库').fill('高管')
  await l('.kbResults .kbTopic').first().click()
  await l('.kbCenter').waitFor()
  await tap('.labTabs a', 1)
  await l('.method').waitFor()
  const methods = await index()
  assert.equal(methods.length, 12)
  for (const [href, title] of methods) {
    await p.goto(base + href)
    await l('.kbPractice h2').filter({ hasText: title }).waitFor()
  }
  await fits('practice')
  await tap('.labTabs a', 2)
  await l('.kbCitation').first().waitFor()
  const refs = await l('.kbCitation h3 a').evaluateAll((list) => list.map((x) => x.href))
  assert.equal(refs.length, 20)
  assert.ok(refs.every((h) => h.startsWith('https://')))
  await fits('sources')
  console.log(
    'PASS 16 linked concepts and book cues, 12 methods, 20 references, bookmarks, notes, responsive layouts',
  )
  await p.route('**/world/status', (r) => r.fulfill({ status: 404, body: 'Static only' }))
  await p.reload()
  await l('.cwHead.simple').waitFor()
  await to('cases&story=board', '.labEnding')
  assert.equal(await l('.labContinue').count(), 0)
  await l('.labChip').first().click()
  await l('.kbCues').waitFor()
  assert.equal(await l('.kbPractice [href="#world=observe"]').count(), 0)
  assert.deepEqual(errors, [])
  console.log('PASS static theatre and knowledge base without a world service')
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
