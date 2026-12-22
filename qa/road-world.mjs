// Run with Node 24. This suite uses a throwaway memory store exclusively.
import assert from 'node:assert/strict'
import { Journey } from '../src/gates/road/world.ts'
import { fresh, options } from '../src/gates/engine.ts'
import { order, step } from '../src/gates/road/sim.ts'
import { generator, pump, radio } from '../src/gates/road/types.ts'

class Store {
  data = new Map()
  failIndex = false
  getItem(key) {
    return this.data.get(key) ?? null
  }
  setItem(key, value) {
    if (this.failIndex && key === 'gates.road.v1') throw Error('quota')
    this.data.set(key, value)
  }
  removeItem(key) {
    this.data.delete(key)
  }
}
const act = (j, id) =>
  assert.equal(j.act('world:' + id), true, id + ' · ' + j.error + ' · ' + j.actions.map((a) => a.id))
const position = (j, p) => {
  j.road.driving = false
  Object.assign(j.road.hero, p)
}
const live = (j, seconds) => {
  const r = j.road
  const start = r.time
  step(r, { x: 0, y: 0, brake: false, fire: false, aim: null }, seconds)
  j.tick(r.time - start)
}
const wind = (j) => {
  const r = j.road
  r.paused = false
  position(j, radio)
  r.time = r.stormEnd - 0.1
  live(j, 0.2)
  assert.ok(r.cleared)
}

