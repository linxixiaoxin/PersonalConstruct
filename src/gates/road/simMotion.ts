import { actor, garage, note, type Block, type Road, type Point, type Unit, type Input } from './types.ts'
import { surface, terrain } from './terrain.ts'
import { advanceCar } from './simDrive.ts'
import {
  offset,
  bearing,
  dist,
  pushOut,
  clampPosition,
  entry,
  detour,
  type Barrier,
} from './simGeometry.ts'

export const n = (s: Road, key: string) => Number(s.local[key]) || 0
export const copy = (p: Point) => ({ x: p.x, y: p.y })
function geometry(blocks: Block[]){
 const solids=blocks.map(b=>({x:b.x,y:b.y,rx:b.w/2,ry:b.h/2}))
 return {
   solids,
   walls:solids.filter((_,i)=>blocks[i].kind==='wall'||blocks[i].kind==='wreck'),
   cover:solids.filter((_,i)=>blocks[i].kind!=='gap'),
 }
}
const collisionMaps=new WeakMap<Block[], ReturnType<typeof geometry>>()
function collisions(s: Road){
 const {blocks}=terrain(s)
 let map=collisionMaps.get(blocks)
 if(!map){map=geometry(blocks);collisionMaps.set(blocks,map)}
 return map
}
export const line = (s: Road,a: Point, b: Point) => !collisions(s).walls.some((w) => entry(a, b, w) <= 1)
export function visible(s: Road, p: Point) {
  const pos = actor(s)
  const reach = (s.driving ? 33 : 23) * (1 - s.storm * 0.66)
  return dist(pos, p) <= reach && line(s,pos, p)
}
export function inside(p: Point) {
  return Math.abs(p.x - garage.x) < garage.w / 2 - 0.2 && Math.abs(p.y - garage.y) < garage.h / 2 - 0.2
}
export function safe(s: Road, p: Point) {
  return (
    p.y > 170 ||
    inside(p) ||
    (s.flags.shelter && dist(p, { x: n(s, 'tentX'), y: n(s, 'tentY') }) < 3.2) ||
    false
  )
}
export const sheltered = (s: Road) => safe(s, actor(s)) || n(s, 'shield') > 0 || n(s, 'windbreak') > 0
const radius=.36
export function stepUnit(s:Road,u: Unit, angle: number, metres: number) {
  const {solids}=collisions(s)
  const p=copy(u)
  const ground=surface(s,u)
  const pace=ground==='ice'?.9:ground==='sand'?.86:1
  // Substep long movement (e.g., a dodge) so a single frame cannot cross a wall.
  const distance=Math.min(Math.max(metres,0)*pace,240)
  const steps=Math.max(1,Math.ceil(distance/.25))
  const dx=distance/steps*Math.sin(angle),dy=distance/steps*Math.cos(angle)
  for(let i=0;i<steps;i++){
    p.x+=dx
    p.y+=dy
    for(let pass=0;pass<3;pass++){
      clampPosition(p)
      let blocked=false
      for(const w of solids)if(pushOut(p,radius,w))blocked=true
      if(!blocked)break
    }
  }
  clampPosition(p)
  u.moving = dist(u, p) > 1e-5
  u.angle = angle
  u.x = p.x
  u.y = p.y
}
// Characters slide around rounded corners. Navigation uses square clearances,
// so a character resting against one may need a short step out first.
function navPoint(point: Point,solids:Barrier[]) {
  const p = copy(point)
  clampPosition(p)
  for(let pass=0;pass<3;pass++){
    let changed=false
    for (const w of solids) {
      const dx = p.x - w.x,dy = p.y - w.y
      const rx = w.rx+radius-.004-Math.abs(dx), ry=w.ry+radius-.004-Math.abs(dy)
      if(rx<0||ry<0)continue
      if(rx<ry)p.x+=(dx<0?-1:1)*(rx+.04)
      else p.y+=(dy<0?-1:1)*(ry+.04)
      clampPosition(p)
      changed=true
    }
    if(!changed)break
  }
  return p
}
export function walk(s:Road,u: Unit, to: Point, metres: number, range = 0.15): 'done' | 'moving' | 'blocked' {
  if (dist(u, to) <= range && line(s,u, to)) return 'done'
  const {solids}=collisions(s)
  const p = navPoint(to,solids), escape=navPoint(u,solids)
  const target = escape.x === u.x && escape.y === u.y ? detour(u, p, solids, radius) : escape
  if (!target) return 'blocked'
  stepUnit(s,u,bearing(u, target),Math.min(metres,dist(u,target)))
  if (dist(u, p) < 0.03 || (dist(u, to) <= range && line(s,u,to))) return 'done'
  return u.moving ? 'moving' : 'blocked'
}
export function findCover(s:Road){
 const danger=s.foe.hp>0&&visible(s,s.foe)?s.foe:null
 const {solids,cover}=collisions(s)
 const choices:Point[]=[{x:16,y:97},{x:12,y:96},{x:20,y:96}]
 for(const w of cover){
  for(const d of [-1,1]){
   choices.push({x:w.x+d*(w.rx+.72),y:w.y},{x:w.x,y:w.y+d*(w.ry+.72)})
  }
 }
 const sorted=choices.filter(p=>dist(s.hero,p)<20&&(!danger||!shotClear(s,danger,p)))
   .sort((a,b)=>dist(s.hero,a)-dist(s.hero,b))
 return sorted.find(p=>dist(p,navPoint(p,solids))<.01&&detour(navPoint(s.hero,solids),p,solids,radius))??copy(garage)
}
export function shotClear(s:Road,a:Point,b:Point){
 return !collisions(s).cover.some(w=>entry(a,b,w)<1)
}
export function impactPoint(s:Road,a:Point,b:Point){
 let t=1
 for(const box of collisions(s).cover)t=Math.min(t,entry(a,b,box))
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
}
export function switchRide(s:Road){
 const c=s.car,h=s.hero
 if(c.gone)return '车已不在这里。'
 if(s.driving){
  const {solids}=collisions(s)
  // Prefer the station side. Disallow stepping through walls or off the edge.
  const candidates=[Math.PI/2,-Math.PI/2,Math.PI,0].map(a=>offset(c,c.angle+a,a===0||a===Math.PI?3.4:1.8))
  const exit=candidates.find(p=>{
   const limited=copy(p)
   clampPosition(limited,radius)
   return !dist(p,limited)&&!solids.some(w=>entry(c,p,w,.4)<=1)
  })
  if(!exit)return '车门受阻，先移开车辆。'
  Object.assign(h,exit,{angle:c.angle,moving:false})
  c.velocity=0
  c.cruise=false
  s.driving=false
  s.local.slip=0
  s.local.steer=0
  s.local.braking=false
  s.local.reverseHold=0
  note(s,'已下车。靠近车辆可以再次上车。')
 }else{
  if(dist(h,c)>3.8||!line(s,h,c)||collisions(s).solids.some(w=>entry(h,c,w,.15)<=1))return '请先靠近车辆。'
  s.driving=true
  Object.assign(h,copy(c),{angle:c.angle,moving:false})
  note(s,'上车。开启巡航或手动驾驶。')
 }
 return ''
}
export function drive(s:Road,input:Input,dt:number){
 advanceCar(s,input,dt,collisions(s).solids)
}
