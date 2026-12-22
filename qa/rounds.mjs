// Explicit, billable integration run. Uses only the bundled fictional demo.
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { choices, respond } from '../world/providers.mjs'
import { demo } from '../world/rules.mjs'
import { propose, acceptProposal } from '../world/live-api.mjs'
import { planTurn } from '../src/world/engine.ts'
import { minds } from '../src/world/minds.ts'
import assert from 'node:assert/strict'
const [flag, key, count] = process.argv.slice(2)
assert.ok(flag === '--real' && /^(before|after|review|final)$/.test(key) && Number(count) <= 50)
process.loadEnvFile('.env')
const model = choices(process.env).find((c) => c.id === 'deepseek/deepseek-flash')
assert.ok(model)
const buildSeed = await build({
  entryPoints: ['src/world/seed.ts'],
  format: 'esm',
  bundle: true,
  write: false,
  platform: 'node',
})
const { setup } = await import(
  'data:text/javascript;base64,' + Buffer.from(buildSeed.outputFiles[0].contents).toString('base64')
)
const path = 'qa/results/rounds-' + key + '.json'
const run = existsSync(path)
  ? JSON.parse(readFileSync(path, 'utf8'))
  : { world: { ...setup(), id: 'qa', log: [] }, turns: [], calls: 0 }
const w = run.world
if (!w.log.length) demo(w)
const save = () => writeFileSync(path, JSON.stringify(run))
let failed = 0
while (run.turns.length < Number(count) && failed < 3 && run.calls < Number(count) + 6) {
  const { actor, voice, mind } = planTurn(w)
  run.calls++
  save()
  try {
    const beat = await respond(w, process.env, fetch, model.id, true)
    assert.equal(beat.who, actor.id)
    assert.ok(beat.autonomous && beat.model)
    const draft = propose(w, beat, 'me')
    acceptProposal(w, { seat: 'me', ticket: beat.id }, draft)
    run.turns.push({ before: mind.mood, after: minds(w).by[actor.id].mood, move: voice.move })
    save()
    failed = 0
    console.log(run.turns.length, beat.who, beat.body)
  } catch (err) {
    failed++
    console.log('request failed', err.name, err.message.slice(0, 70))
  }
}
assert.equal(run.turns.length, Number(count))
