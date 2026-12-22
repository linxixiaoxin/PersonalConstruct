import { deed, fresh, options, trial, type Game } from '../engine.ts'
import { realms, paths } from '../catalog.ts'
import { freshRoad } from './sim.ts'
import { inside, line, stepUnit, switchRide, visible } from './simMotion.ts'
import { actor, dist, generator, note, pump, radio, type Point, type Road } from './types.ts'
import { terrain } from './terrain.ts'
import { Chronicle, uid, type Slot } from './worldSave.ts'

const episodes = realms[0].episodes
const daySeconds = 180
const wreck = { x: -8, y: 95 }
const crossing = { x: 3, y: 117 }
const start = { x: 4, y: 80 }
const nameOf = (i: number) => episodes[i][0]
const emptyProgress = () => ({
  acts: 0,
  quests: 0,
  proof: false,
  visited: [] as number[],
})
const traveler = (name: string, path: number, rank = 9) => ({
  id: uid(),
  name: name.trim().slice(0, 18) || '远行者',
  path,
  rank,
  coins: 6,
  ...emptyProgress(),
  history: [] as string[],
  place: nameOf(0),
  site: 0,
  realm: 0,
  seat: null as Pick<Road, 'hero' | 'spirit' | 'strain' | 'bag' | 'log' | 'cooldowns'> | null,
  help: 0,
  deaths: 0,
  met: [] as string[],
  lastDay: 0,
  lossesKnown: [] as number[],
  relations: {} as Record<
    string,
    {
      help: boolean
      spoken: boolean
      clue: boolean
      skill: boolean
      dispatch: boolean
      trade: boolean
      relay: boolean
    }
  >,
})
export type Traveler = ReturnType<typeof traveler>
type Drop = Point & { gear: string[]; site: number }
type Timeline = {
  id: string
  parent?: string
  title: string
  sites: (Road | null)[]
  active: number
  roster: Traveler[]
  focus: number
  hub: boolean
  calendar: Game
  seconds: number
  seed: number
  results: string[]
  fallen: boolean[]
  ruins: boolean[]
  losses: Drop[]
  carSite: number
  cargo: boolean
  cold: number
  supply: number
  agreement: number
  lastYield: number
}
export type WorldAction = {
  id: string
  label: string
  hint: string
  blocked: string
  group: 'field' | 'hub'
}
type Command = WorldAction & { apply: () => void }

function member(s: Timeline) {
  return s.roster[s.active]
}
function site(s: Timeline, i: number) {
  if (!s.sites[i]) {
    const h = member(s)
    const r = freshRoad(i, h.name, h.path, h.rank)
    r.car.gone = i !== s.carSite
    r.driving = !r.car.gone
    r.flags.power = i === 0
    r.local.encounter = Math.floor(random(s) * 3)
    if (s.fallen[0] || !s.calendar.worlds[0].people[i * 2].alive) {
      r.ally.hp = 0
      r.flags.memorial = true
    }
    s.sites[i] = r
  }
  return s.sites[i]!
}
function random(t: Timeline) {
  t.seed = (Math.imul(t.seed, 1664525) + 1013904223) >>> 0
  return t.seed / 4294967296
}
function record(h: Traveler, text: string) {
  h.history.unshift(text)
  h.history.length = Math.min(h.history.length, 24)
}
function gain(h: Traveler, i: number, reward: number, ability = false) {
  h.coins += reward
  h.quests++
  if (!h.visited.includes(i)) h.visited.push(i)
  if (ability) {
    h.acts++
    h.proof = true
  }
}
function freshTimeline(name: string, path: number, rank: number, title: string, old?: Game) {
  const h = traveler(name, path, rank)
  const t: Timeline = {
    id: uid(),
    title,
    sites: Array(5).fill(null),
    active: 0,
    roster: [h],
    focus: 0,
    hub: false,
    calendar: old ?? fresh(),
    seconds: 0,
    seed: Math.floor(Math.random() * 4294967296),
    results: Array(5).fill(''),
    fallen: [false, false, false],
    ruins: [false, false, false],
    losses: [],
    carSite: 0,
    cargo: false,
    cold: 78,
    supply: 0,
    agreement: 0,
    lastYield: 0,
  }
  if (old) {
    const w = old.worlds[0]
    h.history = old.log.slice(0, 24)
    for (const key of ['coins', 'acts', 'quests'] as const) h[key] = old[key]
    h.visited = [...old.visited]
    h.proof = old.proof
    h.met = old.worlds.flatMap((realm) => realm.people.filter((p) => p.met).map((p) => p.name))
    t.focus = t.carSite = h.site = Math.max(0, Math.min(4, w.chapter - 1))
    h.place = nameOf(h.site)
    for (let i = 0; i < Math.min(5, w.chapter); i++) {
      const r = site(t, i)
      r.cleared = true
      r.storm = 0
      r.time = r.stormEnd + 1
      t.results[i] = episodes[i][w.flags[i] ? 5 : 6]
      if (i === 0) {
        r.flags.power = !!w.flags[0]
        r.flags.decided = true
      }
      if (w.flags[i]) t.agreement++
    }
    const r = site(t, t.focus)
    r.strain = old.strain
    r.hero.hp = Math.max(1, (old.hp / 6) * 100)
    r.car.fuel = Math.min(100, w.stock * 10)
    r.car.health = Math.min(100, (w.condition * 100) / (6 + 2 * w.upgrade))
    if (w.chapter) {
      Object.assign(r.car, { x: 2, y: 83, velocity: 0, cruise: false })
      note(r, '旧档已接续 · ' + t.results[t.focus])
    }
    if (old.run) {
      t.hub = true
      r.paused = true
      h.realm = old.run.id
      h.place = realms[h.realm].name
    }
  }
  site(t, t.focus)
  return t
}

