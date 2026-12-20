import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, readFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { replay } from '../src/people/engine.ts'
import { cast } from '../src/people/schema.ts'
import { questions } from '../src/people/questions.ts'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const { scenes } = JSON.parse(readFileSync('src/data/book.json'))
const all = scenes.flatMap((s) => s.events.map((e) => ({ ...e, night: s.night })))
const byId = new Map(all.map((e, i) => [e.id, { ...e, i }]))
const groupOpinions = {
  e2f94ad1f00f: 'Q', // p.132, inference, unnamed
  e23797bdda6c: 'HGZT',
  e3ce58901995: 'LXQDGZ',
  ea07901fe0c3: 'CLXHZQ',
  ec9b898300b5: 'ZCXQLD',
  e7a3936bb915: 'CDLZHG',
}
const actors = {},
  counts = { said: 0, read: 0 }
const moves = ['share', 'care', 'ask', 'frame', 'hold', 'challenge']
function verify(item, who) {
  assert.ok(item.proof.length)
  const rows = item.proof.map((id) => byId.get(id))
  assert.ok(
    rows.every((r, i) => r && (!i || rows[i - 1].i < r.i)),
    who + JSON.stringify(item),
  )
  assert.ok(
    rows.some((r) => r.who.includes(who)),
    who + JSON.stringify(item),
  )
  return rows
}
for (const a of cast) {
  const actor = (await import('../src/people/cast/' + a + '.ts'))[a]
  actors[a] = actor
  assert.equal(actor.id, a)
  assert.ok(verify(actor.intake, a).every((r) => r.night === 0))
  for (const k of ['need', 'attention', 'threat', 'habit', 'check'])
    assert.ok(actor.intake[k].length >= 8)
  assert.equal(actor.nights.length, 12)
  actor.nights.forEach((s, i) => {
    assert.ok(verify(s, a).every((r) => r.night === i + 1))
    assert.ok(s.title && s.thought.length >= 25 && moves.includes(s.move))
  })
  assert.deepEqual(Object.keys(actor.views).sort(), cast.filter((k) => k !== a).sort())
  for (const [b, records] of Object.entries(actor.views)) {
    let last = -1
    assert.ok(records.length >= 2)
    for (const v of records) {
      const rows = verify(v, a)
      assert.ok(rows.every((e) => e.night > 0))
      assert.ok(rows.at(-1).i > last)
      last = rows.at(-1).i
      assert.ok(
        rows.some((e) => (e.who + e.to + e.mentions + (groupOpinions[e.id] || '')).includes(b)),
        a + b + v.thought,
      )
      assert.ok(v.thought.length > 8 && v.kind in counts)
      if (v.kind === 'said') assert.ok(rows.some((e) => e.who.includes(a) && e.kind === '>'))
      counts[v.kind]++
    }
  }
}
console.log('PASS 9 interviews, 108 sourced states, 72 directed histories', counts)
const covered = new Map()
for (const [from, to, anchor, line] of questions) {
  const view = actors[from].views[to].find((v) => v.proof.includes(anchor))
  assert.ok(view && line.length > 10, from + to + anchor)
  const end = byId.get(view.proof.at(-1)).i
  assert.ok((covered.get(from + to) ?? -1) < end)
  covered.set(from + to, end)
}
assert.equal(covered.size, 72)
console.log(
  'PASS',
  questions.length,
  'observer prompts anchored to the right person and point in time',
)
const voice = {
  invite: 'invite',
  press: 'press',
  wait: 'wait',
  repair: 'repair',
  repeat: 'repeat',
  join: 'join',
}
const seat = { name: 'lead', voice, context: 'decision', tone: '', source: [] }
const scene = {
  key: 'exec',
  players: ['A', 'B'],
  seats: new Map([
    ['sales', seat],
    ['finance', seat],
  ]),
  perception: (a, b) =>
    a === 'finance' && b === 'sales' ? { summary: 'risk', source: [] } : undefined,
}
const one = { to: 'sales', other: 'finance', action: 'press' },
  two = { ...one, action: 'wait' }
