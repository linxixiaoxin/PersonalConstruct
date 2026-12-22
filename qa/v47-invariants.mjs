import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { dynamics } from '../src/world/interior.ts'
import { missed, diaryOf, planTurn } from '../src/world/engine.ts'
import { livePrompt, misattributed } from '../world/live-api.mjs'
import { advance } from '../world/rules.mjs'
import { specimen, judgePrompt } from '../world/experiment.mjs'
const { world: season, calls } = JSON.parse(readFileSync('qa/results/season47.json'))
const archived = JSON.parse(readFileSync('src/world/season47.json'))
assert.deepEqual(
  archived.nights.flatMap((n) => n.lines.map((x) => x.body)),
  season.log.filter((e) => e.autonomous).map((e) => e.body),
)
assert.equal(calls.filter((c) => c.ok).length, 107)
assert.equal(calls.length, archived.calls)
const base = () => ({ ...season, log: [] })
const line = (w, who, to, body, extra = {}) =>
  w.log.push({ who, to, body, kind: 'speech', id: 'q' + w.log.length, ...extra })
const meet = (w, days = 7, letter) =>
  advance(w, 'meet', { days, letter, context: '再聚', seat: 'me' })
const w = base()
line(w, 'Z', 'L', '我还没说完。')
line(w, 'C', 'H', '你呢？')
line(w, 'H', 'C', '我先走。')
assert.ok(dynamics(w).flow.by.Z.delayed.lost)
line(w, 'Z', 'L', '我想自己来说。')
assert.ok(dynamics(w).flow.events.length)
line(w, 'me', 'H', '下次我带来。')
meet(w, 1)
line(w, 'me', 'H', '上次答应你的，我带来了。')
assert.equal(dynamics(w).flow.by.H.kept, 1)
for (const id of ['X', 'C', 'Q']) line(w, id, 'Z', '你总那么说，我不同意。')
assert.equal(dynamics(w).flow.risk, 'Z')
line(w, 'me', 'Z', '我站你这边。')
line(w, 'me', 'Z', '谢谢，我愿意听。')
assert.equal(dynamics(w).flow.by.Q.noticed, 'Z')
for (const s of Object.values(dynamics(w).flow.by))
  assert.equal(
    s.attention.reduce((a, v) => a + v.share, 0),
    100,
  )
const angry = base()
for (let i = 0; i < 7; i++) line(angry, 'me', 'Q', '你必须听我说，闭嘴！')
assert.equal(dynamics(angry).flow.by.Q.action, '中途离席')
line(angry, 'Q', '*', '走出门', { kind: 'gesture' })
line(angry, 'L', '*', '不在场时的句子')
assert.ok(!dynamics(angry).intents.find((x) => x.id === 'Q').present)
assert.ok(missed(angry, 'Q').has(angry.log.at(-1)))
assert.ok(!diaryOf(angry, 'Q').some((x) => x.words.includes('不在场')))
const mail = base()
meet(mail, 30, { id: 'Z', body: '独有私信编号34567' })
for (let i = 0; i < 20; i++) {
  const { input } = livePrompt(mail)
  if (input.self.id !== 'Z') assert.doesNotMatch(JSON.stringify(input), /独有私信编号/)
  advance(mail, 'listen', {})
}
assert.equal(dynamics(mail).flow.day, 30)
const before = JSON.stringify(mail.log)
const fork = advance(mail, 'fork', { at: 3, title: '另一晚' })
advance(fork, 'listen', {})
assert.equal(JSON.stringify(mail.log), before)
const flagged = season.log.findIndex((e) => e.body.startsWith('曹老师，你上回问我'))
assert.ok(misattributed({ ...season, log: season.log.slice(0, flagged) }, season.log[flagged]))
const study = specimen({ sample: { ...season, study: 'blind', log: season.log.slice(0, 10) } })
assert.doesNotMatch(JSON.stringify(judgePrompt(study)), /weights|tuning|nightPages|diary/)
assert.equal(planTurn(mail).actor.player, undefined)
console.log(
  'PASS chronology, identity, interruptions, attribution, absence, mail privacy, limits, crisis, replay, fork, archive and blind review',
)
