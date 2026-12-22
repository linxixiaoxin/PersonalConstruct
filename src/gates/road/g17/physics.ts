import type R from '@dimforge/rapier3d-compat'
import { actor, type Point, type Road } from '../types.ts'
import { pushOut, type Barrier } from '../simGeometry.ts'
import { chunkOf, nearbyChunks, walls, type Box } from './route.ts'

export const dt = 1 / 60
type Engine = typeof R
let engine: Promise<Engine | undefined> | undefined
export function loadEngine() {
  return (engine ??= (async () => {
    // Some installations deliberately disallow Wasm. Don't request the 2 MB
    // engine in that case. A failed optional load also leaves the map playable.
    try {
      if (typeof WebAssembly === 'undefined') return
      if (typeof document !== 'undefined') {
        const result = await fetch(location.pathname + location.search, { method: 'HEAD' })
        const policy = result.headers
          .get('Content-Security-Policy')
          ?.split(';')
          .map((item) => item.trim().split(/\s+/))
        const scripts =
          policy?.find((d) => d[0] === 'script-src') ?? policy?.find((d) => d[0] === 'default-src')
        if (scripts && !scripts.includes("'wasm-unsafe-eval'") && !scripts.includes("'unsafe-eval'")) return
      }
      const api = (await import('@dimforge/rapier3d-compat')).default
      await api.init()
      return api
    } catch {
      return
    }
  })())
}

const asVector = (v: Point) => ({ x: v.x, y: 0, z: -v.y })
const yaw = (a: number) => ({ x: 0, y: -Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
type Section = { colliders: R.Collider[]; boxes: Barrier[] }
const partition = new Map<number, Box[]>()
for (const box of walls) {
  const key = chunkOf(box.y)
  if (!partition.has(key)) partition.set(key, [])
  partition.get(key)!.push(box)
}

export class Motion {
  private world?: R.World
  private van?: R.RigidBody
  private foot?: R.RigidBody
  private sections = new Map<number, Section>()
  private lastChunk = NaN
  velocity: Point = { x: 0, y: 0 }
  get chunks() {
    return this.sections.size
  }
  get mode() {
    return this.world ? 'rapier' : 'planar'
  }
  private api: Engine | undefined
  constructor(api: Engine | undefined, s: Road) {
    this.api = api
    if (api) {
      const world = (this.world = new api.World({ x: 0, y: 0, z: 0 }))
      world.timestep = dt
      const body = (p: Point, shape: R.ColliderDesc) => {
        const b = world.createRigidBody(
          api.RigidBodyDesc.dynamic()
            .enabledTranslations(true, false, true)
            .lockRotations()
            .setCcdEnabled(true),
        )
        b.setTranslation(asVector(p), true)
        world.createCollider(shape.setFriction(0.05).setRestitution(0), b)
        return b
      }
      this.van = body(s.car, api.ColliderDesc.cuboid(1.2, 1, 2.67))
      this.van.setRotation(yaw(s.car.angle), true)
      this.foot = body(s.hero, api.ColliderDesc.ball(0.38))
      this.foot.setEnabled(false)
      if (!s.driving) this.board(s)
    }
    this.stream(actor(s).y)
  }
  private stream(y: number) {
    const k = chunkOf(y)
    if (k === this.lastChunk) return
    this.lastChunk = k
    const wanted = nearbyChunks(y)
    for (const [key, set] of this.sections)
      if (!wanted.includes(key)) {
        for (const shape of set.colliders) this.world?.removeCollider(shape, false)
        this.sections.delete(key)
      }
    for (const key of wanted)
      if (!this.sections.has(key)) {
        const objects = partition.get(key) ?? []
        const { api, world } = this
        const colliders =
          api && world
            ? objects.map((b) =>
                world.createCollider(
                  api.ColliderDesc.cuboid(b.w / 2, 2, b.d / 2).setTranslation(b.x, 0, -b.y),
                ),
              )
            : []
        const boxes = objects.map((b) => ({ x: b.x, y: b.y, rx: b.w / 2, ry: b.d / 2 }))
        this.sections.set(key, { colliders, boxes })
      }
  }
  board(s: Road) {
    this.velocity = { x: 0, y: 0 }
    const { api, foot, van } = this
    if (!api || !foot || !van) return
    foot.setEnabled(!s.driving)
    if (s.driving) {
      van.setBodyType(api.RigidBodyType.Dynamic, true)
      // Reinsert the parked vehicle into the active dynamic island.
      van.sleep()
      van.wakeUp()
    } else {
      van.setLinvel({ x: 0, y: 0, z: 0 }, true)
      van.setBodyType(api.RigidBodyType.Fixed, true)
      foot.setTranslation(asVector(s.hero), true)
      foot.setLinvel({ x: 0, y: 0, z: 0 }, true)
    }
  }
  private planar(s: Road, v: Point) {
    const a = actor(s),
      c = s.car,
      cos = Math.cos(c.angle),
      sin = Math.sin(c.angle)
    const before = { x: a.x, y: a.y }
    a.x += v.x * dt
    a.y += v.y * dt
    // Overlapping discs form a capsule. At 60 Hz the fastest frame covers
    // 40 cm, smaller than the car radius or the narrowest pedestrian obstacle.
    const boxes: Barrier[] = []
    for (const set of this.sections.values())
      for (const box of set.boxes) {
        if (Math.abs(a.y - box.y) < box.ry + 3.5 && Math.abs(a.x - box.x) < box.rx + 3.5) boxes.push(box)
      }
    for (let pass = 0; pass < 3; pass++) {
      let touched = false
      for (const d of s.driving ? [-1.47, -0.72, 0, 0.72, 1.47] : [0]) {
        const x = a.x + d * sin,
          y = a.y + d * cos,
          p = { x, y }
        for (const box of boxes) if (pushOut(p, s.driving ? 1.2 : 0.38, box)) touched = true
        a.x += p.x - x
        a.y += p.y - y
      }
      if (!s.driving) {
        const relative = {
          x: (a.x - c.x) * cos - (a.y - c.y) * sin,
          y: (a.x - c.x) * sin + (a.y - c.y) * cos,
        }
        if (pushOut(relative, 0.38, { x: 0, y: 0, rx: 1.2, ry: 2.67 })) {
          a.x = c.x + relative.x * cos + relative.y * sin
          a.y = c.y - relative.x * sin + relative.y * cos
          touched = true
        }
      }
      if (!touched) break
    }
    this.velocity = { x: (a.x - before.x) / dt, y: (a.y - before.y) / dt }
    if (Math.hypot(this.velocity.x, this.velocity.y) > Math.hypot(v.x, v.y) + 0.1)
      this.velocity = { x: 0, y: 0 }
  }
  step(s: Road, v: Point) {
    const a = actor(s)
    this.stream(a.y)
    if (!this.world) return this.planar(s, v)
    const body = (s.driving ? this.van : this.foot)!
    if (s.driving) body.setRotation(yaw(s.car.angle), true)
    body.setLinvel(asVector(v), true)
    this.world.step()
    const p = body.translation(),
      u = body.linvel()
    a.x = p.x
    a.y = -p.z
    this.velocity = { x: u.x, y: -u.z }
  }
  dispose() {
    this.world?.free()
  }
}
