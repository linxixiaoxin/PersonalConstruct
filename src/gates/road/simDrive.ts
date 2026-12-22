import { type Input, type Point, type Road, note } from './types.ts'
import { roadX, surface, terrain } from './terrain.ts'
import { approach, bearing, clampPosition, dist, limit, pushOut, turn, type Barrier } from './simGeometry.ts'

// Steering is in radians. Forward and lateral velocities are in metres/second
// in the vehicle frame; only ground position and yaw use world coordinates.
const wheelbase=2.87
const maxSteer=.59
const surfaces={
  asphalt:{name:'柏油路',drive:6.5,brake:13.4,grip:11.8,drag:1.45,max:22,cost:.078},
  gravel:{name:'碎石路',drive:4.9,brake:8.2,grip:6.8,drag:2.7,max:14,cost:.105},
  sand:{name:'沙地',drive:3.8,brake:7.3,grip:5.3,drag:3.9,max:10,cost:.129},
  ice:{name:'冰面',drive:3.3,brake:4.1,grip:3.1,drag:.54,max:16,cost:.081},
}
const smooth=(fraction:number)=>{
  const t=limit(fraction,0,1)
  return t*t*(3-2*t)
}

// Keep right around the barricade. On the broken bridge hold the western
// bank until the entire rear of the caravan has cleared the gap.
function lane(s:Road,y:number,north:boolean){
  const map=terrain(s)
  const track=roadX(map.route,y)
  let x=track+(north?1.6:2.85)
  if(north)return x
  if(s.site===2&&s.flags.broken&&y>43&&y<57)x=Math.min(x,-15.7)
  if(y>=62)x+=(6.5-x)*smooth((y-62)/18)
  return x
}
const station={x:6.5,y:84}
const ridge={x:1.6,y:186}
function cruise(s:Road,grip:number,brake:number){
  const c=s.car,north=s.flags.parked||c.y>85
  const finish=north?ridge:station
  const left=dist(c,finish)
  const lookahead=limit(4.4+Math.max(0,c.velocity)*.4,4.4,10.7)
  const y=Math.min(finish.y,c.y+lookahead)
  const target={x:lane(s,y,north),y}
  const angle=turn(bearing(c,target)-c.angle)
  // Pure pursuit: the arc through the target has radius L / (2 sin delta).
  const curve=2*Math.sin(angle)/Math.max(.6,dist(c,target))
  const steer=limit(Math.atan(wheelbase*curve),-maxSteer,maxSteer)
  let speed=Math.min(15.6,Math.sqrt(2*Math.min(7.5,brake*.83)*left))
  if(north&&c.y<89)speed=Math.min(speed,6.5)
  // Slow in advance of bends rather than simply aiming into the bend at top speed.
  for(const ahead of [0,5,10,15,20]){
    const y=c.y+ahead
    if(y>finish.y)break
    const a=lane(s,y-5,north), b=lane(s,y,north), d=lane(s,y+5,north)
    const k=Math.abs(d-2*b+a)/25/(1+((d-a)/10)**2)**1.5
    const maxSquared=grip*.78/Math.max(.001,k)
    speed=Math.min(speed,Math.sqrt(maxSquared+2*Math.max(0,ahead-3)*brake*.7))
  }
  if(Math.abs(angle)>.7)speed=Math.min(4,speed)
  if((left<.35&&c.velocity<3)||c.y>=finish.y){
    c.cruise=false
    c.velocity=0
    s.flags.parked=true
    s.local.slip=0
    s.local.steer=0
    speed=0
    note(s,north?'抵达北侧高地，已脱离沙暴。':'已停靠。下车探索，或再开巡航向北撤离。')
  }
  return {speed,steer}
}

// Five overlapping discs approximate a 4.8 m × 2.1 m capsule. Resolve the
// largest contact first, including at inner corners and the map boundary.
function contact(c:Road['car'],boxes:Barrier[],sx:number,sy:number){
  let depth=0,nx=0,ny=0
  for(const d of [-1.35,-.675,0,.675,1.35]){
    const x=c.x+sx*d,y=c.y+sy*d,p={x,y}
    const test=()=>{
      const dx=p.x-x,dy=p.y-y
      const length=Math.hypot(dx,dy)
      if(length>depth){depth=length;nx=dx;ny=dy}
      p.x=x;p.y=y
    }
    clampPosition(p,1.05)
    if(p.x!==x||p.y!==y)test()
    for(const w of boxes)if(pushOut(p,1.05,w))test()
  }
  if(depth<1e-7)return
  c.x+=nx
  c.y+=ny
  return {x:nx/depth,y:ny/depth}
}
function move(s:Road,dt:number,boxes:Barrier[]){
  const c=s.car
  const sx=Math.sin(c.angle),sy=Math.cos(c.angle)
  const sideways=Number(s.local.slip)
  let vx=c.velocity*sx+sideways*sy,vy=c.velocity*sy-sideways*sx
  const before={x:c.x,y:c.y}
  c.x+=dt*vx
  c.y+=dt*vy
  let impact=0
  for(let pass=0;pass<4;pass++){
    const normal=contact(c,boxes,sx,sy)
    if(!normal)break
    const incoming=-(normal.x*vx+normal.y*vy)
    if(incoming<=0)continue
    impact=Math.max(impact,incoming)
    // Keep tangential velocity on a scrape; a direct hit rebounds slightly.
    const impulse=incoming*(incoming>3?1.1:1)
    vx+=normal.x*impulse
    vy+=normal.y*impulse
  }
  if(impact>0){
    c.velocity=vx*sx+vy*sy
    s.local.slip=limit(vx*sy-vy*sx,-6,6)
    c.cruise=false
    if(impact>2.2&&!(s.cooldowns.crash>0)){
      const loss=Math.ceil((impact*.46+impact*impact*.046)*(c.armor?.54:1))
      c.health=Math.max(0,c.health-loss)
      s.cooldowns.crash=.85
      s.local.impact=.36
      note(s,'碰撞，车况 −'+loss+'。刹停后可倒车转向。')
    }
  }
  return dist(before,c)
}

