import { readFileSync, writeFileSync } from 'node:fs'
import { advance } from '../world/rules.mjs'
import { respond } from '../world/providers.mjs'
import assert from 'node:assert/strict'
const r = JSON.parse(readFileSync('qa/results/v37-real.json', 'utf8'))
const before = r.trials.at(-1).w
const after = { ...before, log: before.log.slice(0, 6) }
for (let i = 0; i < 14; i++) {
  if (i === 6) advance(after, 'meet', { context: '第 2 夜，大家重新围坐。' })
  advance(after, 'listen', {})
}
for (const e of after.log) console.log(e.who, e.body)
const q = after.log.findIndex((e) => e.body.includes('没笑，我该怎么办'))
assert.ok(q > 0 && !after.log[q + 1].body.includes('这两个词'))
if (process.argv.includes('--real')) {
  const judge = await respond(
    after,
    process.env,
    fetch,
    r.config.model,
    false,
    undefined,
    false,
    true,
  )
  console.log(judge)
  const extract = (w, j) => ({
    score: j.score,
    reason: j.reason,
    log: w.log.map((e) => ({
      name: w.people.find((p) => p.id === e.who)?.name || '再聚',
      body: e.body,
      source: e.sample ? '开场' : e.model ? 'API' : '本地',
    })),
  })
  writeFileSync(
    'src/world/v37-sample.json',
    JSON.stringify([extract(before, r.judge), extract(after, judge)], null, 2),
  )
}
