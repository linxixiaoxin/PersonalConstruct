// Standalone deterministic tests. Run with Node 24: node qa/road-sim.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freshRoad, step, order, cards, visible, sheltered } from '../src/gates/road/sim.ts'
import { paths } from '../src/gates/catalog.ts'
import { garage, radio, supplies } from '../src/gates/road/types.ts'

const idle = { x: 0, y: 0, brake: false, fire: false, aim: null }
const go = (s, t, keys = {}) => step(s, { ...idle, ...keys }, t)
const act = (s, id, point) => order(s, { id, point })
function arrive(path = 0, rank = 9) {
  const s = freshRoad(0, '游侠', path, rank)
  go(s, 10)
  act(s, 'ride')
  assert.equal(s.driving, false)
  return s
}
const clone = (s) => JSON.parse(JSON.stringify(s))
test('请求掩护后走到电闸并切断供电，可以接回原先的设备', () => {
  const s = arrive()
  s.flags.radio = s.flags.pump = true
  s.paused = true
  act(s, 'help')
  act(s, 'breaker')
  s.paused = false
  go(s, 9)
  assert.ok(s.flags.cut && !s.flags.radio && !s.flags.pump)
  act(s, 'breaker')
  go(s, 0.25)
  assert.ok(!s.flags.cut && s.flags.radio && s.flags.pump)
})

