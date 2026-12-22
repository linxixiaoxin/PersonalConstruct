import assert from 'node:assert/strict'
import { circle } from '../world/circle.mjs'
import { normalizeReply } from '../world/providers.mjs'
import { promptFor, stateOf } from '../src/world/engine.ts'
import { randomUUID } from 'node:crypto'
const rows = new Map()
assert.deepEqual(
  JSON.parse(
    normalizeReply('[{"words":"我在听","to":"阿一"}]', {
      roster: [{ name: '阿一', id: 'human0' }],
      self: { id: 'X' },
    }),
  ),
  { words: '我在听', to: 'human0', body: '我在听', kind: 'speech' },
)
assert.throws(() => normalizeReply('invalid', {}))
const db = {
  getWithMetadata: (k) => structuredClone(rows.get(k)),
  setJSON(k, data, opt) {
    if (opt.onlyIfNew ? rows.has(k) : rows.get(k)?.etag !== opt.onlyIfMatch)
      return { modified: false }
    rows.set(k, structuredClone({ data, etag: randomUUID() }))
    return { modified: true }
  },
}
const people = ['me', 'Z', 'L', 'X'].map((id, i) => ({
  id,
  name: id,
  role: '成员',
  player: i === 0,
  persona: '友善',
  need: '',
  guard: '',
  secret: '',
}))
const setup = { title: '聚会', context: '第一次', source: '', people, ties: [] }
let code
const run = (uid, action, p = {}, generate) => circle(db, uid, { action, code, ...p }, generate)
const a = (...args) => run('first', ...args),
  b = (...args) => run('second', ...args)
const now = Date.now
let clock = now()
Date.now = () => clock
try {
  code = (await a('create', { nick: '阿一', setup })).code
  const row = () => rows.get('circle/' + code).data
  clock += 10 * 86400000
  await b('join', { nick: '阿二' })
  assert.equal((await a('list')).rooms[0].code, code)
  assert.equal((await b('list')).rooms[0].code, code)
  assert.deepEqual((await run('other', 'list')).rooms, [])
  await assert.rejects(run('other', 'read'))
  assert.equal((await a('join')).me, 'human0')
  await b('read', { typing: true })
  const view = await a('read')
  assert.deepEqual(view.active, ['human0', 'human1'])
  assert.deepEqual(view.typing, ['human1'])
  clock += 18000
  assert.deepEqual((await a('read')).active, ['human0'])
  await a('say', { body: '只对蓝说的第一句话', to: 'L' })
  for (let i = 0; i < 17; i++) await b('say', { body: '第' + i + '句', to: 'X' })
  await a('say', { body: '最近还好吗？', to: 'L' })
  assert.ok(promptFor(row().world).input.diary.some((d) => d.words === '只对蓝说的第一句话'))
  assert.ok(!row().world.diaries.X.some((d) => d.words === '只对蓝说的第一句话'))
  const r = await a('read')
  const auto = await a('auto', { rev: r.log.length })
  clock += 5000
  let release, signal
  const started = new Promise((resolve) => {
    signal = resolve
  })
  const delayed = a('next', { auto: true, epoch: auto.epoch, rev: r.log.length }, async () => {
    signal()
    await new Promise((resolve) => {
      release = resolve
    })
    return { id: 'late', body: '不应写回', who: 'L', to: '*' }
  })
  await started
  assert.ok((await b('read')).thinking)
  await b('interrupt')
  release()
  assert.equal((await delayed).log.length, r.log.length)
  assert.ok(!(await a('read')).automatic)
  let current = await a('auto', { rev: r.log.length })
  for (let i = 0; i < 3; i++) {
    clock += 5000
    current = await a(
      'next',
      { rev: current.log.length, epoch: current.epoch, auto: true },
      async () => ({
        id: randomUUID(),
        body: '第' + i + '次自动回应',
        who: 'L',
        kind: 'speech',
        to: 'human1',
      }),
    )
  }
  assert.ok(!current.automatic)
  await assert.rejects(b('rest', { rev: current.log.length }))
  const rest = await a('rest', { rev: current.log.length })
  assert.ok(rest.resting)
  assert.ok(rest.log.slice(-2).every((e) => e.after && e.impact))
  const snapshot = stateOf(row().world)
  const e = rest.log.at(-1)
  assert.notDeepEqual(
    snapshot.get(e.who, e.to).scores,
    stateOf(row().world, current.log.length).get(e.who, e.to).scores,
  )
  await assert.rejects(b('say', { body: '插话', to: '*' }))
  await a('resume', { topic: '第二次', rev: rest.log.length })
  const resumed = await b('join')
  assert.equal(resumed.meeting, 2)
  assert.equal(resumed.context, '第二次')
  assert.equal(resumed.me, 'human1')
  assert.ok(!('diaries' in resumed))
  assert.deepEqual(stateOf(row().world).get(e.who, e.to).scores, snapshot.get(e.who, e.to).scores)
  await a('close')
  assert.deepEqual((await b('list')).rooms, [])
  await assert.rejects(b('read'))
  console.log(
    'PASS permanent multiplayer, privacy, presence expiry, cancellation, automatic cap, diaries, after-hours, second meeting and closure',
  )
} finally {
  Date.now = now
}
