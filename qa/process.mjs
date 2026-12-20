import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, readFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { profiles } from '../src/process/profiles.ts'
import { loops } from '../src/process/loops.ts'
import { dyads } from '../src/process/dyads.ts'
import { turns } from '../src/process/turns.ts'
import { threads, focusByNight } from '../src/process/threads.ts'
import { arcs } from '../src/process/arcs.ts'
import { phases, movement } from '../src/process/groupMovement.ts'
import { landmarks } from '../src/relations/landmarks.ts'
import { lessons } from '../src/study/nights.ts'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const { scenes } = JSON.parse(readFileSync('src/data/book.json'))
const all = scenes.flatMap((s) => s.events.map((e) => ({ ...e, night: s.night })))
const ids = 'LHCGQDXZT',
  byId = new Map(all.map((e, i) => [e.id, { ...e, i }]))
const names = [
  '蓝妈妈',
  '韩教育',
  '曹人类',
  '高热忱',
  '权灵感',
  '董英才',
  '许不知',
  '张孤单',
  '带领者',
]
const check = (row, who) => {
  let last = -1
  for (const id of row.proof) {
    const e = byId.get(id)
    assert.ok(e && e.i > last, 'missing or disordered ' + id)
    last = e.i
  }
  if (who) assert.ok(row.proof.some((id) => (byId.get(id).who + byId.get(id).to).includes(who)))
}
const both = (x, a, b) =>
  (x.who.includes(a) && x.to.includes(b)) || (x.who.includes(b) && x.to.includes(a))
for (const [index, c] of [...ids].entries()) {
  check(profiles[c], c)
  assert.equal(profiles[c].moments.length, 4)
  for (const m of profiles[c].moments) check(m, c)
  check(loops[c], c)
  for (const [id] of landmarks[c].steps) assert.ok(byId.get(id).who.includes(c))
  for (const b of ids.slice(index + 1)) {
    const d = dyads[c + b]
    check(d)
    assert.ok(d.proof.filter((id) => both(byId.get(id), c, b)).length >= 3, c + b)
  }
}
assert.equal(Object.keys(dyads).length, 36)
assert.equal(turns.length, 12)
turns.forEach((t, i) => {
  check(t)
  assert.ok(t.proof.every((id) => byId.get(id).night === i + 1))
  assert.ok(dyads[t.pair])
  assert.ok(threads[focusByNight[i + 1]].steps.some(([n]) => n === i + 1))
})
console.log(
  'PASS 9 profiles, 36 turning points, 9 loops, all 36 pair sequences, 12 process readings',
)
const expected = [
  /来听听/,
  /质疑他的意图/,
  /气氛沉/,
  /少被/,
  /尴尬/,
  /喜欢/,
  /门/,
  /轻拍/,
  /还给他/,
  /施压/,
  /同意/,
  /眼里含泪/,
]
lessons
  .slice(1)
  .forEach((l, i) => assert.match(all[byId.get(l.moments[1][0]).i + 1].text, expected[i]))