const store = new Store()
{
  const escort = new Journey(new Store())
  live(escort, 10)
  order(escort.road, { id: 'ride' })
  act(escort, 'shareWater')
  act(escort, 'lend')
  live(escort, 5)
  assert.equal(escort.road.flags.stored, false)
  position(escort, radio)
  live(escort, 55)
  assert.equal(escort.road.car.gone, true)
  act(escort, 'recover')
  assert.equal(escort.road.car.gone, false)
  assert.equal(escort.road.flags.departed, false)
}
let j = new Journey(store)
const main = j.lineId
assert.ok(j.road.driving)
live(j, 14)
assert.ok(j.road.car.y > 80)
order(j.road, { id: 'ride' })
assert.ok(!j.road.driving)
position(j, generator)
const before = j.road.car.fuel
j.road.paused = true
j.road.queue.push({ id: 'help' }, { id: 'move', point: { x: 13, y: 96 } })
assert.ok(j.checkpoint())
const beforeStorm = j.nodes[0].id
j.road.queue = []
j.road.paused = false
act(j, 'leave')
wind(j)
const earned = j.hero.coins
live(j, 1)
assert.equal(j.hero.coins, earned)
assert.ok(j.save())
assert.ok(j.fork(beforeStorm))
assert.ok(j.road.paused)
assert.deepEqual(
  j.road.queue.map((a) => a.id),
  ['help', 'move'],
)
assert.ok(!j.road.cleared)
const fork = j.lineId
j.road.paused = false
j.road.queue = []
act(j, 'sell')
assert.equal(j.road.flags.power, false)
assert.ok(j.road.car.fuel > before)
wind(j)
assert.ok(j.switchLine(main))
assert.equal(j.road.flags.power, true)
assert.equal(j.road.car.fuel, before)
assert.equal(j.hero.coins, earned)
assert.ok(j.switchLine(fork))
j = new Journey(store)
assert.equal(j.lineId, fork)
assert.equal(j.road.flags.power, false)
assert.equal(j.travel(4), false)
position(j, j.road.car)
order(j.road, { id: 'ride' })
assert.ok(j.road.driving)
assert.ok(j.travel(1))
assert.ok(j.road.driving)
position(j, radio)
assert.equal(j.act('world:connect'), false)
j.road.bag.push('便携电瓶')
act(j, 'connect')
assert.equal(j.road.flags.power, true)
act(j, 'rescue')
assert.ok(j.road.flags.meds)
assert.ok(j.travel(2))
assert.equal(j.road.car.gone, true)
position(j, radio)
if (!j.road.flags.signal) act(j, 'signal')
position(j, { x: -5, y: 95 })
act(j, 'father')
assert.ok(j.travel(3))
position(j, { x: pump.x + 1, y: pump.y })
order(j.road, { id: 'pump' })
live(j, 4)
assert.ok(j.road.flags.pump)
position(j, radio)
act(j, 'heat')
assert.ok(j.travel(4))
position(j, radio)
act(j, 'allies')
position(j, { x: 0, y: 116 })
act(j, 'free')
assert.equal(j.sites.filter((v) => v.cleared).length, 5)
assert.ok(j.travel(0))
assert.ok(!j.road.flags.power)
assert.equal(j.road.car.gone, true)
assert.ok(j.travel(1))
assert.equal(j.road.car.gone, false)
assert.ok(j.road.flags.power)
const days = j.days
act(j, 'rest')
assert.deepEqual(
  j.days,
  days.map((d, i) => d + [21, 7, 14][i]),
)
assert.ok(j.inHub)
assert.ok(j.travel(3))
position(j, radio)
act(j, 'harvest')
assert.ok(j.road.bag.includes('饮用水'))
act(j, 'dispatch')
order(j.road, { id: 'skill' })
live(j, 0.1)
const uses = j.hero.acts
live(j, 0.2)
assert.equal(j.hero.acts, uses)
position(j, { x: 7, y: 89 })
act(j, 'deliver')
act(j, 'rise')
assert.equal(j.hero.rank, 8)
assert.equal(j.road.rank, 8)
act(j, 'portal1')
assert.ok(j.inHub)
act(j, 'skill')
act(j, 'pass')
act(j, 'drive')
act(j, 'share')
assert.equal(j.hero.visited[0], 1)
act(j, 'portal2')
act(j, 'pass')
act(j, 'drive')
act(j, 'share')
assert.deepEqual(j.hero.visited, [1, 2])
assert.ok(j.travel(0))
const first = j.hero.id
assert.ok(j.create('猎手', 1, 'shared'))
assert.notEqual(j.hero.id, first)
assert.ok(j.road.car.gone)
assert.equal(j.hero.rank, 9)
assert.deepEqual(j.hero.visited, [])
live(j, 1)
act(j, 'rest')
assert.ok(j.heroes[0].history.length > 0)
const currentRank = j.heroes[0].rank
assert.ok(currentRank <= 8)
assert.ok(j.switchHero(first))
assert.equal(j.hero.rank, currentRank)
assert.equal(j.road.rank, currentRank)
assert.equal(j.road.name, j.hero.name)
assert.ok(j.create('独行', 7, 'new'))
assert.equal(j.heroes.length, 1)
assert.equal(j.hero.path, 7)
assert.ok(j.road.driving)
assert.ok(!j.road.cleared)
const deathSite = { x: 5, y: 70 }
position(j, deathSite)
j.road.dead = true
j.road.hero.hp = 0
const coins = j.hero.coins
j.tick(0.1)
assert.ok(j.inHub)
assert.equal(j.road.bag.length, 0)
assert.equal(j.hero.coins, coins - 3)
j.tick(0.1)
assert.equal(j.hero.coins, coins - 3)
assert.ok(j.travel(0))
position(j, deathSite)
act(j, 'pickup')
assert.ok(j.road.bag.length > 0)
assert.equal(j.act('world:pickup'), false)
const earlier = j.nodes.length
store.failIndex = true
assert.equal(j.checkpoint(), false)
assert.equal(j.nodes.length, earlier)
assert.match(j.error, /写入失败/)
store.failIndex = false
assert.ok(j.save())
const stale = new Journey(store)
assert.ok(j.save())
assert.equal(stale.save(), false)
assert.match(stale.error, /另一窗口/)

const old = fresh()
old.name = '北风'
old.path = 6
old.rank = 4
old.acts = 5
old.worlds[0].chapter = 1
old.worlds[0].flags = [false]
const raw = JSON.stringify(old)
store.setItem('gates.v1', raw)
j = new Journey(store)
assert.ok(j.legacyAvailable)
assert.ok(j.create('', 0, 'legacy'))
assert.ok(j.road.cleared)
assert.equal(j.road.flags.power, false)
assert.equal(j.hero.acts, 5)
assert.ok(j.create('', 0, 'inherit'))
assert.equal(j.hero.acts, 0)
assert.equal(j.road.rank, 4)
assert.equal(j.hero.name, '北风')
assert.equal(j.road.path, 6)
assert.equal(j.road.cleared, false)
assert.equal(store.getItem('gates.v1'), raw)
const partial = fresh()
partial.path = 0
options(partial, 0)
  .find((o) => o.id === 'enter')
  .apply()
options(partial, 0)
  .find((o) => o.id === 'help')
  .apply()
