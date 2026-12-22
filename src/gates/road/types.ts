// 地面坐标以米为单位，向右 +x，向北 +y，角度以北为 0，顺时针为正，时间用秒。
export type Point = { x: number; y: number }
export type Unit = Point & { angle: number; hp: number; moving: boolean }
export type Action = { id: string; point?: Point; label?: string; speech?: string }
export type Card = {
  id: string
  label: string
  hint: string
  disabled?: string
  cooldown?: number
  risky?: boolean
}
export type Input = { x: number; y: number; brake: boolean; fire: boolean; aim: Point | null }
export type Block = Point & { w: number; h: number; kind: 'wall' | 'wreck' | 'barrier' | 'pump' | 'crate' | 'gap' }
export const garage = { x: 16, y: 98, w: 12, h: 10 }
export const pump = { x: 8, y: 89 }
export const generator = { x: 19, y: 100 }
export const radio = { x: 13, y: 100 }
export const supplies = { x: 9, y: 95 }
export const hazard = { x: -2, y: 48 }
export const blocks: Block[] = [
  { ...hazard, w: 5, h: 2.3, kind: 'barrier' },
  { x: -8, y: 95, w: 3, h: 6, kind: 'wreck' },
  { x: 12, y: 87, w: 3, h: 5, kind: 'wreck' },
  { ...pump, w: 1.2, h: 1.5, kind: 'pump' },
  // 维修间南门宽 5m，西墙留侧门
  { x: 16, y: 103, w: 12, h: 0.35, kind: 'wall' },
  { x: 22, y: 98, w: 0.35, h: 10, kind: 'wall' },
  { x: 10, y: 101.25, w: 0.35, h: 3.5, kind: 'wall' },
  { x: 10, y: 94.6, w: 0.35, h: 3.2, kind: 'wall' },
  { x: 11.75, y: 93, w: 3.5, h: 0.35, kind: 'wall' },
  { x: 20.25, y: 93, w: 3.5, h: 0.35, kind: 'wall' },
]
export type Road = {
  neighbors?: (Point & { id: string; name: string; angle: number })[]
  site: number
  time: number
  stormStart: number
  stormEnd: number
  storm: number // 0..1
  speed: number
  paused: boolean
  slow: number
  cleared: boolean
  dead: boolean
  car: Point & {
    tires?: boolean
    armor?: boolean
    angle: number
    velocity: number
    fuel: number
    health: number
    cruise: boolean
    gone: boolean
  }
  driving: boolean
  hero: Unit
  ally: Unit & { name: string }
  foe: Unit
  name: string
  path: number
  rank: number
  spirit: number
  strain: number
  bag: string[]
  flags: Record<string, boolean>
  cooldowns: Record<string, number>
  queue: Action[]
  log: string[] // chronological, last = newest
  shots: { from: Point; to: Point; life: number }[]
  // Extensions internal to the simulation, saved alongside each site.
  local: Record<string, number | string | boolean>
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const actor = (s: Road): Point => (s.driving ? s.car : s.hero)
export function note(s: Road, line: string) {
  if (s.log.at(-1) !== line) s.log.push(line)
  if (s.log.length > 40) s.log.shift()
}
