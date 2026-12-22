import { dt, Motion, loadEngine } from './physics.ts'
import { Community } from './community.ts'
import { actor, type Point } from '../types.ts'
import { freshRoad } from '../sim.ts'
import { approach, bearing, detour, dist, limit, turn } from '../simGeometry.ts'
import { building, center, inside, lane, nearest, north, places, roadKind } from './route.ts'

export { dt }
type Controls = { x: number; y: number; brake: boolean }
const surfaces = {
  asphalt: { top: 24, accel: 6, brake: 12, grip: 11, name: '柏油' },
  gravel: { top: 14, accel: 4, brake: 8, grip: 7, name: '碎石' },
  ice: { top: 16, accel: 3, brake: 4, grip: 3.5, name: '冰面' },
  sand: { top: 10, accel: 3, brake: 6, grip: 5, name: '荒地' },
}
const onMap = (p: Point) =>
  Number.isFinite(p.y) && p.y > -20 && p.y < north + 20 && Math.abs(p.x - center(p.y)) < 49
export async function createTrip(data?: string | null, planar = false) {
  return new Trip(data, planar ? undefined : await loadEngine())
}
export class Trip {
  s = freshRoad()
  people = new Community()
  records: number[] = []
  next = 0
  message = ''
  until = 0
  autoWalk?: Point
  private motion: Motion
  get mode() {
    return this.motion.mode
  }
  private walkWalls: { x: number; y: number; rx: number; ry: number }[] = []
  constructor(data: string | null | undefined, api: Awaited<ReturnType<typeof loadEngine>>) {
    const s = this.s
    s.ally.hp = s.foe.hp = 0
    s.car.x = lane(0)
    s.car.cruise = false
    s.paused = true
    if (data)
      try {
        const v = JSON.parse(data)
        if (
          v.version === 1 &&
          onMap(v.car) &&
          onMap(v.hero) &&
          Number.isFinite(v.car.angle) &&
          Number.isInteger(v.next) &&
          places[v.next] &&
          Array.isArray(v.records)
        ) {
          Object.assign(s.car, { x: v.car.x, y: v.car.y, angle: v.car.angle })
          Object.assign(s.hero, { x: v.hero.x, y: v.hero.y })
          s.driving = v.driving !== false
          this.next = v.next
          this.records = places.filter((p) => v.records.includes(p.id)).map((p) => p.id)
        }
      } catch {
        this.say('未能读取国道进度，已返回起点')
      }
    this.motion = new Motion(api, s)
  }
  get chunks() {
    return this.motion.chunks
  }
  get here() {
    return inside(actor(this.s))
  }
  get destination() {
    return places[this.next]
  }
  get near() {
    return nearest(actor(this.s).y)
  }
  get surface() {
    return surfaces[roadKind(actor(this.s))].name
  }
  get reading() {
    return !this.s.driving && this.here && dist(this.here, this.s.hero) < 2.55 ? this.here : undefined
  }
  snapshot() {
    const { car, hero, driving } = this.s
    const pose = ({ x, y, angle }: typeof car | typeof hero) => ({ x, y, angle })
    return JSON.stringify({
      version: 1,
      car: pose(car),
      hero: pose(hero),
      driving,
      next: this.next,
      records: this.records,
    })
  }
  dispose() {
    this.motion.dispose()
  }
  say(line: string) {
    this.message = line
    this.until = this.s.time + 3
  }
  cruise(id = this.next) {
    const { car: c, driving } = this.s
    if (!driving) return this.say('请先返回房车')
    if (!places[id]) return
    if (!c.cruise && dist(c, places[id].checkpoint) < 4 && id < places.length - 1) id++
    this.next = id
    if (dist(c, this.destination.checkpoint) < 2) return this.say('已经到站，按 E 下车')
    if (Math.abs(c.x - center(c.y)) > 13) return this.say('请手动驶回主路或停车带')
    const sign = Math.sign(this.destination.checkpoint.y - c.y)
    if (sign * Math.cos(c.angle) < 0.4)
      return this.say('请先手动转向' + (sign > 0 ? '北方' : '南方') + '，再开启巡航')
    c.cruise = true
    this.s.paused = false
    this.message = ''
  }
  mount() {
    const s = this.s,
      c = s.car,
      h = s.hero
    if (s.driving) {
      if (Math.abs(c.velocity) > 0.6) return this.say('按住 X 刹停后下车')
      const p = nearest(c.y)
      const obstacles = building(p)
      const side = Math.sign((p.x - c.x) * Math.cos(c.angle) - (p.y - c.y) * Math.sin(c.angle)) || 1
      const spot = [side, -side]
        .map((d) => ({ x: c.x + Math.cos(c.angle) * 2.05 * d, y: c.y - Math.sin(c.angle) * 2.05 * d }))
        .find(
          (v) =>
            onMap(v) &&
            Math.abs(v.x - center(v.y)) < 47 &&
            !obstacles.some(
              (b) => Math.abs(v.x - b.x) < b.w / 2 + 0.42 && Math.abs(v.y - b.y) < b.d / 2 + 0.42,
            ),
        )
      if (!spot) return this.say('两侧没有下车空间')
      Object.assign(h, spot, { angle: c.angle, moving: false })
      c.velocity = 0
      c.cruise = false
      s.driving = false
    } else {
      if (dist(h, c) > 3.5) return this.say('走近房车再按 E 上车')
      s.driving = true
      if (dist(c, this.destination.checkpoint) < 6 && this.next < 4) this.next++
    }
    this.motion.board(s)
    this.autoWalk = undefined
    this.message = ''
    s.paused = false
  }
  walk(p: Point) {
    if (this.s.driving || !onMap(p)) return
    this.autoWalk = p
    const site = this.near
    this.walkWalls = building(site).map((b) => ({
      x: b.x - site.x,
      y: b.y - site.y + 90,
      rx: b.w / 2,
      ry: b.d / 2,
    }))
    const c = this.s.car
    for (const i of [-1.4, 0, 1.4])
      this.walkWalls.push({
        x: c.x - site.x + Math.sin(c.angle) * i,
        y: c.y - site.y + 90 + Math.cos(c.angle) * i,
        rx: 1.29,
        ry: 1.29,
      })
    this.s.paused = false
    this.message = ''
  }
  interact() {
    const s = this.s,
      c = s.car,
      p = this.near
    if (s.driving) return this.mount()
    if (this.reading && !this.records.includes(p.id)) {
      this.records.push(p.id)
      this.autoWalk = undefined
      return
    }
    if (dist(s.hero, p) > 65 || this.records.includes(p.id)) {
      const side = Math.sign((p.x - c.x) * Math.cos(c.angle) - (p.y - c.y) * Math.sin(c.angle)) || 1
      const spots = [side, -side].map((d) => ({
        x: c.x + 2.1 * d * Math.cos(c.angle),
        y: c.y - 2.1 * d * Math.sin(c.angle),
      }))
      const spot = spots.find(
        (v) =>
          onMap(v) &&
          !building(p).some(
            (b) => Math.abs(v.x - b.x) < b.w / 2 + 0.45 && Math.abs(v.y - b.y) < b.d / 2 + 0.45,
          ),
      )
      if (spot) this.walk(spot)
      else this.say('请手动走到房车旁')
    } else this.walk({ x: p.x, y: p.y + 0.3 })
  }
  private drive({ x, y, brake }: Controls) {
    const s = this.s,
      c = s.car,
      profile = surfaces[roadKind(c)]
    if (x || y || brake) c.cruise = false
    let target = y > 0 ? profile.top : y < 0 ? -7 : 0
    let steer = (x * 0.57) / (1 + 0.007 * c.velocity * c.velocity)
    let rate = brake ? profile.brake : !y ? 2 : c.velocity * y < 0 ? profile.brake : profile.accel
    if (c.cruise) {
      const p = this.destination
      const remaining = p.checkpoint.y - c.y
      const direction = Math.sign(remaining)
      const look = c.y + direction * Math.min(Math.abs(remaining), 6 + Math.abs(c.velocity) * 0.52)
      const goal = { x: lane(look, p), y: look }
      const delta = turn(bearing(c, goal) - c.angle)
      const curvature = (2 * Math.sin(delta)) / Math.max(0.6, dist(c, goal))
      steer = limit(Math.atan(2.87 * curvature), -0.55, 0.55)
      target = Math.min(
        Math.abs(remaining) < 100 ? 11 : 21,
        profile.top,
        Math.sqrt(2 * 4.5 * Math.abs(remaining)),
        Math.sqrt((profile.grip * 0.7) / Math.max(0.001, Math.abs(curvature))),
      )
      if (this.people.outcome[1] < 0 && c.y >= 1580 && c.y <= 1830) target = Math.min(target, 8)
      rate = target < c.velocity ? profile.brake : profile.accel
      if (Math.abs(remaining) < 0.5 || direction * Math.cos(c.angle) < 0) {
        c.velocity = target = steer = 0
        c.cruise = false
        this.say(dist(p.checkpoint, c) < 2 ? '已到站 · 按 E 下车' : '已结束巡航')
      }
    }
    if (brake) target = 0
    s.local.braking = brake || target < c.velocity - 0.7
    c.velocity = approach(c.velocity, target, rate * dt)
    s.local.steer = approach(Number(s.local.steer) || 0, steer, 1.85 * dt)
    const yawRate = limit((c.velocity * Math.tan(s.local.steer)) / 2.87, -1.4, 1.4)
    c.angle = turn(c.angle + yawRate * dt)
    const sin = Math.sin(c.angle),
      cos = Math.cos(c.angle),
      v = this.motion.velocity
    const slip = approach(v.x * cos - v.y * sin, 0, profile.grip * dt)
    return { x: c.velocity * sin + slip * cos, y: c.velocity * cos - slip * sin }
  }
  private walkStep({ x, y }: Controls) {
    const h = this.s.hero
    if (x || y) this.autoWalk = undefined
    if (this.autoWalk) {
      const site = this.near
      const local = (p: Point) => ({ x: p.x - site.x, y: p.y - site.y + 90 })
      const a = local(h),
        b = local(this.autoWalk)
      const goal = detour(a, b, this.walkWalls, 0.43)
      if (!goal || dist(a, b) < 0.16) {
        if (!goal) this.say('这里无法直接抵达')
        this.autoWalk = undefined
      } else {
        x = goal.x - a.x
        y = goal.y - a.y
      }
    }
    const speed = 4.7 / (Math.hypot(x, y) || 1)
    if (x || y) h.angle = Math.atan2(x, y)
    h.moving = !!(x || y)
    return { x: x * speed, y: y * speed }
  }
  tick(keys: Controls) {
    const s = this.s
    if (s.paused) return
    s.time += dt
    const hour = this.people.hour
    this.people.tick()
    if (
      hour !== this.people.hour &&
      this.people.data.news[0]?.kind === 'story' &&
      this.people.data.news[0].h === this.people.hour
    )
      this.say('沿途有新的救援结果 · 按 N 收听广播')
    this.motion.step(s, s.driving ? this.drive(keys) : this.walkStep(keys))
    if (s.driving) {
      const v = this.motion.velocity,
        c = s.car
      const actual = v.x * Math.sin(c.angle) + v.y * Math.cos(c.angle)
      if (Math.abs(actual - c.velocity) > 2) {
        c.cruise = false
        this.say('碰撞 · 倒车后重新驶入公路')
      }
      c.velocity = actual
      Object.assign(s.hero, { x: c.x, y: c.y })
    }
  }
}
