/** Ground-plane coordinates in metres. Positive bearings turn right from north. */
type XY = { x: number; y: number }
export type Barrier = XY & { rx: number; ry: number }
export const limit = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
export const dist = (a: XY, b: XY) => Math.hypot(b.x - a.x, b.y - a.y)
export const bearing = (a: XY, b: XY) => Math.atan2(b.x - a.x, b.y - a.y)
export const turn = (n: number) => Math.atan2(Math.sin(n), Math.cos(n))
export const offset = (a: XY, yaw: number, length: number) => ({
  x: a.x + length * Math.sin(yaw),
  y: a.y + length * Math.cos(yaw),
})
export function approach(value: number, target: number, dt: number) {
  return value + limit(target - value, -dt, dt)
}

/** Segment vs rectangle, returning the entry fraction, or Infinity for a miss. */
export function entry(a: XY, b: XY, obstacle: Barrier, clearance = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const x = obstacle.x - a.x,
    y = obstacle.y - a.y
  const rx = obstacle.rx + clearance,
    ry = obstacle.ry + clearance
  let near = 0,
    far = 1
  if (Math.abs(dx) < 1e-8) {
    if (Math.abs(x) > rx) return Infinity
  } else {
    const t = x / dx,
      delta = rx / Math.abs(dx)
    near = Math.max(near, t - delta)
    far = Math.min(far, t + delta)
  }
  if (Math.abs(dy) < 1e-8) {
    if (Math.abs(y) > ry) return Infinity
  } else {
    const t = y / dy,
      delta = ry / Math.abs(dy)
    near = Math.max(near, t - delta)
    far = Math.min(far, t + delta)
  }
  return near <= far ? near : Infinity
}

export function segmentDistance(from: XY, to: XY, p: XY) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const t = limit(((p.x - from.x) * dx + (p.y - from.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(from.x + dx * t - p.x, from.y + dy * t - p.y)
}

/** Resolve penetration along the contact normal so diagonal movement slides naturally. */
export function pushOut(p: XY, r: number, box: Barrier) {
  const x = p.x - box.x,
    y = p.y - box.y
  if (Math.abs(x) >= box.rx + r || Math.abs(y) >= box.ry + r) return false
  const dx = x - limit(x, -box.rx, box.rx)
  const dy = y - limit(y, -box.ry, box.ry)
  const d = Math.hypot(dx, dy)
  if (d >= r) return false
  if (d > 0) {
    p.x += (dx * (r - d)) / d
    p.y += (dy * (r - d)) / d
  } else if (box.rx - Math.abs(x) < box.ry - Math.abs(y)) {
    p.x = box.x + (x < 0 ? -1 : 1) * (box.rx + r)
  } else {
    p.y = box.y + (y < 0 ? -1 : 1) * (box.ry + r)
  }
  return true
}

// Character centres must stay on playable terrain even when the eastern
// edge of the ice gap extends beyond it.
export function clampPosition(p: XY, margin = 0) {
  p.x = limit(p.x, -36 + margin, 38 - margin)
  p.y = limit(p.y, -28 + margin, 196 - margin)
}
const valid = (p: XY) => p.x >= -36 && p.x <= 38 && p.y >= -28 && p.y <= 196
const open = (a: XY,b: XY,walls: Barrier[],r: number) =>
  !walls.some(w=>entry(a,b,w,r-0.004)<=1)

// Each layout owns an immutable set of obstacles. Cache only the geometry,
// never a unit's route or position. Broken ice has a separate obstacle array.
type Graph={vertices: XY[]; costs: number[][]; radius:number}
const graphs = new WeakMap<Barrier[],Graph>()
function graph(walls: Barrier[],r:number) {
  const cached = graphs.get(walls)
  if (cached?.radius===r) return cached
  const vertices: XY[] = []
  for(const w of walls) for(const dx of [-1,1]) for(const dy of [-1,1]){
    const p = {x:w.x+dx*(w.rx+r+.09),y:w.y+dy*(w.ry+r+.09)}
    if(valid(p)&&open(p,p,walls,r)) vertices.push(p)
  }
  // At most a few dozen corners per location. Compute the shortest cost
  // between every pair once, then only check the first and last segments.
  const costs = vertices.map(a=>vertices.map(b=>open(a,b,walls,r)?dist(a,b):Infinity))
  for(let k=0;k<vertices.length;k++) for(let i=0;i<vertices.length;i++) {
    const toK=costs[i][k]
    if(!Number.isFinite(toK))continue
    for(let j=0;j<vertices.length;j++) costs[i][j]=Math.min(costs[i][j],toK+costs[k][j])
  }
  const result={vertices,costs,radius:r}
  graphs.set(walls,result)
  return result
}
export function detour(a: XY,b: XY,walls: Barrier[],r:number):XY|undefined {
  if(open(a,b,walls,r))return b
  const {vertices,costs}=graph(walls,r)
  const finish=vertices.map(p=>open(p,b,walls,r)?dist(p,b):Infinity)
  let first:XY|undefined
  let best=Infinity
  for(let i=0;i<vertices.length;i++){
    const v=vertices[i]
    const start=dist(a,v)
    if(start<1e-6||start+dist(v,b)>=best||!open(a,v,walls,r)) continue
    for(let j=0;j<vertices.length;j++){
      const d=start+costs[i][j]+finish[j]
      if(d<best-1e-7){
        best=d
        first=v
      }
    }
  }
  return first
}
