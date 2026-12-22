import { terrain } from './terrain.ts'
import { realms } from '../catalog.ts'
import {
  actor,
  note,
  radio,
  pump,
  generator,
  supplies,
  type Input,
  type Action,
  type Card,
  type Road,
  type Point,
} from './types.ts'
import { dist, bearing, limit } from './simGeometry.ts'
import { copy, drive, stepUnit, walk, line, n, visible, findCover, switchRide } from './simMotion.ts'
import { fire, requestAid, think, weather } from './simEncounter.ts'
import {
  nextSkill,
  castSkill,
  addItem,
  spendItem,
  conscious,
  threatened,
  barrier,
  skillName,
  skillDescription,
} from './simSkills.ts'
export { visible, sheltered } from './simMotion.ts'

export function freshRoad(site = 0, name = '远行者', path = 0, rank = 9): Road {
  const unit = (x: number, y: number, angle = 0) => ({ x, y, angle, hp: 100, moving: false })
  return {
    site,
    time: 0,
    stormStart: 90,
    stormEnd: 120,
    storm: 0,
    speed: 1,
    paused: false,
    slow: 0,
    cleared: false,
    dead: false,
    car: { x: 0, y: 0, angle: 0, velocity: 0, fuel: 76, health: 100, cruise: true, gone: false },
    driving: true,
    hero: unit(0, 0),
    ally: { ...unit(8, 92, Math.PI), name: realms[0].people[site * 2]?.[0] ?? '旅人' },
    foe: unit(-4, 107, Math.PI),
    name,
    path,
    rank,
    spirit: 100,
    strain: 0,
    bag: ['绷带', '修理包', '饮用水'],
    flags: { power: site === 0 },
    cooldowns: {},
    queue: [],
    shots: [],
    local: { owner: name, encounter: 0 },
    log: [site === 0 ? '向北巡航。90 秒后沙暴抵达，维修间与北侧高地可避难。' : '沿公路向北行进。'],
  }
}
export function location(s: Road, id: string) {
  if(id.startsWith('found')) return terrain(s).stops.find(p=>p.id===id)
  switch (id) {
    case 'breaker':
      return generator
    case 'pump':
    case 'refuel':
      return pump
    case 'radio':
      return radio
    case 'loot':
    case 'scan':
      return supplies
    case 'talk':
      return conscious(s) ? s.ally : undefined
    case 'ride':
    case 'tires':
    case 'armor':
    case 'service':
      return !s.driving && !s.car.gone ? s.car : undefined
  }
}
function canRefuel(s: Road) {
  return s.car.gone || dist(s.car, pump) > 10
    ? '把车停在油泵 10 米内'
    : !s.flags.pump
      ? '先检修油泵'
      : s.flags.spent
        ? '油罐已空'
        : s.car.fuel >= 100
          ? '油箱已满'
          : ''
}
export function cards(s: Road): Card[] {
  const menu: Card[] = []
  const add = (id: string, label: string, hint: string, disabled = '', risky = false) => {
    const cooldown = s.cooldowns[id] || 0
    menu.push({
      id,
      label,
      hint,
      disabled: disabled || (cooldown ? '冷却 ' + cooldown.toFixed(1) + ' 秒' : undefined),
      cooldown,
      risky,
    })
  }
  const has = (item: string) => s.bag.includes(item)
  const car = location(s, 'ride')
  const hint = skillDescription(s)
  if (s.driving) {
    add('ride', '停车下车', '立即停车，从车门离开')
    add(
      'cruise',
      s.car.cruise ? '手动接管' : '自动巡航',
      s.flags.parked ? '沿国道驶向北侧高地' : '绕过路障，靠站停车',
      !s.car.fuel || !s.car.health ? '车辆无法行驶' : '',
    )
  } else if (car && dist(car, s.hero) < 17) add('ride', '返回房车', '靠近并上车')
  add('skill', skillName(s), hint + ' · 精神 −22', nextSkill(s, false))
  if (!s.driving) {
    for (const stop of terrain(s).stops) {
      if(!s.flags[stop.id] && dist(s.hero, stop)<=15)
        add(stop.id, '搜寻'+stop.name, '靠近据点，搜索留下的物资和线索')
    }
    if(car && dist(car,s.hero)<12) {
      if(has('防滑链') && !s.car.tires) add('tires','安装防滑链','消耗一副防滑链，改善冰面与砂石路的抓地力')
      if(has('护板') && !s.car.armor) add('armor','加装护板','消耗一块护板，减轻车身碰撞损伤')
    }
    const near = (p: Point) => dist(s.hero, p) <= 18
    if (s.site === 0 && s.flags.power && dist(s.hero, generator) <= 21)
      add(
        'breaker',
        s.flags.cut ? '合上电闸' : '拉下电闸',
        s.flags.cut ? '恢复原先接通的设备' : '关闭油泵和短波台，停止对外发信',
        '',
        true,
      )
    if (near(supplies) && !s.flags.looted)
      add('loot', '拾取扳手', '搜索补给箱，带走扳手、滤芯、绷带和便携电瓶')
    if (near(pump)) {
      if (!s.flags.pump) add('pump', s.site === 3 ? '启动热井' : '检修油泵', '前往油泵，使用扳手可迅速修复')
      else if (!s.flags.spent) add('refuel', '抽油补给', '把余油注入房车，最多 35 份', canRefuel(s))
      add('lure', '敲击油管', '让附近的袭击者追随回声离开')
    }
    if (near(radio) && !s.flags.radio) add('radio', '修复电台', '到维修间重接电台，收听短波')
    if (near(supplies) && !s.flags.clue) add('scan', '调查旧照片', '前往补给箱查看照片上的刻度')
    if (conscious(s)) {
      add('talk', '交谈 · ' + s.ally.name, '走到对方身边，听一听回应')
      add('help', '请求掩护', '由对方决定是否提供支援')
    }
    if (has('滤芯') && !s.flags.shelter) add('tent', '搭建风障', '消耗滤芯，在脚下搭起半径 3.2 米的避难处')
    if (car && dist(car, s.hero) < 12 && s.car.health < 100)
      add('service', '修理房车', '消耗修理包，恢复 38 车况', has('修理包') ? '' : '需要修理包')
    add(
      'fire',
      '射击',
      '辅助瞄准看得见的敌人',
      !threatened(s) ? '视野内没有目标' : dist(s.hero, s.foe) > 21 ? '目标在 21 米射程外' : '',
    )
    add('dodge', '闪避', '向移动方向冲刺 · 精神 −12', s.spirit < 12 ? '精神不足' : '')
    add('cover', '寻找掩体', '移到附近可阻挡射线的掩体后面')
  }
  if (!s.car.gone && dist(s.car, actor(s)) < 15) add('horn', '鸣笛', '用声响引开袭击者')
  if (has('饮用水')) add('drink', '饮水', '精神 +38，消耗饮用水', s.spirit >= 100 ? '精神已满' : '')
  if (has('绷带')) add('bandage', '包扎伤口', '健康 +35，消耗绷带', s.hero.hp >= 100 ? '没有受伤' : '')
  add('burst', '超限 · ' + skillName(s), '跳过常规冷却，强效施展，失控 +1', nextSkill(s, true), true)
  return menu
}
export function jobSeconds(s:Road,id:string) {
  return id.startsWith('found')?1.2:s.bag.includes('扳手') || n(s, 'quick') ? 1.1 : 3
}
function interact(s: Road, a: Action) {
  const { id } = a,
    l = s.local,
    f = s.flags
  const ready = (seconds: number) => {
    s.cooldowns[id] = seconds
  }
  if(id.startsWith('found')){
    const stop = terrain(s).stops.find(d=>d.id===id)
    if (!stop || f[id] || s.driving || dist(stop,s.hero)>1.66) return '此处没有可以取走的物资。'
    f[id]=true
    addItem(s,...stop.goods)
    if (l.pin===stop.id) delete l.pin
    note(s,stop.clue+'  获得 '+stop.goods.join('、')+'。')
    return ''
  }
  switch (id) {
    case 'tires':
    case 'armor': {
      const tire=id==='tires'
      if(s.driving || s.car.gone || s.car[id] || dist(s.hero,s.car)>3.31 || !spendItem(s, tire?'防滑链':'护板'))
        return '检查改装材料，并靠近房车。'
      s.car[id]=true
      note(s,tire?'防滑链已安装。冰面和砂石路抓地更稳。':'车身护板已装好。碰撞伤害降低。')
      break
    }
    case 'breaker':
      if (s.site !== 0 || !f.power) return '发电机不在，线路已断开。'
      if (f.cut) {
        f.pump = f.pump || f.wasPump
        f.radio = f.radio || f.wasRadio
        f.cut = false
        note(s, '闸刀合上了，恢复原来的供电。')
      } else {
        f.wasRadio = !!f.radio
        f.wasPump = !!f.pump
        f.radio = false
        f.pump = false
        f.cut = true
        note(s, '闸刀落下，油泵、电台和站灯断电。')
      }
      break
    case 'cruise':
      if (!s.driving || !s.car.health || !s.car.fuel) return '车辆无法巡航。'
      s.car.cruise = !s.car.cruise
      note(s, s.car.cruise ? '自动巡航已开启。' : '手动驾驶。')
      break
    case 'ride':
      return switchRide(s)
    case 'skill':
    case 'burst':
      return castSkill(s, id === 'burst')
    case 'help':
      return requestAid(s)
    case 'fire':
      return fire(s, a.point)
    case 'dodge':
      if (s.driving || s.spirit < 12) return '闪避失败，检查精神或驾驶状态。'
      l.evade = 0.33
      l.rollAngle = a.point ? bearing(s.hero, a.point) : n(s, 'moving') ? n(s, 'axis') : s.hero.angle
      s.spirit -= 12
      ready(1.3)
      break
    case 'bandage':
      if (s.hero.hp >= 100 || !spendItem(s, '绷带')) return '当前无法包扎。'
      s.hero.hp = Math.min(100, s.hero.hp + 35)
      note(s, '已包扎伤口。')
      ready(4)
      break
    case 'drink':
      if (s.spirit >= 100 || !spendItem(s, '饮用水')) return '当前无法饮水。'
      s.spirit = Math.min(100, s.spirit + 38)
      note(s, '补充水分，精神恢复。')
      break
    case 'tent':
      if (s.driving || f.shelter || !spendItem(s, '滤芯')) return '当前无法搭建避难处。'
      barrier(s)
      note(s, '风障已立起。请留在周围 3.2 米内。')
      break
    case 'horn':
    case 'lure':
      if (id === 'horn' && (s.car.gone || dist(s.car, actor(s)) >= 15)) return '需要在房车附近。'
      if (id === 'lure' && (s.driving || dist(s.hero, pump) > 18)) return '需要靠近油泵。'
      l.lure = 7
      ready(20)
      note(s, id === 'horn' ? '汽笛声在路边废车间回荡。' : '油管发出沉闷的回响。')
      break
    case 'service':
      if (s.car.gone || s.car.health >= 100 || !spendItem(s, '修理包')) return '需要损坏的房车和修理包。'
      s.car.health = Math.min(100, s.car.health + 38)
      note(s, '临时维修完成。')
      break
    case 'loot':
      if (f.looted) return '空箱子里只有沙子。'
      addItem(s, '扳手', '滤芯', '便携电瓶', '绷带')
      f.looted = true
      note(s, '在旧箱中找到扳手、滤芯、便携电瓶和绷带。')
      break
    case 'pump':
      if (f.pump) return '设备已在工作。'
      f.pump = true
      note(
        s,
        s.site === 3
          ? '热井开始供热。'
          : f.power
            ? '油泵恢复运转，可以给房车抽油。'
            : '摇动手柄，油管里传来液体流动的声音。',
      )
      break
    case 'refuel': {
      const fail = canRefuel(s)
      if (fail) return fail
      s.car.fuel = Math.min(100, s.car.fuel + 35)
      f.spent = true
      note(s, '加油完成，地下油罐已空。')
      break
    }
    case 'radio':
      if (f.radio) return '电台已接通。'
      f.radio = true
      if (s.site === 0 && !f.pump && f.power) note(s, '电台响了。发电机只能维持一条稳定线路，油泵需手摇。')
      else note(s, '收音机里传来断断续续的呼号。')
      break
    case 'scan':
      if (f.clue) return '你已经核对过这条线索。'
      f.clue = true
      note(s, s.site === 0 ? '照片背面的铅笔字写着「北岸，71.5」。' : '照片背面留有一段频率标记。')
      break
    case 'talk':
      if (!conscious(s)) return '听不到对方的回应。'
      if (a.speech) note(s, s.ally.name + ' · 「' + a.speech + '」')
      else
        note(
          s,
          s.ally.name +
            ' · ' +
            (s.site > 0
              ? realms[0].people[s.site * 2]?.[4] + '，我得把这事办完。'
              : f.radio && f.clue
                ? '「71.5……是我爸用的频率。你看，灯还在闪。」'
                : f.talked
                  ? '「西侧门没锁。风大就往里面跑。」'
                  : '「找一找工具箱，里面有张照片。你也听见电台里有人喊我了吗？」'),
        )
      f.talked = true
      ready(2)
      break
    default:
      return '当前动作不可用。'
  }
  return ''
}