export function advanceCar(s:Road,input:Input,dt:number,boxes:Barrier[]){
  const c=s.car,l=s.local
  if(input.brake||Math.abs(input.x)>.08||Math.abs(input.y)>.08){
    if(c.cruise)note(s,'已手动接管。按住后退键会先刹车，再倒车。')
    c.cruise=false
  }
  const ground=surface(s,c)
  const road=surfaces[ground]
  const boost=c.tires&&ground!=='asphalt'?1.45:1
  const grip=road.grip*boost
  const brakes=road.brake*boost
  const can=c.fuel>0&&c.health>0
  const speed=Math.abs(c.velocity)
  let steer=0,braking=false
  if(!can||input.brake){
    braking=true
    c.cruise=false
    c.velocity=approach(c.velocity,0,brakes*dt)
  }else if(c.cruise){
    const course=cruise(s,grip,brakes)
    braking=c.velocity>course.speed+.3
    c.velocity=approach(c.velocity,course.speed,(c.velocity>course.speed?brakes:road.drive)*dt)
    steer=course.steer
  }else{
    const throttle=limit(input.y,-1,1)
    if(c.velocity*throttle<0){
      braking=true
      c.velocity=approach(c.velocity,0,brakes*dt)
      if(c.velocity===0)l.reverseHold=.14
    }else if(Number(l.reverseHold)>0){
      l.reverseHold=Math.max(0,Number(l.reverseHold)-dt)
    }else if(Math.abs(throttle)>.03){
      const max=throttle<0?Math.min(8,road.max*.55):road.max
      c.velocity=approach(c.velocity,throttle*max,road.drive*dt)
    }else c.velocity=approach(c.velocity,0,dt*(road.drag+speed*.04))
  }
  // Manual steering remains available while braking or coasting to a halt.
  // Wheel lock decreases at speed to make tiny keyboard corrections possible.
  if(!c.cruise)steer=limit(input.x,-1,1)*maxSteer/(1+.009*speed*speed)
  const slew=c.cruise?2.35:1.14+1.95/(1+.022*speed*speed)
  const wheel=l.steer=approach(Number(l.steer)||0,steer,dt*slew)
  const yaw=limit(c.velocity*Math.tan(wheel)/wheelbase,-1.37,1.37)*dt
  c.angle=turn(c.angle+yaw)
  // Rotate the previous linear momentum into the new chassis frame. Friction
  // cancels only the lateral speed that the available tyre grip can remove.
  const inertia=(Number(l.slip)||0)*Math.cos(yaw)-c.velocity*Math.sin(yaw)
  const slip=approach(inertia,0,grip*dt*(braking?.66:1))
  l.slip=limit(slip,-6,6)
  l.braking=braking
  l.surface=road.name
  if(Math.abs(l.slip)>1.6&&!s.flags.skid){
    s.flags.skid=true
    note(s,road.name+'打滑，松开油门，缓慢回正方向。')
  }
  const metres=move(s,dt,boxes)
  c.fuel=Math.max(0,c.fuel-metres*road.cost)
  Object.assign(s.hero,{x:c.x,y:c.y,angle:c.angle,moving:Math.abs(c.velocity)>.2})
  const hazard=terrain(s).hazard
  if(!s.flags.barrier&&c.y<hazard.y&&dist(c,hazard)<31){
    s.flags.barrier=true
    s.slow=1.2
    note(s,'前方路障！沿弯道右侧通行。')
  }
  if(s.site===2&&s.flags.broken&&c.y>10&&c.y<51&&!s.flags.iceWarning){
    s.flags.iceWarning=true
    note(s,'前方冰面断裂，沿西岸公路绕行。')
  }
  if(c.y>=76&&c.y<=98&&!s.flags.arrived){
    s.flags.arrived=true
    note(s,s.site===0?'路右是废弃加油站，维修间有顶棚。':'前方是沿线据点，可停车探索。')
  }
  if(!can&&!s.flags.disabled){
    s.flags.disabled=true
    note(s,c.fuel<=0?'燃油耗尽，下车寻找补给。':'车辆故障，下车后使用修理包。')
  }
  if(can)s.flags.disabled=false
}
