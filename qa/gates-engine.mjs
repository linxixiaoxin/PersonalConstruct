import assert from 'node:assert/strict'
import { fresh, options, people, episode, cast } from '../src/gates/engine.ts'
import { realms, paths } from '../src/gates/catalog.ts'
assert.equal(paths.length, 22)
assert.equal(realms.flatMap((r) => r.episodes).length, 11)
let s,
  i = 0
const op = (id) => options(s, i).find((o) => o.id === id)
function act(id) {
  const a = op(id)
  assert(a, id)
  assert(!a.blocked, id + ' ' + a.blocked)
  a.apply()
}
for (let j = 0; j < 22; j++) {
  s = fresh()
  assert.equal(paths[j].length, 12)
  act('path' + j)
  assert(op('rise').blocked)
  for (let k = 0; k < 45; k++) {
    i = k % 3
    const w = s.worlds[i]
    if (s.strain >= 4) act('rest')
    if (s.food < 2 || s.water < 2) act('buy')
    if (w.stock < 3) act('stock')
    if (w.condition < 4) act('repair')
    if (k === 1) act('join林晚')
    act('enter')
    assert(episode(s, i)[0])
    act('skill')
    if (s.party) act('aid')
    act('trade')
    act('secret')
    act('local')
    act('help')
    act('drive')
    act('share')
    if (!op('rise').blocked) act('rise')
    assert(
      s.coins >= 0 &&
        w.condition > 0 &&
        s.water >= 0 &&
        s.food >= 0 &&
        w.stock >= 0,
    )
  }
  assert.equal(s.rank, 0)
  assert.equal(op('rise'), undefined)
  assert.equal(new Set(people(s).map((q) => q.name)).size, people(s).length)
}
i = 0
s = fresh()
act('path0')
act('enter')
s = JSON.parse(JSON.stringify(s))
act('trade')
act('retreat')
act('enter')
assert.equal(s.worlds[0].people.length, 11)
assert.equal(s.worlds[0].people.at(-1).trust, 1)
act('help')
act('drive')
act('share')
act('join林晚')
i = 1
act('enter')
act('aid')
act('take')
act('risk')
act('sell')
act('rest')
act('rest')
act('rest')
i = 0
act('leave')
act('enter')
assert.match(s.run.greeting, /林晚.*组建北行车队/)
assert.equal(cast(s, i)[0].name, '余青')
act('take')
act('risk')
act('retreat')
act('rest')
act('enter')
act('pass')
act('risk')
assert.equal(cast(s, i)[1].alive, false)
act('retreat')
act('enter')
assert(cast(s, i)[1].alive)
act('pass')
act('drive')
act('share')
assert(cast(s, i)[1].alive)
assert.equal(s.worlds[0].people[3].alive, false)
s = fresh()
assert(op('enter').blocked)
act('path0')
act('upgrade')
assert.equal(s.worlds[0].condition, 8)
assert(op('buy').blocked)
act('rest')
assert.deepEqual(
  s.worlds.map((w) => w.day),
  [22, 8, 15],
)
for (let k = 0; k < 3; k++) {
  if (s.worlds[0].stock < 3) act('stock')
  act('enter')
  act('skill')
  act('pass')
  act('drive')
  act('sell')
  if (k === 0) act('rise')
}
assert(op('rise').blocked)
assert.equal(s.worlds[0].standing, -3)
assert.match(s.worlds[0].people[0].mem[0], /碎冰/)
act('base')
act('buy')
act('enter')
act('skill')
act('local')
act('pass')
act('risk')
act('share')
act('rise')
assert.equal(s.rank, 7)
assert.equal(s.home, 1)
console.log(
  'All 22 paths reached sequence 0, 990 missions, persistence, death, reunion and companion passed',
)
