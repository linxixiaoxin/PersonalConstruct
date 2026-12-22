import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { misattributed } from '../world/live-api.mjs'
const { world: w, calls } = JSON.parse(readFileSync('qa/results/season49.json'))
const names = Object.fromEntries(w.people.map((x) => [x.id, x.name]))
const nights = [{ lines: [] }]
const prior = []
for (const e of w.log) {
  if (e.kind === 'meet') {
    assert.ok(e.model && Object.keys(e.night).length === 9)
    nights.push({
      lines: [],
      life: Object.entries(e.night).map(([id, x]) => ({
        id,
        feeling: x.feeling,
        life: x.life,
        diary: x.diary,
        peer: x.peer,
        stance: x.stance,
        mail: x.mail.filter((m) => m.from === id),
      })),
    })
  } else if (e.autonomous) {
    assert.ok(e.model)
    const ref = prior.findIndex((x) => x.id === e.recall)
    nights.at(-1).lines.push({
      repair: e.reconciliation || '',
      who: e.who,
      to: e.to,
      body: e.body,
      kind: e.kind,
      note: e.note,
      affect: e.affect,
      ref: ref + 1,
      flag: misattributed({ ...w, log: prior }, e),
    })
    prior.push(e)
  }
}
assert.equal(nights.length, 4)
assert.equal(prior.length, 32)
const stats = nights.map((n, i) => {
  const lines = n.lines
  assert.equal(lines.length, 8)
  const requests = calls.filter((c) => c.night === i + 1)
  return {
    calls: requests.length,
    errors: requests.filter((c) => !c.ok).map((c) => c.error || '未完成'),
    speakers: new Set(lines.map((e) => e.who)).size,
    questions: lines.filter((e) => /[?？]/.test(e.body)).length,
  }
})
console.log(
  stats.map((x) => [x.calls, x.speakers, x.questions]),
  nights.flatMap((n) => n.lines.filter((l) => l.flag).map((x) => x.body)),
)
const review = JSON.parse(readFileSync('qa/results/review49final.json', 'utf8'))
assert.equal(review.length, 2)
const tally = (side, id) => {
  const all = review.flatMap((r) =>
    r.guesses.filter((g) => Math.floor(g.k / 16) === side && (!id || g.who === id)),
  )
  return [all.filter((g) => g.who === g.guess).length, all.length]
}
console.log(
  [0, 1].map((i) => tally(i)),
  review.map((r) => r.scores),
  prior.filter((e) => e.reconciliation).map((e) => e.body),
)
writeFileSync(
  'src/world/season49.json',
  JSON.stringify(
    {
      review,
      names,
      nights,
      stats,
      opening: w.log.slice(0, 4).map(({ who, body }) => ({ who, body })),
      model: prior[0].model,
      calls: calls.length,
      tokens: calls.reduce((n, c) => n + (c.usage?.total_tokens || 0), 0),
    },
    null,
    2,
  ),
)

