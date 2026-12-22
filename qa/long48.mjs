// Explicit, billable integration run. Uses only the bundled fictional demo.
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { choices, respond } from '../world/providers.mjs'
import { demo, advance } from '../world/rules.mjs'
import { propose, acceptProposal } from '../world/live-api.mjs'
import { planTurn } from '../src/world/engine.ts'
import { minds } from '../src/world/minds.ts'
import assert from 'node:assert/strict'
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

const w = { ...setup(), id: 'long', log: [] }
for (let i = 0; i < 100; i++) {
  if (i)
    advance(w, 'meet', {
      context: '第 ' + (i + 1) + ' 夜，大家再次围坐。',
      seat: 'me',
    })
  for (let j = 0; j < 4; j++) advance(w, 'listen', {})
}
const seen = new Set(),
  dup = []
const rows = w.log.filter((e) => e.kind !== 'meet' && !e.after)
for (const e of rows) {
  const k = e.body.replace(/[\s\p{P}]/gu, '')
  if (seen.has(k)) dup.push(e.who + k)
  seen.add(k)
}
console.log(
  rows.length,
  dup.length,
  dup.slice(0, 20),
  rows.filter((x) => x.scene?.topic === 'repair').length,
  rows
    .filter((x) => x.reconciliation)
    .map((x) => x.reconciliation)
    .join('/'),
  minds(w).bonds.filter((x) => x.healed).length,
)