test('巡航右绕路障，靠站，重新巡航驶离风区', () => {
  const s = freshRoad()
  go(s, 3.5)
  assert(s.slow > 0 && s.car.x > 1.5)
  go(s, 6.5)
  assert(s.flags.parked && !s.car.cruise && s.car.health === 100)
  assert(Math.abs(s.car.y - 84) < 1 && s.car.fuel < 76)
  act(s, 'cruise')
  go(s, 12)
  assert(s.car.y > 170 && sheltered(s))
  assert(!s.cleared)
  go(s, 99)
  assert(s.cleared && !s.dead)
})
test('玩家随时接管，刹停、转向、碰撞后倒车和重新巡航', () => {
  const s = freshRoad()
  go(s, 5, { y: 1 })
  assert(!s.car.cruise && s.car.health < 100 && s.car.y < 47)
  go(s, 2, { y: -1 })
  assert(s.car.velocity < 0 && s.car.y < 40)
  act(s, 'cruise')
  go(s, 10)
  assert(s.flags.parked)
  const t = freshRoad()
  go(t, 1)
  go(t, 0.3, { x: 1 })
  assert(t.car.angle > 0 && !t.car.cruise)
  go(t, 1, { brake: true })
  assert.equal(t.car.velocity, 0)
})
test('可存档的固定步长，中途恢复与连续推进一致', () => {
  const s = freshRoad()
  go(s, 3.007)
  const t = clone(s)
  go(s, 12)
  for (let i = 0; i < 240; i++) go(t, 0.05)
  assert(Math.abs(s.local.partial - t.local.partial) < 1e-9)
  delete s.local.partial
  delete t.local.partial
  assert.deepEqual(s, t)
})
test('战术暂停编排拾取、调查、接电、抽油和上车，资源只结算一次', () => {
  const s = arrive()
  assert(cards(s).some((c) => c.label === '拾取扳手'))
  s.paused = true
  for (const id of ['loot', 'scan', 'radio', 'pump', 'refuel', 'ride']) act(s, id)
  const before = clone(s)
  go(s, 4)
  assert.deepEqual(s, before)
  s.paused = false
  go(s, 20)
  assert(s.flags.looted && s.flags.clue && s.flags.radio && s.flags.pump && s.flags.spent)
  assert(s.driving && s.car.fuel === 100)
  assert.equal(s.queue.length, 0)
  act(s, 'ride')
  act(s, 'loot')
  go(s, 4)
  assert.equal(s.bag.filter((item) => item === '扳手').length, 1)
  assert(!cards(s).some((c) => c.id === 'loot'))
})
test('手动移动打断排队和读条，车辆离开后不能再次登车', () => {
  const s = arrive()
  act(s, 'pump')
  go(s, 1.6)
  assert.equal(s.local.job, 'pump')
  go(s, 0.2, { x: -1 })
  assert(!s.queue.length && !s.local.work && !s.flags.pump)
  s.car.gone = true
  act(s, 'ride')
  assert(!s.driving)
})
test('擦过油泵圆角后仍能自动寻路进入维修间', () => {
  const s = arrive()
  Object.assign(s.hero, { x: 7.14, y: 87.99 })
  act(s, 'move', garage)
  go(s, 6)
  assert(sheltered(s) && !s.queue.length)
})
test('战术暂停可以编排连射，逐发校验射线和射速', () => {
  const s = arrive()
  Object.assign(s.hero, { x: 1, y: 90 })
  Object.assign(s.foe, { x: 1, y: 100 })
  s.paused = true
  for (let i = 0; i < 4; i++) act(s, 'fire')
  s.paused = false
  go(s, 0.2)
  assert.equal(s.queue.length, 3)
  go(s, 1.5)
  assert(!s.paused && !s.queue.length && s.foe.hp === 0)
})
test('风暴会致命。维修间、风障可避难，风停继续留在现场，其他章节无沙暴', () => {
  const idleRun = freshRoad()
  go(idleRun, 122)
  assert(idleRun.dead && !idleRun.cleared)
  const s = arrive()
  act(s, 'move', garage)
  go(s, 6)
  assert(sheltered(s))
  go(s, 106)
  assert(!s.dead && s.cleared && s.time > 121 && !s.driving)
  assert(s.flags.radio && s.flags.signalHeard) // companion made progress without commands
  const t = arrive()
  act(t, 'loot')
  go(t, 4)
  act(t, 'tent')
  assert(sheltered(t) && !t.bag.includes('滤芯'))
  go(t, 110)
  assert(!t.dead && t.cleared)
  for (let site = 1; site <= 4; site++) {
    const r = freshRoad(site)
    go(r, 121)
    assert(!r.cleared && !r.storm && !r.dead)
  }
})
test('加速中的可见威胁暂停，普通时间不会因视野外的敌人自动暂停', () => {
  const s = freshRoad()
  s.speed = 4
  go(s, 25)
  assert(s.paused && s.speed === 1 && visible(s, s.foe))
  const t = arrive()
  Object.assign(t.hero, garage)
  Object.assign(t.foe, { x: 16, y: 105 })
  assert(!visible(t, t.foe))
  assert(cards(t).find((c) => c.id === 'fire')?.disabled)
  go(t, 1)
  assert(!t.paused)
})
test('常速近身伏击在击中前允许玩家安排闪避，同一威胁只暂停一次', () => {
  const s = arrive()
  Object.assign(s.hero, { x: 1, y: 90 })
  Object.assign(s.foe, { x: 1, y: 94 })
  go(s, 3)
  assert(s.paused && s.flags.inSights && s.hero.hp === 100)
  act(s, 'dodge', { x: 3, y: 90 })
  s.paused = false
  go(s, 0.5)
  assert(!s.paused && s.hero.hp === 100 && s.cooldowns.enemy > 0)
})
test('同伴穿过射线或目标失去视野，暂停后续动作且不消耗技能', () => {
  for (const crossing of [true, false]) {
    const s = arrive()
    Object.assign(s.hero, { x: 1, y: 90 })
    Object.assign(s.foe, { x: 1, y: 100 })
    s.paused = true
    act(s, 'fire')
    act(s, 'skill')
    if (crossing) Object.assign(s.ally, { x: 1, y: 95 })
    else Object.assign(s.foe, { x: 21, y: 102 })
    s.paused = false
    go(s, 0.1)
    assert(s.paused && s.foe.hp === 100 && s.spirit === 100 && !s.shots.length)
    assert.equal(s.queue[0].id, 'skill')
  }
})
test('同伴可接受或拒绝支援，手动辅助瞄准与闪避生效', () => {
  const s = arrive()
  act(s, 'help')
  assert(s.flags.help && s.local.escort > 0)
  act(s, 'dodge', { x: 1, y: 84 })
  assert.equal(s.spirit, 88)
  go(s, 0.4)
  assert(s.hero.x < 6)
  go(s, 12, { fire: true })
  assert.equal(s.foe.hp, 0)
  const t = arrive()
  t.ally.hp = 12
  act(t, 'help')
  assert(!t.flags.help && !t.local.escort)
})
test('22 条途径均可用，普通冷却、超限与失控上限', () => {
  assert.equal(paths.length, 22)
  for (let i = 0; i < paths.length; i++) {
    const s = freshRoad(0, '游侠', i)
    assert.equal(cards(s).find((c) => c.id === 'skill').label, paths[i][11])
    act(s, 'skill')
    assert(s.flags.skill && s.cooldowns.skill > 0)
    const spent = clone(s)
    act(s, 'skill')
    assert.deepEqual(s, spent)
    act(s, 'burst')
    assert.equal(s.strain, 1)
    s.strain = 5
    delete s.cooldowns.burst
    act(s, 'burst')
    assert(!s.cooldowns.burst)
  }
})
test('五条重点途径进阶效果对应实际场景和状态，断电时机械无法双供电', () => {
  const machine = arrive(0, 8)
  act(machine, 'skill')
  assert(machine.flags.radio && machine.flags.pump)
  const broken = arrive(0, 8)
  broken.flags.power = false
  act(broken, 'skill')
  assert(!broken.flags.radio)
  const wild = arrive(1, 8)
  act(wild, 'skill')
  assert(wild.local.haste && sheltered(wild))
  const fate = arrive(2, 8)
  act(fate, 'skill')
  assert(fate.local.fate && fate.log.at(-1).includes('露天'))
  for (const [path, p] of [
    [6, radio],
    [8, supplies],
  ]) {
    const s = arrive(path, 8)
    Object.assign(s.hero, p)
    act(s, 'skill')
    assert(s.flags.clue && s.log.at(-1).includes('71.5'))
  }
})