const fixed = 1 / 60
const effects = [
  'shield',
  'allyShield',
  'reinforced',
  'evade',
  'windbreak',
  'hidden',
  'revealed',
  'impact',
  'hit',
  'quick',
  'fate',
  'stun',
  'timeWarp',
  'escort',
  'lure',
  'haste',
  'pursuit',
]
function timers(s: Road) {
  s.time += fixed
  s.slow = Math.max(0, s.slow - fixed)
  s.spirit = Math.min(100, s.spirit + fixed * 2.6)
  for (const key in s.cooldowns) {
    const next = s.cooldowns[key] - fixed
    if (next > 1e-7) s.cooldowns[key] = next
    else delete s.cooldowns[key]
  }
  if (s.strain > 0 && !s.cooldowns.strain) {
    s.strain--
    s.cooldowns.strain = 36
  }
  for (const key of effects) if (n(s, key) > 0) s.local[key] = Math.max(0, n(s, key) - fixed)
  for (let i = s.shots.length - 1; i >= 0; i--) if ((s.shots[i].life -= fixed) <= 0) s.shots.splice(i, 1)
  if (s.path === 6 && s.time - n(s, 'lastTrace') >= 2) {
    const l = s.local
    l.traceX = n(s, 'pastX')
    l.traceY = n(s, 'pastY')
    l.traceHP = n(s, 'pastHP')
    l.traceT = n(s, 'lastTrace')
    l.traceDriving = !!l.pastDriving
    l.pastX = actor(s).x
    l.pastY = actor(s).y
    l.pastHP = s.hero.hp
    l.lastTrace = s.time
    l.pastDriving = s.driving
  }
}
function resetWork(s: Road) {
  delete s.local.job
  delete s.local.work
}
function fail(s: Road, msg: string) {
  resetWork(s)
  s.queue.shift()
  if (s.queue.length) {
    s.paused = true
    note(s, msg + ' 后续动作已暂停。')
  } else note(s, msg)
}
function runQueue(s: Road, speed: number) {
  const a = s.queue[0]
  if (!a || a.id.startsWith('world:')) return
  const id = a.id
  if (s.cooldowns[id] > 0) {
    // A short sequence of shots/rolls waits for recovery. Long skill cooldowns need a new decision.
    if (id === 'fire' || id === 'dodge') return
    fail(s, '行动尚未冷却。')
    return
  }
  if (id === 'move' || id === 'cover') {
    if (s.driving) {
      fail(s, '请先下车。')
      return
    }
    if (id === 'cover' && !a.point) a.point = findCover(s)
    if (!a.point) {
      fail(s, '请选择地面位置。')
      return
    }
    const result = walk(s, s.hero, a.point, speed * fixed)
    if (result === 'done') s.queue.shift()
    else if (result === 'blocked') fail(s, '道路受阻，请换个落脚点。')
    return
  }
  const to = location(s, id)
  if (
    (id.startsWith('found') || ['tires','armor','talk', 'loot', 'radio', 'scan', 'service', 'refuel', 'pump', 'breaker'].includes(id)) &&
    (!to || s.driving)
  ) {
    fail(s, '请先下车并确认目标。')
    return
  }
  if (to) {
    const d = dist(s.hero, to)
    const range = ['ride','service','tires','armor'].includes(id) ? 3.3 : 1.65
    if (d > (id === 'breaker' ? 21 : 19)) {
      fail(s, '距离太远，先靠近目标。')
      return
    }
    if (d > range || !line(s, s.hero, to)) {
      const progress = walk(s, s.hero, to, speed * fixed, range)
      if (progress === 'blocked') fail(s, '前路受阻，无法靠近。')
      return
    }
    s.hero.angle = bearing(s.hero, to)
    if (id.startsWith('found') || ['tires','armor','radio', 'pump', 'refuel', 'service'].includes(id)) {
      if (s.local.job !== id) {
        s.local.job = id
        s.local.work = 0
        note(s, '正在' + (a.label && a.label !== id ? a.label : '操作') + '，移动可取消。')
      }
      s.local.work = n(s, 'work') + fixed
      if (n(s, 'work') < jobSeconds(s,id)) return
    }
  }
  const reason = interact(s, a)
  if (reason) fail(s, reason)
  else {
    s.queue.shift()
    resetWork(s)
  }
}
/** Orders are intent only. Revalidate range, resources and line of sight on execution. */
export function order(s: Road, a: Action) {
  if (s.dead || s.hero.hp <= 0) return
  if (a.point && (!Number.isFinite(a.point.x) || !Number.isFinite(a.point.y))) return
  if (s.queue.length >= 24) {
    note(s, '队列已满，请先移除几项。')
    return
  }
  if (!s.paused && (a.id === 'move' || a.id === 'ride' || a.id === 'cruise')) {
    resetWork(s)
    s.queue = []
  }
  const next: Action = { id: a.id, label: a.label ?? cards(s).find((c) => c.id === a.id)?.label ?? a.id }
  if (a.id === 'talk' && a.speech) next.speech = a.speech.slice(0, 110)
  if (a.point) next.point = copy(a.point)
  if (s.paused && a.id === 'fire' && !next.point && threatened(s)) next.point = copy(s.foe)
  if (
    !s.paused &&
    [
      'dodge',
      'fire',
      'skill',
      'burst',
      'cruise',
      'ride',
      'bandage',
      'drink',
      'tent',
      'horn',
      'help',
    ].includes(a.id) &&
    (!location(s, a.id) || a.id !== 'ride' || dist(s.hero, s.car) < 3.6)
  ) {
    if (s.cooldowns[a.id] > 0) return
    const reason = interact(s, next)
    if (reason) note(s, reason)
  } else s.queue.push(next)
}
function frame(s: Road, input: Input) {
  const { hero: h } = s
  h.moving = s.ally.moving = s.foe.moving = false
  if (s.local.owner !== s.name) {
    for (const key of [...effects, 'lastTrace', 'traceT', 'job', 'work']) delete s.local[key]
    s.local.owner = s.name
  }
  if (s.local.job && s.local.job !== s.queue[0]?.id) resetWork(s)
  timers(s)
  const length = Math.hypot(input.x, input.y)
  const manual = length > 0.06 || input.brake || input.fire
  if (manual && s.queue.length) {
    s.queue = []
    resetWork(s)
    note(s, '已接管行动。')
  }
  const speed = n(s, 'haste') > 0 ? 7.2 : 4.65
  if (s.car.gone) s.driving = false
  if (n(s, 'evade') > 0 && !s.driving) stepUnit(s, h, n(s, 'rollAngle'), fixed * 10)
  else if (!manual) runQueue(s, speed)
  if (s.driving) drive(s, input, fixed)
  else {
    if (length > 0.06 && n(s, 'evade') <= 0) {
      s.local.axis = Math.atan2(input.x, input.y)
      stepUnit(s, h, n(s, 'axis'), speed * fixed * limit(length, 0, 1))
    }
    s.local.moving = length > 0.06
    if (input.aim) h.angle = bearing(h, input.aim)
    if (input.fire) fire(s, input.aim ?? undefined, true)
  }
  for (const stop of terrain(s).stops) {
    const flag = 'seen'+stop.id
    if (!s.flags[flag] && dist(actor(s),stop)<18 && visible(s,stop)) {
      s.flags[flag]=true
      if(!s.flags[stop.id]) note(s, '发现'+stop.name+' · '+ (s.driving?'下车探索周围':'靠近后按 C 搜寻'))
    }
  }
  think(s, fixed)
  weather(s, fixed)
  if (s.hero.hp <= 0) {
    s.dead = true
    s.queue = []
    resetWork(s)
    note(s, '意识消散，正在返回中枢。')
  }
}
/** Caller supplies simulated seconds after pause and speed controls. */
export function step(s: Road, input: Input, dt: number) {
  if (s.paused || s.dead || !Number.isFinite(dt) || dt <= 0) return
  let remaining = n(s, 'partial') + dt
  while (remaining + 1e-10 >= fixed) {
    remaining -= fixed
    frame(s, input)
    if (s.paused || s.dead) {
      remaining = 0
      break
    }
  }
  s.local.partial = Math.max(0, remaining)
}