const executablePath = [
  process.env.BROWSER_PATH,
  chromium.executablePath(),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
].find((x) => x && existsSync(x))
process.env.ROOM_DIR = mkdtempSync(resolve(tmpdir(), 'twelve-process-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/'
const out = 'qa/results'
mkdirSync(out, { recursive: true })
const errors = []
let browser
const create = async (hash = '#changes=X') => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errors.push(m.text())
  })
  await page.goto(url + hash)
  return page
}
import {clickNav as click} from './nav.mjs'
const fit = async (p, label) => {
  const sizes = await p.evaluate(() =>
    [
      ...document.querySelectorAll(
        'html,header,.views,.explore,.studyBody,.relNav,.processLead,.dyadPlot,.netGrid,.processPlot,.practiceBox,.prediction,.pairPick,.turnRail,.cycleBlock,.pathRoll,.journey,.changes,.arcStory,.arcWhy,.arcIntro,.subjects,.arcStops,.arcColumns',
      ),
    ]
      .filter((v) => v.scrollWidth > v.clientWidth + 2)
      .map((v) => [v.className, v.scrollWidth, v.clientWidth]),
  )
  assert.deepEqual(sizes, [], label + ' ' + JSON.stringify(sizes))
}
try {
  browser = await chromium.launch({ headless: true, executablePath })
  const p = await create()
  const b = (name) => click(p, name),
    l = (selector) => p.locator(selector)
  const snap = async (name) => {
    await p.screenshot({ path: out + '/process-' + name + '.png' })
  }
  const study = async () => {
    await l('.modebtn').click()
    await l('.modes button').last().click()
  }
  const resume = async () => {
    await l('.modebtn').click()
    await l('.modes button').first().click()
  }
  await l('.changes').waitFor()
  assert.equal(await l('.nightStops button').count(), 1)
  assert.doesNotMatch(await l('.changes').innerText(), /吼叫|离席|延长团体|拯救/)
  await l('.openArc').click()
  await snap('individual')
  assert.match(await l('.arcWhy').innerText(), /追踪与权灵感的关系/)
  await l('.arcWider button').click()
  assert.match(await l('.arcStory h2').innerText(), /道歉/)
  await snap('group')
  for (let i = 0; i < 4; i++) {
    await l('.phaseTabs button').nth(i).click()
    assert.equal(await l('.phaseReading').innerText(), phases[i].lead)
    for (let j = 0; j < 3; j++) {
      await l('.nightStops button').nth(j).click()
      assert.equal(await l('.arcWhy h2').innerText(), movement[3 * i + j].mechanism)
    }
  }
  for (const [j, c] of [...ids].entries()) {
    await l('.subjects button')
      .nth(j + 1)
      .click()
    assert.equal(await l('.nightStops button').count(), 4)
    for (let i = 0; i < 4; i++) {
      await l('.nightStops button').nth(i).click()
      assert.equal(await l('.arcStory p').first().innerText(), arcs[c].stages[i][0])
      assert.equal(await l('.arcWhy p').first().innerText(), arcs[c].stages[i][1])
      assert.equal(
        await l('.arcStory .exchange').first().locator('.evidenceItem').count(),
        profiles[c].moments[i].proof.length,
      )
    }
  }
  await b('分享')
  assert.match(await l('dialog .url').innerText(), /v=3.*a=T/)
  await b('关闭')
  await resume()
  await l('.changes').waitFor()
  assert.equal(await l('.nightStops button').count(), 1)
  console.log(
    'PASS character perspectives, all 36 changes, 4 group phases, 12 group readings, return to personal progress',
  )
  await b('人物关系')
  assert.match(await l('.pathView .processLead').innerText(), /许不知/)
  await b('互动明细')
  assert.equal(await l('.scopeStrip button').first().getAttribute('aria-pressed'), 'true')
  const pairCount = () =>
    l('.detailRecords .chips button').filter({ hasText: '带领者' }).locator('strong').innerText()
  assert.equal(await pairCount(), '0')
  await l('.scopeStrip button').nth(1).click()
  assert.equal(await pairCount(), '24')
  await l('.scopeStrip button').nth(2).click()
  assert.equal(await pairCount(), '24')
  await b('人物画像')
  assert.equal(await l('.turnRail button').count(), 1)
  assert.doesNotMatch(await l('.pathView').innerText(), /离席|延长团体|拯救/)
  await b('关系演变')
  assert.equal(await l('.processLead .challenge').count(), 0)
  await b('团体动力')
  await b('动力流变')
  assert.equal(await l('.processPlot button:enabled').count(), 1)
  assert.equal(await l('.groupTrail button').count(), 1)
  await l('.showWhole').click()
  assert.equal(await l('.processPlot button:enabled').count(), 12)
  for (let n = 1; n <= 12; n++) {
    await l('.processPlot button')
      .nth(n - 1)
      .click()
    assert.equal(await l('.flow h3').innerText(), turns[n - 1].ask)
    const single = all.filter(
      (x) =>
        x.night === n &&
        x.kind === '>' &&
        x.who.length === 1 &&
        x.to.length === 1 &&
        x.who !== x.to &&
        ids.includes(x.who) &&
        ids.includes(x.to),
    )
    const members = single.filter((x) => (x.who + x.to).indexOf('T') === -1)
    const result = [
      [single.length - members.length, single.length],
      [
        members.filter((x) => x.reply && members.some((r) => r.id === x.reply)).length,
        members.length,
      ],
      [new Set(members.map((x) => [x.who, x.to].sort().join(''))).size, 28],
    ]
    for (let i = 0; i < 3; i++) {
      await l('.measureSwitch button').nth(i).click()
      assert.ok(
        (
          await l('.processPlot button')
            .nth(n - 1)
            .getAttribute('aria-label')
        ).endsWith(result[i].join(' / ')),
      )
    }
  }
  for (const [i, size] of [12, 5, 6, 6, 6].entries()) {
    await l('.threadSelect button').nth(i).click()
    assert.equal(await l('.groupTrail button').count(), size)
    if (i > 0)
      for (const [j, [n, , change]] of threads[i - 1].steps.entries()) {
        await l('.groupTrail button').nth(j).click()
        assert.equal(await l('.crossNight p').innerText(), change)
        const previous = threads[i - 1].steps[j - 1]
        const count = previous ? turns[previous[0] - 1].proof.length + turns[n - 1].proof.length : 0
        assert.equal(await l('.crossNight .evidenceItem').count(), count)
      }
  }
  await l('.threadSelect button').nth(3).click()
  await l('.processPlot button').nth(7).click()
  await l('.measureSwitch button').first().click()
  await snap('flow')
  await l('.flow').evaluate((el) => el.scrollTo(0, 0))
  await snap('cross')
  await l('.flow article .processLinks button').first().click()
  assert.match(await l('.processLead h3').innerText(), /刺痛/)
  for (const [key, d] of Object.entries(dyads)) {
    const first = l('.pairPick select').first(),
      second = l('.pairPick select').last()
    const f = await first.inputValue()
    if ((await second.inputValue()) === key[0])
      await second.selectOption([...ids].find((k) => k !== key[0] && k !== f))
    await first.selectOption(key[0])
    await second.selectOption(key[1])
    assert.equal(await l('.processLead h3').innerText(), d.title)
    assert.equal(await l('.evidence').first().locator('.evidenceItem').count(), d.proof.length)
  }
  await b('人物画像')
  for (const [i, c] of [...ids].entries()) {
    await l('.picker button').nth(i).click()
    assert.equal(await l('.cycleBlock h3').innerText(), loops[c].title)
    assert.equal(await l('.turnRail button').count(), 4)
  }
  await l('.picker button').nth(6).click()
  await snap('portrait')
  await l('.turnRail button').nth(2).click()
  assert.equal(
    await l('.turnRail button[aria-pressed=true]')
      .innerText()
      .then((t) => t.includes('回来')),
    true,
  )
  assert.match(await l('.steps .picked').innerText(), /吼叫/)
  await l('.pathPoint .pinMoment').first().click()
  await l('.pathPoint .pinMoment').last().click()
  assert.equal(await l('.pathPair button').count(), 2)
  await l('.cycleBlock .processLinks button').first().click()
  await snap('pair')
  await l('.evidenceLine').first().click()
  await b('回到这个动作')
  await l('.orbit').waitFor()
  await p.goBack()
  await l('.dyadPlot').waitFor()
  await b('关系网络')
  await b('全组')
  await l('.netBrowse select').selectOption('8')
  await l('.netControls label select').selectOption('7')
  await b('选择许不知')
  await b('选择权灵感')
  for (const mode of ['单夜', '累计']) {
    await b(mode)
    const counts = await l('.netPair .netEvidence').evaluateAll((ns) =>
      ns.map((n) => n.querySelectorAll('button').length),
    )
    assert.deepEqual(
      counts,
      [8, 7].map(
        (n) =>
          all.filter(
            (x) => x.night && (mode === '单夜' ? x.night === n : x.night <= n) && both(x, 'X', 'Q'),
          ).length,
      ),
    )
  }
  await snap('network')
  await b('分享')
  const link = await l('dialog .url').innerText()
  assert.match(link, /rel=network/)
  assert.match(link, /vs=7/)
  assert.match(link, /sum=1/)
  await b('关闭')
  console.log(
    'PASS evidence, spoiler boundaries, all dyads, connected views, 36 per-night metrics, network counts',
  )
  await b('观察训练')
  await b('逐夜推演')
  assert.equal(await l('.practiceBox select option').count(), 12)
  assert.equal(await l('.layout').isVisible(), false)
  assert.equal(await l('.answerBlock').count(), 0)
  await l('.practiceBox select').selectOption({ index: 0 })
  await l('.prediction button').nth(1).click()
  await l('.practiceRespond textarea').fill('私人依据')
  await b('提交并揭晓')
  assert.match(await l('.answerBlock').innerText(), /一致/)
  await l('.practiceRespond textarea').fill('私人反思')
  await b('保存复盘')
  await b('目光接话')
  assert.equal(await l('.practiceBox select option').count(), 40)
  await b('沉默之后')
  assert.equal(await l('.practiceBox select option').count(), 32)
  await b('我的复盘')
  const download = p.waitForEvent('download')
  await b('导出复盘')
  assert.match(readFileSync(await (await download).path(), 'utf8'), /私人反思/)
  await b('关闭')
  await resume()
  await p.reload()
  await b('观察训练')
  await b('我的复盘')
  await l('.practiceRow').first().click()
  assert.match(await l('.answerBlock').innerText(), /私人依据/)
  await b('关闭')
  await study()
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [800, 820],
    [1024, 768],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    await b('变化解读')
    await l('.subjects button').nth(7).click()
    await fit(p, width + '个人变化')
    if (width === 390) await snap('individual-mobile')
    await b('整个团体')
    await fit(p, width + '团体变化')
    if (width === 390) await snap('group-mobile')
    await b('人物关系')
    for (const name of ['人物画像', '关系演变', '关系网络', '互动明细']) {
      await b(name)
      await fit(p, width + name)
      if (width === 390) await snap('mobile-' + name)
    }
    await b('团体动力')
    await l('.processPlot').waitFor()
    await b('动力流变')
    await fit(p, width + 'flow')
    await b('观察训练')
    await fit(p, width + 'exercise')
    if (width === 390) await snap('mobile-exercise')
    await b('关闭')
  }
  console.log('PASS practice, diary, export and responsive layout')
  const shared = await create('#at=e536a3011904&pg=178&v=2&study=flow')
  await click(shared, '进入全书研究')
  assert.match(await shared.locator('.crossNight p').innerText(), /道歉/)
  await shared.close()
  await resume()
  await b('团体现场')
  await b('读书会')
  await l('.room input').first().fill('主持')
  await b('新建读书会')
  const code = await l('.roomcode strong').innerText()
  await b('关闭')
  const peer = await create()
  await click(peer, '读书会')
  await peer.locator('.room input').first().fill('读者')
  await peer.locator('.room input').last().fill(code)
  await click(peer, '加入读书会')
  await click(peer, '跟随主持人')
  await b('查看许不知的人物关系')
  await peer.locator('.pathView').waitFor()
  await b('关系演变')
  await peer.locator('.dyadPlot').waitFor()
  await b('团体动力')
  await b('动力流变')
  await peer.locator('.processPlot').waitFor()
  await b('观察训练')
  await b('逐夜推演')
  await b('发起投票')
  await click(peer, '共读投票')
  await peer.locator('.prediction button').first().click()
  await click(peer, '提交投票')
  await peer.getByText('已投票', { exact: true }).waitFor()
  const token = await peer.evaluate(() => JSON.parse(localStorage.getItem('twelve-identity')))
  const request = async (op, more = {}) =>
    fetch(url + 'api/' + op, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, code, ...more }),
    })
  const data = await (await request('read')).json()
  assert.equal(data.poll.total, 1)
  assert.ok(!data.poll.votes && !data.poll.counts)
  assert.equal((await request('revealPoll', { poll: data.poll.id })).status, 400)
  assert.equal((await request('vote', { poll: data.poll.id, choice: 1 })).status, 400)
  await b('统一揭晓')
  await peer.locator('.answerBlock').waitFor()
  assert.equal((await (await request('read')).json()).poll.counts[0], 1)
  const disk = readFileSync(resolve(process.env.ROOM_DIR, code + '.json'), 'utf8')
  assert.doesNotMatch(disk, /私人依据|私人反思|"votes":/)
  const report = p.waitForEvent('download')
  await l('.practiceBox')
    .getByRole('button', { name: /导出已揭晓的课堂报告/ })
    .click()
  assert.match(readFileSync(await (await report).path(), 'utf8'), /1 票/)
  await b('结束本题')
  await b('关闭')
  await b('查看读书会')
  await b('关闭房间')
  await b('确认关闭所有人的房间')
  await peer.getByRole('button', { name: '读书会', exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS following, private reasoning, voting, vote limits, reveal, teacher report and room closure',
  )
} finally {
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