export class Journey {
  private book: Chronicle<Timeline>
  private t: Timeline
  private fail = ''
  private prior?: Game
  private auto = 0
  constructor(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
    this.book = new Chronicle(storage)
    try {
      const g: Game = JSON.parse(this.book.storage?.getItem('gates.v1') || 'null')
      if (
        g &&
        paths[g.path] &&
        Number.isInteger(g.rank) &&
        g.rank >= 0 &&
        g.rank <= 9 &&
        g.worlds.length === 3 &&
        g.worlds.every((w, i) => w.people.length >= realms[i].people.length) &&
        Array.isArray(g.log)
      ) {
        options(g, 0)
        this.prior = g
      }
    } catch {}
    const current = this.book.index.current
    this.t =
      (current && this.restore(this.lines.find((l) => l.id === current))) ||
      freshTimeline('远行者', 0, 9, '北岸公路')
    if (!this.lines.some((l) => l.id === this.lineId) && this.save())
      this.checkpoint('启程 · 最后一箱油', true)
  }
  private restore(meta?: Slot) {
    const e = [...this.book.index.lines, ...this.book.index.nodes].find((e) => e.id === meta?.id)
    const t = this.book.read(e)
    if (
      t?.roster?.[t.active] &&
      paths[t.roster[t.active].path] &&
      t.sites?.[t.focus]?.car &&
      t.calendar?.worlds?.length === 3 &&
      t.results?.length === 5
    )
      return t
    this.fail = '该节点不完整，原记录仍保留。'
    return undefined
  }
  get legacyAvailable() {
    return !!this.prior
  }
  get road() {
    return this.t.sites[this.t.focus]!
  }
  get hero() {
    return member(this.t)
  }
  get heroes() {
    return this.t.roster
  }
  get lineId() {
    return this.t.id
  }
  get inHub() {
    return this.t.hub
  }
  get lines(): Slot[] {
    return this.book.index.lines
  }
  get nodes(): Slot[] {
    return this.book.index.nodes.filter(
      (n) =>
        n.line === this.lineId && (n.witness === undefined || this.hero.lossesKnown?.includes(n.witness)),
    )
  }
  get neighbors() {
    const current = this.road
    if (this.inHub) return []
    return this.heroes.flatMap((other) => {
      const p = other.seat?.hero
      return other !== this.hero &&
        other.realm === 0 &&
        other.site === current.site &&
        p &&
        p.hp > 0 &&
        visible(current, p)
        ? [{ id: other.id, name: other.name, x: p.x, y: p.y, angle: p.angle }]
        : []
    })
  }
  get error() {
    return this.book.error || this.fail
  }
  get days() {
    return this.t.calendar.worlds.map((w) => w.day)
  }
  get sites() {
    const t = this.t
    return episodes.map(([name], i) => ({
      name,
      unlocked: i === 0 || !!t.results[i - 1] || !!t.results[i] || t.fallen[0],
      cleared: !!t.results[i],
      hint: t.ruins[0]
        ? '遗址 · 搜寻旧物与重建'
        : t.results[i] || ['活过沙暴', '抢救冷柜药品', '调查冰面呼号', '分配热井能源', '重开南北商路'][i],
    }))
  }
  private refuse(message: string) {
    this.fail = message
    return false
  }
  save() {
    this.auto = 0
    return this.book.write(
      {
        id: this.lineId,
        label: this.t.title + ' · ' + this.hero.name,
        line: this.lineId,
        date: Date.now(),
        parent: this.t.parent,
      },
      this.t,
    )
  }
  checkpoint(label = '手动存档', auto = false, witness?: number) {
    this.fail = ''
    return this.book.write(
      {
        id: uid(),
        label: label + ' · ' + this.hero.name + ' · 第 ' + this.days[0] + ' 日',
        line: this.lineId,
        date: Date.now(),
        auto,
        witness,
      },
      this.t,
      true,
    )
  }
  private change(t: Timeline, newLine: boolean) {
    if (!this.save()) return false
    const old = this.t
    this.t = t
    if (!this.save()) {
      this.t = old
      return false
    }
    this.fail = ''
    if (newLine) this.checkpoint('世界线起点', true)
    return true
  }
  fork(id: string) {
    const node = this.nodes.find((n) => n.id === id)
    if (!node) return this.refuse('请先选择当前线的历史节点。')
    const state = this.restore(node)
    if (!state) return false
    state.id = uid()
    state.parent = id
    state.title = '平行线 ' + (this.lines.length + 1)
    return this.change(state, true)
  }
  switchLine(id: string) {
    if (id === this.lineId) return true
    const state = this.restore(this.lines.find((l) => l.id === id))
    return !!state && this.change(state, false)
  }
  create(name: string, path: number, mode: 'shared' | 'new' | 'inherit' | 'legacy') {
    if (mode === 'legacy') {
      const g = this.prior
      if (!g) return this.refuse('未发现可用的旧档。')
      try {
        return this.change(freshTimeline(g.name, g.path, g.rank, '旧世界接续', structuredClone(g)), true)
      } catch {
        return this.refuse('旧档数据不完整，已保留原件。')
      }
    }
    if (mode === 'inherit') {
      const h = this.prior ?? this.hero
      return this.change(freshTimeline(h.name, h.path, h.rank, '再次启程 ' + (this.lines.length + 1)), true)
    }
    if (!Number.isInteger(path) || !paths[path]) return this.refuse('请选择有效途径。')
    if (mode === 'new')
      return this.change(freshTimeline(name, path, 9, '独立线 ' + (this.lines.length + 1)), true)
    if (this.t.calendar.run) return this.refuse('请先结束当前委托或撤回。')
    const h = traveler(name, path)
    if (this.heroes.some((x) => x.name === h.name)) return this.refuse('同一世界线已有这位穿行者。')
    h.site = this.road.site
    h.place = nameOf(h.site)
    this.checkpoint('新人抵达前', true)
    this.heroes.push(h)
    return this.switchHero(h.id, false)
  }
  private disembark() {
    const r = this.road
    if (r.driving && !r.car.gone && switchRide(r)) Object.assign(r.hero, start)
    r.driving = false
    r.car.cruise = false
    r.car.velocity = 0
    r.queue = []
  }
  private leaveSeat() {
    const r = this.road
    this.disembark()
    this.hero.relations[r.site] = {
      help: !!r.flags.help,
      spoken: !!r.flags.talked,
      clue: !!r.flags.clue,
      skill: !!r.flags.skill,
      dispatch: !!r.flags.dispatch,
      trade: !!r.flags.traded,
      relay: !!r.flags.relay,
    }
    this.hero.seat = structuredClone({
      hero: r.hero,
      bag: r.bag,
      log: r.log,
      spirit: r.spirit,
      strain: r.strain,
      cooldowns: r.cooldowns,
    })
    this.hero.lastDay = this.t.calendar.day
  }
  private enterSeat(reentry = false) {
    const t = this.t,
      h = this.hero,
      r = site(t, t.focus)
    const seat = h.seat ?? freshRoad(t.focus, h.name, h.path, h.rank)
    r.hero = { ...seat.hero, ...(reentry || !h.seat ? start : {}) }
    Object.assign(r, {
      name: h.name,
      path: h.path,
      rank: h.rank,
      log: seat.log,
      bag: seat.bag,
      strain: seat.strain,
      spirit: seat.spirit,
      cooldowns: seat.cooldowns,
      queue: [],
      shots: [],
      paused: false,
      slow: 0,
      driving: false,
      dead: false,
    })
    const relation = h.relations[t.focus]
    r.flags.skill = relation?.skill ?? false
    r.flags.help = relation?.help ?? false
    r.flags.talked = relation?.spoken ?? false
    r.flags.clue = relation?.clue ?? false
    r.flags.dispatch = relation?.dispatch ?? false
    r.flags.traded = relation?.trade ?? false
    r.flags.relay = relation?.relay ?? false
    // A different character must not inherit anyone else's ability timers or traces.
    for (const key of [
      'windup','attackAt','hurtAt','dodgeAt','hitAt','warningAt','deflectAt','firedAt','foeFiredAt','allyFiredAt',
      'pin','steer','braking','slip','surface','brake',
      'job',
      'work',
      'traceT',
      'lastTrace',
      'shield',
      'evade',
      'windbreak',
      'hidden',
      'revealed',
      'quick',
      'fate',
      'timeWarp',
      'haste',
      'escort',
      'traceX',
      'traceY',
      'traceHP',
      'pastX',
      'pastY',
      'pastHP',
      'pastDriving',
      'traceDriving',
      'moving',
      'axis',
      'rollAngle',
      'reinforced',
      'allyShield',
      'impact',
      'hit',
    ])
      delete r.local[key]
    r.local.owner = h.name
    if (h.realm > 0) note(r, '从' + realms[h.realm].name + '归来 · ' + (h.history[0] ?? ''))
    h.site = t.focus
    h.realm = 0
    h.place = nameOf(h.site)
    t.hub = false
    h.seat = null
  }
  switchHero(id: string, checkpoint = true) {
    const i = this.heroes.findIndex((h) => h.id === id)
    if (i < 0) return this.refuse('角色不存在。')
    if (i === this.t.active) return true
    if (this.t.calendar.run) return this.refuse('请先完成委托或撤回。')
    if (checkpoint) this.checkpoint('切换角色前', true)
    const former = this.hero
    this.leaveSeat()
    this.t.active = i
    this.t.focus = this.hero.site
    const location = this.hero.realm
    this.enterSeat(location !== 0)
    if (!checkpoint && former.realm === 0 && former.seat && former.site === this.road.site) {
      const newcomer = this.road.hero
      const { x, y } = former.seat.hero
      Object.assign(newcomer, { x, y })
      stepUnit(this.road, newcomer, Math.PI / 2, 1.7)
      newcomer.moving = false
    }
    if (location !== 0) {
      this.t.hub = true
      this.road.paused = true
      this.hero.realm = -1
      this.hero.place = '万界中枢'
      if (location > 0 && !this.t.fallen[location] && this.road.hero.hp > 17)
        this.legacyAction('enter', location)
    }
    this.save()
    return true
  }
  goHub() {
    if (this.inHub) return true
    this.checkpoint('撤回中枢前', true)
    this.disembark()
    this.t.hub = true
    this.hero.realm = -1
    this.hero.place = '万界中枢'
    this.road.paused = true
    this.save()
    return true
  }
  travel(i: number) {
    const t = this.t,
      r = this.road
    if (t.calendar.run) return this.refuse('请先完成当前委托或撤回。')
    if (!this.sites[i]?.unlocked) return this.refuse('前方尚未通车，请先完成上一站任务。')
    if (i === r.site && !t.hub) return true
    const driving = r.driving && !r.car.gone && r.car.fuel >= 2 && r.car.health > 0
    this.checkpoint('出发前 · ' + nameOf(i), true)
    this.leaveSeat()
    const next = site(t, i)
    t.focus = i
    this.enterSeat(true)
    if (driving && r !== next) {
      const detour = i === 2 && next.flags.broken
      Object.assign(next.car, r.car, {
        x: detour ? -4 : 0,
        y: 0,
        angle: 0,
        velocity: 0,
        cruise: true,
        gone: false,
        fuel: r.car.fuel - 2,
      })
      next.flags.parked = false
      next.flags.barrier = false
      next.flags.arrived = false
      Object.assign(next.hero, { x: next.car.x, y: next.car.y })
      if (detour) note(next, '冰道已断，巡航已改走西岸支路。')
      next.driving = true
      r.car.gone = true
      t.carSite = i
    }
    if (i === 2 && t.sites[0]?.flags.radio && !next.cleared) {
      next.flags.signal = true
      note(next, '车站电台收到林父的呼号。沿公路北上，到站后搜查西侧废车。')
    }
    if (i === 4 && next.flags.toll && this.hero.coins > 0) {
      this.hero.coins--
      note(next, '路卡查验车牌，收取 1 界币通行费。')
    }
    if (next.cleared) note(next, t.results[i])
    if (i === 0 && next.flags.family && next.ally.hp > 0)
      note(next, '电台里传来林晚的报平安声。她已找到父亲，正带领北行救援队。')
    if (i === 3 && next.flags.sharedHeat && t.supply > 0) note(next, '温室又有了收成，回维修间可以取走补给。')
    if (next.car.gone) note(next, '房车留在其他路段。此处可徒步通行。')
    this.checkpoint('抵达 · ' + nameOf(i), true)
    this.save()
    return true
  }
  get goal() {
    const t = this.t,
      r = this.road,
      g = t.calendar
    if (g.run) return realms[g.run.id].name + ' · ' + g.run.request
    if (t.hub) return '万界中枢 · 可徒步重返' + nameOf(t.focus) + '，也可前往其他世界。'
    if (t.ruins[0]) return '前往维修间回收遗物，接通备用线路重建据点'
    const drop = t.losses.find((d) => d.site === r.site)
    if (drop && !r.driving)
      return (
        '遇难地点距此 ' +
        Math.round(dist(r.hero, drop)) +
        ' 米 · ' +
        (drop.y > r.hero.y ? '向北' : '向南') +
        '寻找遗物'
      )
    if (r.local.keeper && !r.driving)
      return '追查房车 · ' + (r.local.keeper === 'ally' ? '到维修间听取电台呼号' : '车辙通向西侧废车旁')
    if (r.flags.dispatch) return '带巡查记录回油泵，完成管线检修'
    if (t.results[r.site]) return t.results[r.site] + ' · 回访据点或前往下一站'
    return [
      '活过沙暴 · 进维修间避险，或沿公路向北驶离',
      t.cold > 0
        ? '冷柜剩 ' + Math.ceil(t.cold) + ' 秒 · 维修间抢救药品，接入电源可延时'
        : '药品已损毁 · 仍可到维修间接走幸存者',
      r.flags.signal ? '调查公路西侧的废车，循电码寻找发报人' : '到维修间调查电台，辨认冰面呼号',
      r.flags.pump ? '进入维修间，为热井分配热量' : '在油泵附近启动热井',
      r.flags.convoy
        ? '车队已集结 · 继续向北，驶过维修间后在路口签约'
        : '在维修间联络盟友，或前往站北路卡协商通行',
    ][r.site]
  }
  private tell(message: string) {
    note(this.road, message)
    record(this.hero, message)
  }
  // The simulated site supplies combat and collision. Lasting consequences belong
  // to the timeline, so revisiting or retaking control can never settle them again.
  private finish(i: number, result: string, h?: Traveler) {
    const t = this.t
    if (t.results[i]) return
    const r = site(t, i)
    t.results[i] = result
    r.cleared = true
    const w = t.calendar.worlds[0]
    w.chapter = Math.max(i + 1, w.chapter)
    w.history.unshift('第 ' + w.day + ' 日 · ' + result)
    if (h) {
      gain(h, 0, 4, h !== this.hero)
      if (h === this.hero) {
        if (r.flags.skill) this.certify(r)
        this.tell('通过「' + nameOf(i) + '」· ' + result + '，界币 +4')
      } else record(h, '独自完成了「' + nameOf(i) + '」')
    }
  }
  private certify(r: Road) {
    const h = this.hero
    const f = r.flags
    // The same profession proof applies on the road and in older worlds.
    // Unmanned relay stations stand in for lost residents in a ruined world.
    const facts: Record<string, boolean> = {
      完成当地专属行动: f.pump || f.radio || f.dispatch || f.looted || f.serviced,
      帮助委托人: f.serviced || f.talked || f.decided || f.meds || f.sharedHeat,
      追查隐藏线索: f.clue || f.signal || f.recovered,
      与旅客交易: f.traded,
      分享成果: f.sharedHeat || f.shared || f.serviced,
      接受同行者支援: f.help || f.relay || f.convoy,
    }
    if (facts[deed({ ...this.t.calendar, path: h.path })]) h.proof = true
  }
  private die() {
    const t = this.t,
      r = this.road,
      h = this.hero
    const pos = actor(r)
    const gear = r.bag.splice(0)
    if (gear.length) t.losses.push({ x: pos.x, y: pos.y, gear, site: r.site })
    const coins = Math.min(3, h.coins)
    h.coins -= coins
    h.deaths++
    this.disembark()
    if (!r.car.gone && !r.local.keeper) {
      const theft = random(t)
      if (theft < 0.65) {
        r.local.keeper = theft < 0.34 && r.ally.hp > 0 ? 'ally' : 'bandits'
        r.car.gone = true
      }
    }
    t.hub = true
    h.realm = -1
    h.place = '万界中枢'
    r.paused = true
    r.dead = false
    r.hero.hp = 65
    r.spirit = 65
    this.tell('遇难回归 · 失去 ' + coins + ' 界币，房车和装备留在' + nameOf(r.site) + '。')
    this.save()
  }
  private fall(i: number) {
    const t = this.t
    if (t.fallen[i]) return
    t.fallen[i] = true
    t.ruins[i] = true
    const realm = t.calendar.worlds[i]
    for (const p of realm.people) p.alive = false
    realm.history.unshift('第 ' + realm.day + ' 日 · 聚落陷落，只剩遗迹。')
    if (i === 0)
      for (const r of t.sites)
        if (r) {
          r.ally.hp = 0
          r.flags.radio = false
          r.flags.pump = false
          r.flags.power = false
          if (r.local.keeper === 'ally') {
            delete r.local.keeper
            r.car.gone = false
          }
        }
  }
  private autonomous(h: Traveler) {
    // Only unplayed heroes take this path. Their journals are private until
    // they are controlled again; the sites still remember physical changes.
    const t = this.t
    const elapsed = t.calendar.day - h.lastDay
    if (elapsed < 1) return
    h.lastDay = t.calendar.day
    const source = h.realm
    const rescue = h.help >= 1 || [0, 1, 4, 12, 16].includes(h.path)
    const target = source < 0 ? 0 : (source + 1) % 3
    const name = realms[target].name
    const chance = random(t)
    h.realm = target
    h.place = name
    if (chance < 0.08) {
      h.deaths++
      h.coins = Math.max(0, h.coins - 2)
      h.place = '万界中枢'
      h.realm = -1
      if (h.seat) {
        h.seat.hero.hp = 65
        if (target === 0 && h.seat.bag.length)
          t.losses.push({ site: h.site, ...start, gear: h.seat.bag.splice(0) })
      }
      record(h, '在' + name + '遇难，返回中枢。')
      return
    }
    if (target === 0 && !t.ruins[0]) {
      const i = t.results.findIndex((s) => !s)
      if (i >= 0 && !this.inHub && i === t.focus) {
        h.site = i
        if (h.seat) Object.assign(h.seat.hero, start)
        record(h, '加入了' + nameOf(i) + '的搜救队。')
        return
      }
      if (i >= 0) {
        h.site = i
        if (h.seat) Object.assign(h.seat.hero, start)
        const r = site(t, i)
        if (i === 0) {
          r.time = Math.max(r.stormEnd, r.time)
          r.storm = 0
          if (rescue && r.flags.power) r.flags.pump = true
        }
        if (rescue) t.agreement++
        this.finish(i, i === 0 ? '沙暴已过' : episodes[i][rescue ? 5 : 6], h)
      } else gain(h, target, 2, true)
    } else {
      gain(h, target, 2, true)
      const w = t.calendar.worlds[target]
      w.standing += rescue ? 1 : -1
      record(
        h,
        (rescue ? '与当地人结伴，修复' : '用沿线旧物换取物资，离开') +
          name +
          '的' +
          (t.ruins[target] ? '废墟。' : '补给站。'),
      )
      if (!t.ruins[target] && w.chapter < realms[target].episodes.length && t.calendar.run?.id !== target) {
        w.history.unshift(realms[target].episodes[w.chapter++][rescue ? 5 : 6])
        w.flags.push(rescue)
      }
    }
    const w = t.calendar.worlds[target]
    if (!rescue && chance > 0.72 && t.calendar.run?.id !== target && (target !== 0 || this.inHub)) {
      w.standing--
      if (w.standing <= -3 && !t.fallen[target]) {
        this.fall(target)
        record(h, name + '最后的聚落陷落了。')
      }
    }
    if (h.rank > 0 && trial({ ...t.calendar, ...h }).ready) {
      h.rank--
      Object.assign(h, emptyProgress())
      record(h, '在' + name + '晋升为' + paths[h.path][10 - h.rank] + '。')
    }
  }
  private time(seconds: number, byLegacy = false) {
    const t = this.t,
      g = t.calendar
    if (!byLegacy) {
      const next = t.seconds + seconds
      g.worlds.forEach((w, i) => {
        const daily = daySeconds / realms[i].rate
        w.day += Math.floor(next / daily) - Math.floor(t.seconds / daily)
      })
      g.day += Math.floor(next / daySeconds)
      t.seconds = next % daySeconds
    }
    const atStation = !this.inHub && t.focus === 0
    const first = t.sites[0]
    if (first && !atStation && g.run?.id !== 0) {
      first.time += seconds
      if (!t.results[0] && first.time >= first.stormEnd) {
        first.storm = 0
        const surviving = t.roster.find((h) => h !== this.hero && h.realm === 0 && h.site === 0 && h.seat)
        this.finish(0, '沙暴已过，站台上积满风沙', surviving)
      }
      if (t.results[0] && !first.flags.decided && first.time > first.stormEnd + 30 && first.ally.hp > 0) {
        first.flags.decided = true
        first.flags.pump = first.flags.power && !first.flags.cut
      }
    }
    if (t.sites[1] && !t.results[1]) t.cold = Math.max(0, t.cold - seconds)
    if (t.sites[3]?.flags.sharedHeat && g.day > t.lastYield) {
      t.supply = Math.min(6, t.supply + g.day - t.lastYield)
      t.lastYield = g.day
    }
    for (const h of t.roster) if (h !== this.hero) this.autonomous(h)
  }
  tick(dt: number) {
    const r = this.road,
      h = this.hero
    if (this.inHub) return
    if (r.dead || r.hero.hp <= 0) {
      this.die()
      return
    }
    if (dt > 0) this.time(dt)
    if (!r.paused && r.queue[0]?.id.startsWith('world:')) {
      const id = r.queue.shift()!.id
      // Only nearby field commands belong in a tactical order.
      if (!this.actions.some((a) => a.id === id && a.group === 'field') || !this.act(id))
        note(r, '现场已变，未执行这项操作。')
    }
    if (r.flags.skill) {
      const id = 'road:' + r.site + ':' + (r.local['order:' + h.id] ?? 0)
      if (r.local['used:' + h.id] !== id) {
        r.local['used:' + h.id] = id
        h.acts++
      }
    }
    if (
      r.ally.hp > 0 &&
      dist(actor(r), r.ally) < 7 &&
      line(r, actor(r), r.ally) &&
      !h.met.includes(r.ally.name)
    ) {
      h.met.push(r.ally.name)
      record(h, '在' + nameOf(r.site) + '遇见' + r.ally.name + '。')
    }
    if (r.ally.hp <= 0) {
      h.lossesKnown ??= []
      const discovered = !h.lossesKnown.includes(r.site) && visible(r, r.ally)
      if (discovered) {
        h.lossesKnown.push(r.site)
        this.tell('在风沙留下的遗物中辨认出了' + r.ally.name + '的名牌。')
      }
      if (!r.flags.memorial) {
        r.flags.memorial = true
        this.t.calendar.worlds[0].people[r.site * 2].alive = false
        // Save off-screen changes immediately without announcing a loss or
        // exposing the extra slot to any hero who has not found the evidence.
        this.checkpoint('途中见闻', true, r.site)
        this.save()
      } else if (discovered) this.save()
    }
    if (r.flags.help && !r.flags['assisted:' + h.id]) {
      h.help++
      r.flags['assisted:' + h.id] = true
    }
    if (r.ally.hp > 0 && r.flags.talked && !r.flags['heard:' + h.id] && dist(actor(r), r.ally) < 5) {
      const resident = this.t.calendar.worlds[0].people[r.site * 2]
      resident.met ||= this.days[0]
      r.flags['heard:' + h.id] = true
      record(h, r.ally.name + ' · ' + resident.story[2] + '。' + resident.story[3])
    }
    if (r.site === 0 && r.cleared && !this.t.results[0]) {
      this.finish(0, '沙暴已过', h)
      this.checkpoint('沙暴过后', true)
      this.save()
    }
    if (!r.flags.eventSeen && actor(r).y > 32 && actor(r).y < 60) {
      r.flags.eventSeen = true
      note(
        r,
        [
          '路障旁压着补给箱，可停靠搜寻。',
          '路边有旅人招手，停车后可给他饮水。',
          '护栏上缠着废弃拖索，可停车回收。',
        ][+r.local.encounter],
      )
    }
    this.auto += dt
    if (this.auto >= 9) this.save()
  }
  get actions(): WorldAction[] {
    return this.commands().map(({ apply: _, ...a }) => a)
  }
  act(id: string) {
    this.fail = ''
    const op = this.commands().find((a) => a.id === id)
    if (!op || op.blocked) return this.refuse(op?.blocked || '当前条件已经改变。')
    this.checkpoint('行动前 · ' + op.label, true)
    op.apply()
    this.save()
    return true
  }
  private bindPlayer() {
    const h = this.hero,
      g = this.t.calendar
    for (const key of ['name', 'path', 'rank', 'acts', 'quests', 'visited', 'coins', 'proof'] as const) {
      Object.assign(g, { [key]: h[key] })
    }
    g.hp = Math.max(1, Math.ceil(this.road.hero.hp * 0.06))
    g.strain = this.road.strain
  }
  private legacyAction(id: string, realm: number) {
    const t = this.t,
      r = this.road,
      h = this.hero,
      g = t.calendar
    this.bindPlayer()
    const op = options(g, realm).find((a) => a.id === id)
    if (!op || op.blocked) return
    const day = g.day,
      previous = g.worlds[realm].chapter
    if (id === 'enter' || id === 'rest') {
      this.disembark()
      t.hub = true
      r.paused = true
    }
    op.apply()
    g.log.length = Math.min(g.log.length, 48)
    for (const key of ['rank', 'acts', 'quests', 'visited', 'coins', 'proof'] as const)
      Object.assign(h, { [key]: g[key] })
    r.rank = g.rank
    r.strain = g.strain
    if (id === 'rest') r.hero.hp = 100
    else r.hero.hp = Math.max(1, Math.min(r.hero.hp, Math.round(g.hp / 0.06)))
    if (id === 'rest') r.spirit = 100
    if (realm === 0 && previous < 5 && g.worlds[0].chapter > previous) {
      const outcome = g.worlds[0].flags[previous]
      const scene = site(t, previous)
      if (previous === 0) {
        scene.flags.decided = true
        scene.flags.power = outcome
      }
      scene.cleared = true
      t.results[previous] = episodes[previous][outcome ? 5 : 6]
      scene.time = scene.stormEnd + 1
      scene.storm = 0
    }
    h.realm = g.run?.id ?? -1
    h.place = g.run ? realms[g.run.id].name : '万界中枢'
    if (!g.run && t.hub) record(h, g.log[0] ?? op.label)
    if (g.day > day) this.time((g.day - day) * daySeconds, true)
  }
  private commands() {
    const t = this.t,
      r = this.road,
      h = this.hero,
      g = t.calendar
    const actions: Command[] = []
    const add = (
      id: string,
      label: string,
      hint: string,
      apply: () => void,
      blocked = '',
      group: Command['group'] = 'field',
    ) => actions.push({ id: 'world:' + id, label, hint, apply, blocked, group })
    const hub = (id: string, label: string, hint: string, apply: () => void, blocked = '') =>
      add(id, label, hint, apply, blocked, 'hub')
    // Other realms and in-flight old saves keep their original quest rules.
    // The road never directly accepts an AI-provided resource delta.
    if (g.run) {
      const realm = g.run.id
      const choices = options(g, realm)
      for (const op of choices) {
        const hint = op.id === 'risk' ? '冒险通行，有受伤风险' : op.hint.replace(/，?信任 [^，· ]+/g, '')
        hub(op.id, op.label, hint, () => this.legacyAction(op.id, realm), op.blocked)
      }
      return actions
    }
    for (const i of [1, 2]) {
      const w = g.worlds[i],
        base = realms[i].name
      if (t.fallen[i]) {
        hub('ruin' + i, (t.ruins[i] ? '重建' : '调查') + base, '沿遗迹寻找遗留委托，度过一日', () => {
          this.disembark()
          t.hub = true
          h.realm = -1
          h.place = '万界中枢'
          r.paused = true
          t.ruins[i] = false
          gain(h, i, 2, true)
          this.tell(base + ' · 修复一段旧路线，拓印了前人的手记。')
          this.time(daySeconds)
        })
        continue
      }
      hub(
        'portal' + i,
        base + ' · ' + (realms[i].episodes[w.chapter]?.[0] ?? '归途委托'),
        '穿越至' + realms[i].base + '，当地时间 ×' + realms[i].rate,
        () => this.legacyAction('enter', i),
        r.hero.hp <= 17 ? '生命不足，先休整' : '',
      )
    }
    if (h.rank > 0) {
      const test = trial({ ...g, ...h })
      hub(
        'rise',
        '晋升 · ' + paths[h.path][11 - h.rank],
        test.text,
        () => {
          h.rank--
          r.rank = h.rank
          r.strain = 0
          Object.assign(h, emptyProgress())
          this.tell('晋升 · ' + paths[h.path][10 - h.rank])
        },
        test.ready ? '' : '尚缺事迹',
      )
    }
    hub('rest', '中枢休整', '度过七日，治疗伤势，沿线世界继续变化', () => this.legacyAction('rest', 0))
    hub(
      'ration',
      '采购旅粮',
      '2 界币 · 其他世界的食物和饮水各 +4',
      () => {
        h.coins -= 2
        g.food += 4
        g.water += 4
      },
      h.coins < 2 ? '界币不足' : '',
    )
    for (const i of [1, 2]) {
      const w = g.worlds[i]
      if (w.stock < 3 || w.condition < 3) {
        hub(
          'service' + i,
          realms[i].name + '补给',
          '2 界币 · 补充' + realms[i].supply + '与' + realms[i].risk,
          () => {
            w.stock += 5
            w.condition = 6 + w.upgrade * 2
            h.coins -= 2
          },
          h.coins < 2 ? '界币不足' : '',
        )
      }
    }
    if (t.hub) return actions
    const p = actor(r),
      garage = inside(p) && !r.driving
    const by = (point: Point, range = 3.8) => !r.driving && dist(point, p) <= range && line(r, point, p)
    const take = (item: string) => {
      const i = r.bag.indexOf(item)
      if (i !== -1) r.bag.splice(i, 1)
    }
    const nearCar = !r.car.gone && dist(p, r.car) < 5
    if (dist(terrain(r).hazard, p) < 10 && !r.flags.resolved) {
      const kind = r.local.encounter
      add(
        'event',
        ['打开补给箱', '递给旅人饮水', '回收拖索'][+kind],
        '停下处理路边事件，也可以径直通过',
        () => {
          r.flags.resolved = true
          if (kind === 0) {
            r.bag.push('便携电瓶')
            this.tell('路障旁找到一块便携电瓶。')
          }
          if (kind === 1) {
            take('饮用水')
            h.help++
            t.agreement++
            this.tell('旅人递来车队徽章，愿在北岸照应你。')
          }
          if (kind === 2) {
            r.bag.push('修理包')
            this.tell('用旧拖索换到一个修理包。')
          }
        },
        r.driving && Math.abs(r.car.velocity) > 0.5
          ? '先停车'
          : kind === 1 && !r.bag.includes('饮用水')
            ? '没有饮用水'
            : '',
      )
    }
    const drop = t.losses.find((item) => item.site === r.site && dist(item, p) < 4)
    if (drop && line(r, p, drop))
      add('pickup', '拾回遗物', drop.gear.join('、'), () => {
        r.bag.push(...drop.gear)
        t.losses.splice(t.losses.indexOf(drop), 1)
        this.tell('取回遇难时遗失的装备。')
      })
    if (r.local.keeper) {
      const owner = r.local.keeper
      if ((owner === 'ally' && garage) || (owner === 'bandits' && dist(p, wreck) < 7)) {
        add(
          'recover',
          owner === 'ally' ? '呼叫同伴送车' : '夺回房车',
          '车辆仍保留原来的油量和损伤。',
          () => {
            Object.assign(r.car, {
              x: 3,
              y: 84,
              gone: false,
              velocity: 0,
              cruise: false,
            })
            delete r.local.keeper
            if (r.flags.departed) {
              r.flags.departed = false
              Object.assign(r.ally, { x: 6, y: 88, moving: false })
            }
            this.tell('找到了房车。车辆停在站前的右车道。')
          },
          owner === 'bandits' && r.foe.hp > 0 && !r.flags.help ? '需掩护或排除威胁' : '',
        )
      }
    }
    if (nearCar && !r.driving) {
      if (r.site === 0 && !r.flags.keys && r.ally.hp > 0 && by(r.ally, 12)) {
        add('lend', '把备用钥匙交给林晚', '她听到紧急呼号后可以开走房车，之后可到维修间电台联系她。', () => {
          r.flags.keys = true
          this.tell('林晚把钥匙系在手套上。她会自己决定什么时候出发。')
        })
      }
      if (!r.flags.stored && r.bag.includes('饮用水')) {
        add('shareWater', '放入公共饮水', '消耗一份饮用水，同行者可在修车时自行取用。', () => {
          take('饮用水')
          r.flags.stored = true
          r.flags.shared = true
          h.help++
          this.tell('放入一份饮用水，车边的同行者可以取用。')
        })
      }
      add(
        'fuel',
        '购买备用油',
        '2 界币 · 燃油 +35',
        () => {
          h.coins -= 2
          r.car.fuel = Math.min(100, r.car.fuel + 35)
          r.flags.traded = true
          this.tell('油量已补足。')
        },
        r.car.fuel >= 100 ? '油箱已满' : h.coins < 2 ? '界币不足' : '',
      )
    }
    if (t.ruins[0]) {
      if (garage)
        add('rebuild', '重建补给站', '修复配电柜，以新的车队接续旧址', () => {
          t.ruins[0] = false
          r.flags.pump = r.flags.radio = true
          r.flags.rebuilt = true
          gain(h, 0, 4, true)
          this.tell('旧居民的录音还在，远方的车队回应了新电台。')
        })
      return actions
    }
    if (r.site === 0 && by(generator) && r.flags.power && !r.flags.decided) {
      add('leave', '留下发电机', '接通站台照明，油泵恢复供电', () => {
        r.flags.decided = true
        r.flags.cut = false
        r.flags.pump = true
        r.flags.shared = true
        h.help++
        t.agreement++
        this.tell('站台亮起第一盏灯。发电机留在这里。')
      })
      add(
        'sell',
        '拆机换油',
        '发电机归商队，房车燃油 +30',
        () => {
          r.flags.power = false
          r.flags.pump = false
          r.flags.decided = true
          r.flags.traded = true
          r.car.fuel = Math.min(100, r.car.fuel + 30)
          this.tell('商队带走发电机，给房车加了油。')
        },
        r.car.gone ? '需先找回房车' : r.car.fuel >= 100 ? '油箱已满' : '',
      )
      add(
        'cargo',
        '装车运走',
        '拆去本站电源，运至服务区可给冷柜供电',
        () => {
          t.cargo = true
          r.flags.decided = true
          r.flags.pump = false
          r.flags.power = false
          this.tell('发电机已装车。冷柜需要这份电力。')
        },
        r.car.gone || dist(r.car, p) > 24 ? '请先把车停在站前' : '',
      )
    }
    if (!t.results[r.site]) {
      const done = (result: string) => {
        h.help++
        t.agreement++
        this.finish(r.site, result, h)
      }
      switch (r.site) {
        case 1:
          if (garage) {
            if (!r.flags.power && t.cold > 0)
              add(
                'connect',
                '接通冷柜',
                '消耗电瓶或接入车载发电机，延长 90 秒',
                () => {
                  if (t.cargo && !r.car.gone && dist(r.car, p) < 24) t.cargo = false
                  else take('便携电瓶')
                  r.flags.power = true
                  t.cold += 90
                  this.tell('压缩机重新运转。')
                },
                r.bag.includes('便携电瓶') || (t.cargo && !r.car.gone && dist(r.car, p) < 24)
                  ? ''
                  : '需要电瓶或把发电机运到站前',
              )
            add('rescue', t.cold > 0 ? '转移冷藏药品' : '接走幸存者', '沿风眼通道护送到北岸', () => {
              r.flags.meds = t.cold > 0
              done(r.flags.meds ? '药品和幸存者都已送达' : '错过药品，仍救出了幸存者')
            })
          }
          break
        case 2:
          if (!r.flags.signal && by(radio))
            add('signal', '对照冰面电码', '从电台值班簿辨认呼号', () => {
              r.flags.signal = true
              this.tell('电码指向公路西侧的废车。')
            })
          if (r.flags.signal && dist(wreck, p) < 6 && !r.driving) {
            add('father', '救回发报人', '循电码拖出救生艇', () => {
              const lin = site(t, 0)
              lin.flags.family = true
              if (lin.ally.hp > 0) lin.local.message = '林晚已加入北行救援队。'
              done('救生艇带回了林父')
            })
            add('ice', '截断冰道', '阻断追兵，此后只能从支路通行', () => {
              r.flags.broken = true
              this.finish(2, '呼号消失在碎冰里，绕行西岸', h)
            })
          }
          break
        case 3:
          if (garage && r.flags.pump) {
            add('heat', '分配供热', '每日收获温室物资，联合沿线车队', () => {
              r.flags.sharedHeat = true
              t.lastYield = g.day
              done('沿线温室度过漫长冬夜')
            })
            add('reserve', '独占热源', '立即获得 5 界币，沿线居民迁离', () => {
              h.coins += 5
              this.finish(3, '温室关闭，荒野又多了几座空城', h)
            })
          }
          break
        case 4:
          if (garage && !r.flags.convoy)
            add(
              'allies',
              '召集沿线盟友',
              '获救聚落可以派车，协助谈判',
              () => {
                r.flags.convoy = true
                this.tell('沿途车队回应呼号，已在北侧路卡集结。')
              },
              t.agreement < 1 ? '尚未帮助沿线聚落' : '',
            )
          if (dist(crossing, p) < 16 && p.y >= 104) {
            add(
              'free',
              '签订自由通行约定',
              '组织车队通行，日后免费',
              () => done('南北商路重开，国道自由通行'),
              r.flags.convoy || r.foe.hp <= 0 || r.flags.help ? '' : '联系盟友，获得掩护或击退守卫',
            )
            add('toll', '设立收费路卡', '立即获得 6 界币，日后通行要付费', () => {
              h.coins += 6
              r.flags.toll = true
              this.finish(4, '北岸竖起收费路卡', h)
            })
          }
      }
    } else {
      if (garage && r.site === 3 && t.supply > 0)
        add('harvest', '收取温室补给', '领取 ' + t.supply + ' 份饮用水', () => {
          r.bag.push(...Array(t.supply).fill('饮用水'))
          this.tell('温室恢复收成，物资已入包。')
          t.supply = 0
        })
      if (garage && !r.flags.dispatch)
        add('dispatch', '接下公路巡查', '把巡查结果送回油泵，获得一段晋升经历', () => {
          r.flags.dispatch = true
          r.local['order:' + h.id] = Number(r.local['order:' + h.id] || 0) + 1
          r.flags.skill = false
          r.flags.traded = false
          r.flags.relay = false
          this.tell('前往站外油泵检查管线。途中可以施展能力。')
        })
      if (garage && r.flags.dispatch) {
        if (!r.flags.relay)
          add('relay', '接通支援中继', '恢复前人留下的协作设施，接收线路指引', () => {
            r.flags.relay = true
            this.tell('备用讯号亮起，旧录音指明了巡查方向。')
          })
        if (!r.flags.traded)
          add(
            'barter',
            '使用无人交换站',
            '1 界币换一件修理包',
            () => {
              h.coins--
              r.flags.traded = true
              r.bag.push('修理包')
              this.tell('无人交换站吐出修理包。')
            },
            h.coins < 1 ? '界币不足' : '',
          )
      }
      if (r.flags.dispatch && by(pump))
        add('deliver', '检修管线交差', '2 界币 · 完成公路委托', () => {
          r.flags.dispatch = false
          r.flags.serviced = true
          gain(h, 0, 2)
          if (r.flags.skill) this.certify(r)
          this.tell('巡检完成，油泵留下了新的维护记录。')
        })
    }
    for (const nearby of this.neighbors) {
      const other = this.heroes.find((candidate) => candidate.id === nearby.id)!
      if (!by(nearby, 7)) continue
      const shared = 'joined:' + other.id + ':' + h.id
      if (!r.flags[shared])
        add('meet:' + other.id, '会合 · ' + other.name, '交换沿途消息，请求一起巡查', () => {
          r.flags[shared] = true
          record(other, '在' + nameOf(r.site) + '与' + h.name + '交换消息。')
          if (other.help > 0 || other.path === 0 || other.path === 4) {
            r.flags.help = true
            r.local.escort = 10
            this.tell(other.name + '分担了你的巡查任务。')
          } else this.tell(other.name + '指向北方，「我还有自己的路要走。」')
        })
    }
    return actions
  }
}
