// Explicit, billable integration run. Uses only the bundled fictional demo.
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { choices, respond } from '../world/providers.mjs'
import { demo, advance } from '../world/rules.mjs'
import { propose, acceptProposal } from '../world/live-api.mjs'
import { planTurn } from '../src/world/engine.ts'
import { minds } from '../src/world/minds.ts'
import assert from 'node:assert/strict'
assert.ok(process.argv.includes('--real'))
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
const path = 'qa/results/season48.json'
const run = existsSync(path)
  ? JSON.parse(readFileSync(path, 'utf8'))
  : {
      world: { ...setup(), id: 'season', log: [] },
      calls: [],
      transitions: [],
    }
const w = run.world
if (!w.log.length) demo(w)
const save = () => writeFileSync(path, JSON.stringify(run))
let failures = 0
const target = Number(process.argv.at(-1))
assert.ok([2, 4, 6, 8, 12].includes(target))
const lengths = Array(target).fill(8)
while (failures < 4 && run.calls.length < 145) {
  const night = minds(w).meeting
  const current = w.log
    .slice(w.log.map((e) => e.kind).lastIndexOf('meet') + 1)
    .filter((e) => e.autonomous)
  const meet = current.length === lengths[night - 1]
  if (night === target && meet) break
  const request = { night, meet, ok: false, iteration: target }
  run.calls.push(request)
  save()
  try {
    const diagnostic = async (...args) => {
      const r = await fetch(...args)
      if (r.ok) request.usage = (await r.clone().json()).usage
      if (meet && r.ok) {
        const choice = (await r.clone().json()).choices[0]
        try {
          const obj = JSON.parse(choice.message.content)
          console.log(
            'schema',
            Object.entries(obj.pages || {})
              .map(([k, v]) => [k, v.length, ...v.slice(-3)].join(' '))
              .join(';'),
            obj.mail?.length,
          )
        } catch {
          console.log('bad JSON', choice.finish_reason, choice.message.content.slice(-50))
        }
      }
      return r
    }
    const result = await respond(w, process.env, diagnostic, model.id, !meet, undefined, meet)
    if (meet) {
      assert.equal(Object.keys(result.night).length, 9)
      advance(
        w,
        'meet',
        {
          context:
            night === 11
              ? '最后一次围坐。临近告别，什么还想让对方知道？'
              : '第' + (night + 1) + '次见面。隔了一周，大家重新坐回圈里。',
        },
        result,
      )
    } else {
      const { actor, mind, path: journey } = planTurn(w)
      assert.ok(result.autonomous && result.model && result.who === actor.id)
      const ticket = propose(w, result, 'me')
      acceptProposal(w, { seat: 'me', ticket: result.id }, ticket)
      run.transitions.push({
        before: mind.mood,
        phase: journey.phase,
        after: minds(w).by[actor.id].mood,
      })
    }
    request.ok = true
    failures = 0
    save()
    console.log(night, current.length + 1, meet ? 'meet' : result.who + ' ' + result.body)
  } catch (err) {
    request.error = err.message.slice(0, 80)
    save()
    failures++
    console.log('failed', night, meet, err.message.slice(0, 75))
  }
}
assert.equal(
  run.transitions.length,
  lengths.reduce((a, b) => a + b, 0),
)
console.log('PASS', run.calls.length, 'requests')
