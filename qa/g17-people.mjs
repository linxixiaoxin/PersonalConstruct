import assert from 'node:assert/strict'
import { Community, dayOf, ticksPerHour } from '../src/gates/road/g17/community.ts'
import { residents } from '../src/gates/road/g17/residents.ts'
import { createTrip } from '../src/gates/road/g17/trip.ts'
import { places, inside } from '../src/gates/road/g17/route.ts'
const t = await createTrip(null, true),
  s = t.s,
  c = t.people
const advance = (sim, hours) => {
  for (let i = 0; i < hours; i++) sim.advance()
}
assert.equal(residents.length, 20)
assert.equal(new Set(residents.map((p) => p.name)).size, 20)
assert.equal(new Set(residents.map((p) => p.story)).size, 20)
assert.deepEqual(
  places.map((p) => residents.filter((a) => a.home === p.id).length),
  [4, 4, 4, 4, 4],
)
for (const r of residents) {
  assert.ok(r.manner && r.story && r.voice && r.goals.length === 3)
  assert.equal(r.bonds.length, 2)
  for (const [id, reason] of r.bonds) assert.ok(id !== r.id && residents[id] && reason)
  if (r.slot === 3) assert.equal(residents[r.bonds[0][0]].home, (r.home + 1) % 5)
  const a = c.pose(r.id)
  assert.equal(!!inside(a), r.slot < 2)
}
const idle = { x: 0, y: 0, brake: false }
for (let i = 0; i < ticksPerHour; i++) t.tick(idle)
assert.equal(c.hour, 0)
s.paused = false
for (let i = 0; i < ticksPerHour; i++) t.tick(idle)
assert.equal(c.hour, 1)
assert.equal(c.meet(s, 0), false)
s.driving = false
const near = (id, sim = c) => Object.assign(s.hero, sim.pose(id))
near(0)
assert.equal(c.meet(s, 0), true)
assert.deepEqual(c.visitor.asked, [])
assert.match(c.act(s, 0, 'ask'), /呼号/)
assert.deepEqual(c.visitor.asked, [0])
assert.match(c.act(s, 0, 'help'), /多带/)
assert.match(c.act(s, 0, 'help'), /今天已经/)
assert.equal(c.visitor.helped, dayOf(c.hour))
advance(c, 2)
assert.ok(c.data.people[3].journey)
assert.equal(c.data.people[3].journey.load, 2)
assert.equal(c.meet(s, 3), false)
const unassisted = new Community()
advance(unassisted, 3)
assert.equal(unassisted.data.people[3].journey.load, 1)
advance(c, 13)
advance(unassisted, 13)
assert.deepEqual(c.outcome.slice(0, 2), [1, 1])
assert.deepEqual(unassisted.outcome.slice(0, 2), [-1, -1])
assert.notEqual(c.data.people[3].ties[0], unassisted.data.people[3].ties[0])
advance(unassisted, 32)
assert.deepEqual(unassisted.outcome, [-1, -1, 1, 1, 1])
assert.ok(unassisted.data.people.every((p) => p.notes.length > 0))
assert.ok(unassisted.data.people.every((p) => p.work || p.stage || p.journey))
assert.equal(unassisted.data.news.filter((n) => n.kind === 'story').length, 5)
assert.ok(unassisted.data.episodes.includes(2))
advance(unassisted, 48)
assert.deepEqual([...unassisted.data.episodes].sort(), [0, 1, 2, 3, 4])
assert.ok(unassisted.data.news.length <= 90)
const d = new Community()
near(1, d)
assert.match(d.act(s, 1, 'take'), /问清楚/)
d.act(s, 1, 'ask')
d.act(s, 1, 'take')
assert.equal(d.visitor.parcel, 0)
assert.match(d.act(s, 1, 'give'), /不在这里/)
near(4, d)
assert.match(d.act(s, 4, 'give'), /收到了/)
assert.equal(d.data.received[0], 1)
d.act(s, 4, 'give')
assert.equal(d.data.received[0], 1)
advance(d, 8)
assert.equal(d.outcome[0], 1)
console.log(
  'PASS 20 people, 40 directed ties, goals, shifts, cautious refusal, real deliveries and two different rescue outcomes',
)
const storage = new Map()
const store = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) }
const old = new Community()
old.attach(store, 'north', 'liu', 100)
near(0, old)
old.act(s, 0, 'ask')
old.hide(100)
old.resume(100 + 60000 * 9)
assert.equal(old.away, 9)
assert.equal(old.hour, 9)
old.resume(100 + 60000 * 9)
assert.equal(old.hour, 9)
const second = new Community()
second.attach(store, 'north', 'fang', 100 + 60000 * 9)
assert.equal(second.hour, 9)
assert.deepEqual(second.visitor.asked, [])
second.save(100 + 60000 * 9)
old.save(100 + 60000 * 10)
assert.match(old.error, /另一窗口/)
const later = new Community()
later.attach(store, 'north', 'liu', 100 + 60000 * 109)
assert.equal(later.hour, 57)
assert.deepEqual(later.visitor.asked, [0])
later.data.offline = false
later.hide(100 + 60000 * 110)
later.resume(100 + 60000 * 160)
assert.equal(later.hour, 57)
const branch = new Community()
branch.attach(store, 'fork', 'liu', 100 + 60000 * 160)
assert.equal(branch.hour, 0)
assert.deepEqual(branch.visitor.asked, [])
const bad = new Community()
bad.attach({ getItem: () => '{', setItem: () => assert.fail('do not modify a broken save') }, 'x', 'x')
assert.ok(bad.error)
t.dispose()
console.log(
  'PASS pause, offline catch-up, cap, opt-out, conflict, corrupt save, per-hero conversations and world-line isolation',
)
