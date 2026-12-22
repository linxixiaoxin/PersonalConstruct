import { readFileSync, writeFileSync } from 'node:fs'
import { growth } from '../src/world/growth.ts'
import { stateOf } from '../src/world/engine.ts'
import { minds } from '../src/world/minds.ts'
import assert from 'node:assert/strict'
const { world: w, calls } = JSON.parse(readFileSync('qa/results/season.json', 'utf8'))
const people = w.people.filter((p) => !p.player)
const names = Object.fromEntries(people.map((p) => [p.id, p.name]))
const boundaries = [4, ...w.log.flatMap((e, i) => (e.kind === 'meet' ? [i + 1] : []))]
const refs = new Map(),
  runs = []
for (const [idx, start] of boundaries.entries()) {
  const end = boundaries[idx + 1] ? boundaries[idx + 1] - 1 : w.log.length
  const night = idx + 1
  const nightCalls = calls.filter((c) => c.night === night)
  const log = w.log.slice(start, end)
  if (!log.length) continue
  assert.ok(log.every((e) => e.model && e.autonomous && !e.after && names[e.who]))
  const opening = idx === 0 ? w.log.slice(0, 4).map(({ body, who }) => ({ body, who })) : []
  const lines = log.map(({ id, who, to, body, kind, note, affect, recall }, i) => {
    const ref = refs.get(recall)
    refs.set(id, { n: night, t: i + 1 })
    return { who, to, body, kind, note, affect, ref: ref?.t || 0, refNight: ref?.n }
  })
  const snapshot = { ...w, log: w.log.slice(0, end) }
  const current = stateOf(snapshot),
    startState = stateOf(w, start),
    m = minds(snapshot)
  const profiles = people.map((person) => {
    const id = person.id
    const { phase, attempt, active, repairs, learning } = growth(snapshot, person)
    const ties = people
      .filter((p) => p.id !== id)
      .map((p) => {
        const scores = current.get(id, p.id).scores
        const delta = scores.map((v, j) => v - startState.get(id, p.id).scores[j])
        return { id: p.id, scores, delta }
      })
    const page = idx ? w.log[start - 1].night[id] : undefined
    return { id, phase, attempt, active, repairs, learning, mood: m.by[id].mood, ties, page }
  })
  runs.push({
    names,
    key: 'night' + night,
    night,
    model: log[0].model,
    calls: nightCalls.filter((c) => !c.meet).length,
    nightCalls: nightCalls.filter((c) => c.meet).length,
    opening,
    lines,
    profiles,
  })
}
if (!process.argv.includes('--partial')) {
  assert.equal(runs.length, 12)
  assert.equal(runs.flatMap((r) => r.lines).length, 106)
  assert.equal(calls.filter((c) => c.meet && c.ok).length, 11)
}
writeFileSync('src/world/season.json', JSON.stringify(runs, null, 2) + '\n')
console.log('Nights', runs.length, 'turns', refs.size, 'calls', calls.length)
