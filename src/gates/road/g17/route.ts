import type { Point } from '../types.ts'
import { limit } from '../simGeometry.ts'

// One metre per world unit. A fixed northing keeps backtracking, parking and
// ground picks independent of the render chunks and their lifetimes.
export const north = 4000
export const chunkLength = 160
export const chunkOf = (y: number) => Math.floor(y / chunkLength)
export type Place = Point & {
  id: number
  name: string
  color: number
  sign: string
  w: number
  d: number
  ledger: string
  record: string
  side: number
  checkpoint: Point
}
function place(
  id: number,
  name: string,
  x: number,
  y: number,
  side: number,
  w: number,
  d: number,
  color: number,
  sign: string,
  ledger: string,
  record: string,
): Place {
  return {
    id,
    name,
    x: x + side * 25,
    y,
    side,
    w,
    d,
    color,
    sign,
    ledger,
    record,
    checkpoint: { x: x + side * 9, y: y - d / 2 - 8 },
  }
}
export const places = [
  place(
    0,
    '红岩加油站',
    0,
    120,
    1,
    14,
    10,
    0xc04c2e,
    '#a53e23',
    '值班簿',
    '最后一班油罐车没有北上。司机把药品寄存在下一站，说冷柜最多还能撑两个小时。',
  ),
  place(
    1,
    '盐湖急救所',
    -94,
    940,
    -1,
    19,
    12,
    0x1b8a87,
    '#12716e',
    '转运单',
    '冷柜里只剩一只空药箱。箱底压着手写的频率，旁边有人画了三道短杠和一道长杠。',
  ),
  place(
    2,
    '冰湖电台',
    66,
    1920,
    1,
    12,
    14,
    0x37669b,
    '#235889',
    '电码纸带',
    '三短一长。对岸每隔六分钟都在重复同一段呼号，信号来自已经封闭的地热井。',
  ),
  place(
    3,
    '地热泵房',
    -64,
    2860,
    -1,
    18,
    15,
    0xc17a29,
    '#98521d',
    '调度表',
    '有人把全部备用电力转到了北岸。调度表上写着「等最后一辆车过桥」。',
  ),
  place(
    4,
    '北岸检票厅',
    30,
    3920,
    1,
    22,
    11,
    0x278065,
    '#166047',
    '通行存根',
    '车队名单的最后一行没有车牌，只写着「留给后来的人」。你把自己的里程记在了空白处。',
  ),
]
const bends = [
  [-60, 0],
  [220, 0],
  [465, 43],
  [830, -94],
  [1060, -94],
  [1380, -12],
  [1560, -44],
  [1800, 66],
  [2040, 66],
  [2270, 121],
  [2520, 22],
  [2740, -64],
  [2980, -64],
  [3270, 30],
  [3490, -32],
  [3800, 30],
  [4160, 30],
]
export function center(y: number) {
  const i = bends.findIndex((b) => b[0] > y)
  if (i <= 0) return i === 0 ? 0 : 30
  const [a, x] = bends[i - 1],
    [b, z] = bends[i],
    t = (y - a) / (b - a)
  return x + (z - x) * t * t * (3 - 2 * t)
}
export function nearest(y: number) {
  return places.reduce((a, b) => (Math.abs(a.y - y) < Math.abs(b.y - y) ? a : b))
}
export function lane(y: number, stop?: Place) {
  const main = center(y) + 2.45
  if (!stop) return main
  const t = limit((95 - Math.abs(y - stop.checkpoint.y)) / 64, 0, 1)
  return main + (stop.checkpoint.x - main) * t * t * (3 - 2 * t)
}
export function roadKind(p: Point) {
  const place = nearest(p.y)
  if (Math.abs(p.x - center(p.y)) < 6.1) return p.y > 1620 && p.y < 1810 ? 'ice' : 'asphalt'
  if (
    Math.abs(p.y - place.checkpoint.y) < 96 &&
    (Math.abs(p.x - lane(p.y, place)) < 4 ||
      (Math.abs(p.y - place.y) < 26 && Math.abs(p.x - place.x) < place.w / 2 + 5))
  )
    return 'gravel'
  return 'sand'
}
export type Box = Point & {
  w: number
  d: number
  height: number
  kind: 'wall' | 'desk' | 'case' | 'pylon' | 'edge' | 'pump' | 'post' | 'pine' | 'rail'
}
export function building(p: Place): Box[] {
  const x = p.x,
    y = p.y,
    half = p.w / 2,
    front = y - p.d / 2
  // The entrance faces south. The opening is 2.2 m wide, enough for a
  // pedestrian but not the camper. These are also the drawn walls.
  const span = (p.w - 2.2) / 2
  const result: Box[] = [
    { x, y: y + p.d / 2, w: p.w, d: 0.36, height: 3.7, kind: 'wall' },
    { x, y: y + 2.25, w: 3.7, d: 1, height: 1.05, kind: 'desk' },
    { x: x - p.side * (half + 2), y: front - 4, w: 0.62, d: 0.62, height: 5.7, kind: 'pylon' },
  ]
  for (const side of [-1, 1]) {
    if (p.id === 0)
      result.push({ x: x + side * 4.1, y: front - 4, w: 1.15, d: 0.95, height: 2, kind: 'pump' })
    result.push({
      x: center(y) + p.side * 12.9 + side * 2.44,
      y: y - 70.88,
      w: 0.21,
      d: 0.21,
      height: 4.4,
      kind: 'post',
    })
    result.push(
      { x: x + side * half, y, w: 0.36, d: p.d, height: 3.7, kind: 'wall' },
      { x: x + side * (1.1 + span / 2), y: front, w: span, d: 0.36, height: 3.7, kind: 'wall' },
      { x: x + side * (half - 1.3), y: y + 1, w: 1.5, d: p.d * 0.54, height: 1.35, kind: 'case' },
    )
  }
  return result
}
export function inside(p: Point) {
  const station = nearest(p.y)
  return Math.abs(p.x - station.x) < station.w / 2 && Math.abs(p.y - station.y) < station.d / 2
    ? station
    : undefined
}
export const verge = 48
export const walls: Box[] = places.flatMap(building)
for (let y = -20; y <= north + 20; y += 4) {
  if (y % 32 === 0) walls.push({ x: center(y) - 42, y, w: 0.32, d: 0.32, height: 9.8, kind: 'post' })
  for (const side of [-1, 1])
    walls.push({ x: center(y) + side * (verge + 3), y, w: 6, d: 4.1, height: 2, kind: 'edge' })
  if (y >= 1620 && y < 1810) {
    for (const side of [-1, 1])
      walls.push({ x: center(y + 2) + side * 9, y: y + 2, w: 0.46, d: 4.1, height: 1, kind: 'rail' })
  } else if ([2, 4].includes(nearest(y).id) && Math.abs(nearest(y).y - y) > 109) {
    const side = y % 8 === 0 ? 1 : -1
    walls.push({
      x: center(y) + side * (22 + 10 * (1 + Math.cos(y * 41))),
      y,
      w: 0.42,
      d: 0.42,
      height: 6,
      kind: 'pine',
    })
  }
}
for (const y of [-20, north + 20]) walls.push({ x: center(y), y, w: 110, d: 1, height: 2, kind: 'edge' })
export const metres = (n: number) =>
  Math.abs(n) < 1000 ? Math.round(Math.abs(n)) + ' m' : (Math.abs(n) / 1000).toFixed(2) + ' km'
export function nearbyChunks(y: number) {
  const focus = chunkOf(y)
  const window: number[] = []
  for (let i = focus - 2; i <= focus + 2; i++) window.push(i)
  return window
}