store.setItem('gates.v1', JSON.stringify(partial))
j = new Journey(store)
assert.ok(j.create('', 0, 'legacy'))
assert.ok(j.inHub)
act(j, 'drive')
act(j, 'share')
assert.ok(j.travel(0))
assert.ok(j.road.cleared)
assert.equal(j.road.flags.power, true)
assert.equal(store.getItem('gates.v1'), JSON.stringify(partial))

// Leave before windfall. The survivor award cannot be collected retrospectively.
const early = new Journey(new Store())
const originalCoins = early.hero.coins
assert.ok(early.goHub())
act(early, 'portal1')
act(early, 'pass')
assert.equal(early.sites[0].cleared, true)
act(early, 'retreat')
assert.ok(early.travel(0))
assert.equal(early.hero.coins, originalCoins)
assert.equal(early.hero.quests, 0)
assert.ok(early.travel(1))
early.tick(79)
position(early, radio)
act(early, 'rescue')
assert.equal(early.road.flags.meds, false)
assert.ok(early.sites[2].unlocked)
const unseenStore = new Store()
let unseen = new Journey(unseenStore)
const witness = unseen.hero.id
const publicNodes = unseen.nodes.length
unseen.road.ally.hp = 0
const lines = unseen.road.log.slice()
unseen.tick(0.1)
assert.equal(unseen.nodes.length, publicNodes)
assert.deepEqual(unseen.road.log, lines)
unseen = new Journey(unseenStore)
assert.equal(unseen.road.ally.hp, 0)
assert.equal(unseen.nodes.length, publicNodes)
position(unseen, { x: 8, y: 93 })
unseen.tick(0.1)
assert.equal(unseen.nodes.length, publicNodes + 1)
assert.match(unseen.nodes[0].label, /途中见闻/)
assert.ok(unseen.create('旁观者', 3, 'shared'))
assert.equal(unseen.neighbors[0].id, witness)
assert.ok(unseen.actions.some((a) => a.id === 'world:meet:' + witness))
assert.ok(!unseen.nodes.some((n) => n.witness === 0))
unseen.tick(0.1)
assert.ok(unseen.nodes.some((n) => n.witness === 0))
const mover = new Journey(new Store())
mover.road.car.x = 3
mover.road.car.y = 84
position(mover, generator)
act(mover, 'cargo')
wind(mover)
position(mover, mover.road.car)
order(mover.road, { id: 'ride' })
assert.ok(mover.travel(1))
mover.road.car.y = 84
mover.road.car.x = 3
position(mover, radio)
act(mover, 'connect')
assert.ok(mover.road.flags.power)
assert.ok(mover.travel(0))
assert.ok(!mover.road.flags.power)
assert.ok(mover.road.car.gone)

// Fixed expedition rolls to cover an autonomous expedition, collapse, ruin and
// rebuilding. The seed belongs to the saved line, never to a running server.
const ruins = new Journey(new Store())
assert.ok(ruins.create('行商', 3, 'new'))
assert.ok(ruins.create('新来者', 2, 'shared'))
ruins.t.seed = 23456
for (let i = 0; i < 100 && !ruins.t.ruins[0]; i++) act(ruins, 'rest')
assert.ok(ruins.t.ruins[0])
assert.ok(ruins.heroes[0].history.length)
assert.ok(ruins.travel(0))
assert.equal(ruins.road.ally.hp, 0)
position(ruins, radio)
act(ruins, 'rebuild')
assert.equal(ruins.road.ally.hp, 0)
assert.ok(ruins.road.flags.pump)
assert.deepEqual(ruins.hero.visited, [0])
assert.equal(ruins.act('world:rebuild'), false)
for (let path = 0; path < 22; path++) {
  assert.ok(ruins.create('测试' + path, path, 'shared'))
  position(ruins, radio)
  act(ruins, 'dispatch')
  if (ruins.actions.some((a) => a.id === 'world:relay')) act(ruins, 'relay')
  if (ruins.actions.some((a) => a.id === 'world:barter')) act(ruins, 'barter')
  ruins.road.flags.clue = true
  order(ruins.road, { id: 'skill' })
  live(ruins, 0.1)
  position(ruins, { x: 7, y: 89 })
  act(ruins, 'deliver')
  assert.equal(ruins.hero.proof, true, 'profession proof ' + path)
  assert.ok(ruins.road.ally.hp === 0)
}
console.log(
  'Road worlds passed: 5 sites, survival, branches, shared heroes, death, promotion, portals, write failure, both legacy paths, collapse, 22 paths in ruins.',
)
