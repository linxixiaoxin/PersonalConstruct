import { respond } from '../world/providers.mjs'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
assert(process.argv.includes('--real'))
process.loadEnvFile('.env')
const file = 'qa/results/review49final.json'
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const results = existsSync(file) ? read(file) : []
const worlds = [47, 49].map((n) => read('qa/results/season' + n + '.json').world)
const w = worlds[0]
const names = new RegExp(
  [
    ...w.people.filter((p) => !p.player).map((p) => p.name),
    '[蓝韩曹高权董许张](老师|姐|哥|先生|女士)',
    '[小老][蓝韩曹高权董许张]',
  ].join('|'),
  'g',
)
for (let i = results.length; i < 2; i++) {
  const [a, b] = worlds.map((x) => x.log.filter((e) => e.autonomous).slice(i * 16, i * 16 + 16))
  if (b.length !== 16) break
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
  const [id, ab, ba] = await Promise.all([
    ask('identify', lines),
    ask('blind', a.concat(b)),
    ask('blind', b.concat(a)),
  ])
  const sum = (x) => x.reduce((s, n) => s + n, 0)
  const scores = [
    [sum(ab.left), sum(ab.right)],
    [sum(ba.right), sum(ba.left)],
  ]
  const guesses = lines
    .map((e, j) => ({ k: e.k, who: e.who, guess: id.ids[j] }))
    .sort((a, b) => a.k - b.k)
  results.push({ scores, guesses, reason: id.reason, ab, ba })
  console.log(
    scores,
    id.reason,
    ab.reason,
    ba.reason,
    guesses.map((e) => (e.who === e.guess ? e.who : e.who + '>' + e.guess)).join(' '),
  )
  writeFileSync(file, JSON.stringify(results))
}

