import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
// Public artifact contains only the scripted setup and fictional narrative fields.
const runs = process.argv.slice(2).map((key) => {
  assert.ok(['before', 'after', 'review', 'final'].includes(key))
  const {
    world: w,
    turns,
    calls,
  } = JSON.parse(readFileSync('qa/results/rounds-' + key + '.json', 'utf8'))
  const log = w.log.slice(4)
  assert.ok(
    log.length === turns.length &&
      log.every((e) => e.model && e.autonomous && !e.after && !e.performed),
  )
  const lines = w.log.map(({ who, to, body, kind, note, affect, recall }, i) => {
    const ref = w.log.findIndex((e) => e.id === recall)
    return { who, to, body, kind, note, affect, ref: ref >= 4 && ref < i ? ref - 3 : 0 }
  })
  const names = Object.fromEntries(w.people.filter((p) => !p.player).map((p) => [p.id, p.name]))
  return {
    key,
    names,
    calls,
    model: log[0].model,
    opening: lines.slice(0, 4),
    lines: lines.slice(4),
  }
})
writeFileSync('src/world/test-rounds.json', JSON.stringify(runs, null, 2) + '\n')
