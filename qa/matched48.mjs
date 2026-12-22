import { respond } from '../world/providers.mjs'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
assert(process.argv.includes('--real'))
process.loadEnvFile('.env')
import { planTurn } from '../src/world/engine.ts'
const w = JSON.parse(readFileSync('qa/results/season47.json')).world
const file = 'qa/results/matched48.json'
const rows = existsSync(file) ? JSON.parse(readFileSync(file)) : []
const model = 'deepseek/deepseek-flash'
for (const who of 'LHCGQDXZ') {
  for (const [index, e] of w.log.entries()) {
    if (rows.filter((r) => r.who === who).length >= 2) break
    if (
      e.who !== who ||
      !e.autonomous ||
      e.kind !== 'speech' ||
      rows.some((r) => r.index === index)
    )
      continue
    const world = { ...w, log: w.log.slice(0, index) }
    if (planTurn(world).actor.id !== who) continue
    let x
    for (let i = 0; i < 3 && !x; i++)
      try {
        x = await respond(world, process.env, fetch, model, true)
      } catch (err) {
        console.log(err.message)
      }
    assert(x && x.who === who)
    rows.push({ index, who, before: e.body, after: x.body, kind: x.kind })
    writeFileSync(file, JSON.stringify(rows))
    console.log(who, x.body)
  }
}
assert.equal(rows.length, 16)
const names = new RegExp(
  [
    ...w.people.filter((p) => !p.player).map((p) => p.name),
    '[蓝韩曹高权董许张](老师|姐|哥|先生|女士)',
    '[小老][蓝韩曹高权董许张]',
  ].join('|'),
  'g',
)

const i = 14
const a = rows.map((r) => ({ ...r, body: r.before, kind: 'speech' })),
  b = rows.map((r) => ({ ...r, body: r.after }))
let seed = 481 + i
const lines = [...a, ...b]
  .map((e, k) => ({
    k,
    who: e.who,
    body: e.body.replace(names, '某人'),
    kind: e.kind,
  }))
  .filter((e) => e.kind === 'speech')
for (let j = lines.length - 1; j; j--) {
  seed = (seed * 16807) % 2147483647
  const t = seed % (j + 1)
  ;[lines[t], lines[j]] = [lines[j], lines[t]]
}
async function ask(study, log) {
  for (let j = 0; j < 3; j++)
    try {
      const r = await respond(
        { ...w, study, log },
        process.env,
        fetch,
        'deepseek/deepseek-flash',
        false,
        undefined,
        false,
        true,
      )
      if (study === 'identify' ? r.ids?.length === log.length : r.left && r.right) return r
    } catch (e) {
      console.log(e.message)
    }
  throw Error(study)
}

const id = await ask('identify', lines)
const result = rows.map((r, k) => ({
  ...r,
  old: id.ids[lines.findIndex((x) => x.k === k)] || '',
  now: id.ids[lines.findIndex((x) => x.k === k + 16)] || '',
}))
console.log(
  result.filter((x) => x.old === x.who).length,
  result.filter((x) => x.now === x.who).length,
)
writeFileSync('src/world/matched48.json', JSON.stringify(result, null, 2))