const branch = replay(scene, [one, two, two, { ...one, to: 'finance', other: 'sales' }])
assert.deepEqual(
  branch.map((t) => t.player),
  ['A', 'B', 'A', 'B'],
)
assert.deepEqual(
  branch.map((t) => t.replies[0].line),
  ['press', 'repair', 'repeat', 'press'],
)
assert.deepEqual(
  branch.map((t) => t.replies.length),
  [2, 2, 2, 1],
)
assert.equal(replay(scene, [two])[0].replies[0].line, 'wait')
console.log('PASS arbitrary meeting roles, asymmetric information, deterministic branch replay')
const executablePath = [
  process.env.BROWSER_PATH,
  chromium.executablePath(),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
].find((x) => x && existsSync(x))
process.env.ROOM_DIR = mkdtempSync(resolve(tmpdir(), 'twelve-model-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/'
const out = 'qa/results'
mkdirSync(out, { recursive: true })
import {clickNav} from './nav.mjs'
const errors = []
let browser
try {
  browser = await chromium.launch({ headless: true, executablePath })
  const p = await browser.newPage({
    viewport: { width: 1366, height: 850 },
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  const l = (s) => p.locator(s),
    click = (label) => clickNav(p,label)
  const select = async (selector, i) =>
    l(selector + ' button')
      .nth(i)
      .evaluate((e) => e.click())
  const snap = (name) => p.screenshot({ path: out + '/people-' + name + '.png' })
  const fit = async (width) => {
    await p.setViewportSize({ width, height: 850 })
    const bad = await p.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          'html,header,.views,.views button,.pm,.pm-wrap,.pm-toolbar,.pm nav,.pm-content,.pm section,.pm-time button,.pm-books article,.pm-library,.pm-others,.pm-arc,.pm-trial,.pm-map',
        ),
      )
        .filter((e) => e.scrollWidth > e.clientWidth + 2)
        .map((e) => [e.className, e.scrollWidth, e.clientWidth]),
    )
    assert.deepEqual(bad, [], width + ' ' + JSON.stringify(bad))
  }
  await p.goto(url + '#people=X&b=L')
  await l('.pm-profile').waitFor()
  assert.equal(await l('.pm-roster button').count(), 9)
  assert.equal(await l('.pm-now h2').innerText(), actors.X.nights[0].title)
  assert.equal(await l('.pm-arc button:has(.lucide-lock-keyhole)').count(), 11)
  await snap('entry')
  await click('彼此眼中')
  assert.equal(await l('.pm-impression').count(), 2)
  await click('分享')
  const shared = new URL(await l('.url').innerText())
  const params = new URLSearchParams(shared.hash.slice(1))
  assert.deepEqual(
    ['v', 'desk', 'a', 'b'].map((k) => params.get(k)),
    ['4', 'pair', 'X', 'L'],
  )
  await click('关闭')
  await click('双人试演')
  await select('.pm-actions', 0)
  assert.match(await l('.pm-speech').last().innerText(), /非得接着我说/)
  assert.doesNotMatch(await l('.pm').innerText(), /下结论|刚才替你说了太多|游戏好玩/)
  await click('彼此眼中')
  await select('.pm-time', 7)
  await click('临时查看本段')
  assert.doesNotMatch(await l('.pm').innerText(), /背在身上|孤儿作比/)
  await click('返回个人进度')
  await l('.pm-expand').click()
  await l('.pm-time [aria-label="第十二夜"][aria-current=true]').waitFor()
  await snap('pair')
  for (const width of [320, 375, 390, 540, 768, 790, 900, 985, 1061, 1120, 1201, 1366])
    await fit(width)
  for (const [i, a] of cast.entries()) {
    await select('.pm-roster', i)
    for (const [j, b] of cast.filter((k) => k !== a).entries()) {
      await select('.pm-others', j)
      const expected = (k) => k.map((v) => v.thought).reverse()
      const actual = await l('.pm-direction').evaluateAll((ds) =>
        ds.map((d) => Array.from(d.querySelectorAll('.pm-impression p'), (e) => e.textContent)),
      )
      assert.deepEqual(actual, [expected(actors[a].views[b]), expected(actors[b].views[a])], a + b)
    }
  }
  console.log('PASS all 72 directions rendered with exact chronological evidence order')
  await click('心理轨迹')
  for (const [i, a] of cast.entries()) {
    await select('.pm-roster', i)
    for (let n = 1; n <= 12; n++) {
      await select('.pm-time', n)
      assert.equal(await l('.pm-now h2').innerText(), actors[a].nights[n - 1].title)
      assert.equal(await l('.pm-idea').innerText(), actors[a].nights[n - 1].thought)
    }
  }
  await select('.pm-roster', 6)
  await select('.pm-time', 8)
  await snap('mind')
  for (const width of [320, 390, 600, 781, 1061, 1366]) {
    await fit(width)
    if (width === 390) await snap('mobile')
  }
  await l('.pm-now .pm-long button').first().click()
  await click('回到之前的互动')
  assert.equal(await l('.pm-now h2').innerText(), actors.X.nights[7].title)
  await click('彼此眼中')
  await select('.pm-others', 0)
  await select('.pm-time', 5)
  assert.match(await l('.pm-pair').innerText(), /背在身上/)
  assert.doesNotMatch(await l('.pm-pair').innerText(), /孤儿作比/)
  await click('交换视角')
  assert.equal(await l('.pm-direction h3').first().innerText(), '蓝妈妈眼中的许不知')
  await click('交换视角')
  await select('.pm-time', 8)
  await click('双人试演')
  await select('.pm-actions', 1)
  assert.equal(await l('.pm-speech').count(), 2)
  assert.match(await l('.pm-speech').last().innerText(), /替你说了太多/)
  await select('.pm-actions', 2)
  assert.match(await l('.pm-turn').first().innerText(), /伙伴.*许不知/)
  await l('.pm-speech summary').first().click()
  assert.match(await l('.pm-speech').first().innerText(), /上次被要求/)
  await snap('trial')
  await click('撤回上轮')
  assert.equal(await l('.pm-turn').count(), 1)
  await click('改问蓝妈妈')
  await select('.pm-actions', 0)
  assert.match(await l('.pm-turn').first().innerText(), /伙伴.*蓝妈妈/)
  await fit(320)
  await click('重新试演')
  assert.equal(await l('.pm-turn').count(), 0)
  await select('.pm-actions', 0)
  await select('.pm-time', 10)
  assert.equal(await l('.pm-turn').count(), 0)
  await click('选材与读法')
  let num = 0
  for (let i = 0; i < 3; i++) {
    await select('.pm-library nav', i)
    num += await l('.pm-books a[href^="https://"]').count()
    for (const w of [320, 390, 768, 1366]) await fit(w)
    if (!i) await snap('reading')
  }
  assert.equal(num, 12)
  await l('.modebtn').click()
  await l('.modes button').first().click()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('twelve-read')).page), 45)
  await l('.modebtn').click()
  await click('从访谈开始')
  await click('人物模型')
  assert.equal(await l('.pm-roster button').count(), 1)
  assert.doesNotMatch(await l('.pm').innerText(), /蓝妈妈|许不知|曹人类/)
  await click('彼此眼中')
  assert.equal(await l('.pm-direction').count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    'PASS 108 moments, proof return, preview, p.11 and p.45 spoiler guards, two seats, 12 source links, 320–1366px',
  )
} finally {
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
