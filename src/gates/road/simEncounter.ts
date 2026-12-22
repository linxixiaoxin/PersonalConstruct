import { actor, note, radio, type Road, type Point, type Unit } from './types.ts'
import { bearing, dist, limit, offset, segmentDistance, turn } from './simGeometry.ts'
import { walk, safe, line, visible, shotClear, impactPoint, n, copy } from './simMotion.ts'
import { threatened, conscious } from './simSkills.ts'

export function warn(s: Road, id: string, text: string, stop = false) {
  if (s.flags[id]) return
  s.flags[id] = true
  s.slow = Math.max(1.35, s.slow)
  if (stop) {
    s.paused = true
    s.speed = 1
  }
  note(s, text)
}
function damage(s: Road, loss: number) {
  if (n(s, 'shield') > 0 || n(s, 'evade') > 0 || s.hero.hp <= 0) return
  if (n(s, 'fate') > 0) {
    s.local.fate = 0
    s.local.evade = 0.8
    s.local.rollAngle = s.hero.angle + Math.PI / 2
    note(s, '预判兑现，已闪开这次袭击。')
    return
  }
  s.hero.hp = Math.max(0, s.hero.hp - loss)
  s.local.impact = 0.22
  if (s.hero.hp > 0 && s.hero.hp < 22) warn(s, 'critical', '重伤！趁现在包扎或转移。', s.speed > 1)
}
const tracer = (s: Road, a: Point, b: Point) => s.shots.push({ from: copy(a), to: copy(b), life: 0.16 })
// The HUD reads these timestamps in simulation time. No animation clock runs during a tactical pause.
function feedback(s:Road, kind:'warning'|'deflect'|'dodge', message:string){
  const key=kind+'At'
  if(s.local[kind+'Text']===message && typeof s.local[key]==='number' && s.time-n(s,key)<.35)return
  s.local[key]=s.time
  s.local[kind+'Text']=message
}
function hit(s: Road, amount: number, ally=false) {
  const f = s.foe
  const dealt=Math.min(amount,f.hp)
  f.hp -= dealt
  s.local.hit = 0.25
  Object.assign(s.local,{hitAt:s.time,hitX:f.x,hitY:f.y,hitAmount:dealt,hitFinal:f.hp===0,hitAssist:ally})
  if (f.hp <= 0) {
    s.local.windup=0
    s.flags.defended = true
    note(s, '袭击者倒下了。附近暂时安静。')
  }
}
export const fireRange=21
export function assisted(s:Road, aim?:Point|null) {
  if(s.driving || !threatened(s) || dist(s.hero,s.foe)>fireRange)return false
  return !aim || dist(aim,s.foe)<1.35 ||
    Math.abs(turn(bearing(s.hero,aim)-bearing(s.hero,s.foe)))<.19
}
export const inFireLane=(s:Road,end:Point)=>
  conscious(s)&&segmentDistance(s.hero,end,s.ally)<.75

export function fire(s: Road, target?: Point, manual = false) {
  if (s.driving) return '先停车下车再开火。'
  if (s.cooldowns.fire > 0) return '射击还在冷却。'
  const h = s.hero, f = s.foe
  const known = threatened(s)
  if (!target && !known) {
    feedback(s,'warning','未发现目标')
    return '没有看见可瞄准的目标。'
  }
  const aim = target ?? f
  const lock=assisted(s,aim)
  const beyond=known && dist(h,f)>fireRange && dist(f,aim)<1.35
  const intended=lock?f:offset(h,bearing(h,aim), Math.min(fireRange,dist(h,aim)))
  const end=impactPoint(s,h,intended)
  const blocked=dist(end,intended)>.01
  if (!manual && (!lock || !shotClear(s,h,f))){
    feedback(s,'warning',beyond?'射程外':lock?'掩体阻挡':'目标已脱离')
    return beyond?'目标在 21 米射程外。':'目标丢失或被掩体遮挡。'
  }
  if (inFireLane(s,end)) {
    feedback(s,'warning','同伴经过 · 停火')
    if (manual && !s.flags.warningShot) note(s, '同伴经过射线，已暂缓开火。')
    s.flags.warningShot = true
    return '同伴经过射线，已暂缓开火。'
  }
  s.flags.warningShot = false
  s.local.hidden = 0
  s.local.firedAt=s.time
  h.angle = bearing(h, end)
  s.cooldowns.fire = 0.42
  tracer(s, h, end)
  if (lock && shotClear(s,h,f)) {
    delete s.local.warningAt
    hit(s, dist(h, f) < 7 ? 36 : 26)
  } else if(blocked||beyond) {
    feedback(s,'warning',blocked?'掩体阻挡':'射程外')
    if(!s.flags.blockedShot && known){
      s.flags.blockedShot=true
      note(s,blocked?'掩体挡住了射线，试试绕到侧面。':'目标在 21 米射程外。')
    }
  } else if (known) feedback(s,'warning','未命中')
  return ''
}
export function requestAid(s: Road) {
  const b = s.ally
  if (!conscious(s)) return '附近没有能听到请求的同伴。'
  s.cooldowns.help = 8
  // Some people guard the player. Others prefer a safe route or will first finish an urgent repair.
  const unwilling =
    n(s, 'bond') < 0 ||
    (s.site === 1 && !s.flags.talked) ||
    (s.site === 0 && s.flags.signalHeard && !s.flags.talked)
  if (unwilling || b.hp < 25 || (s.storm > 0.2 && !safe(s, b))) {
    return b.name + '摇摇头，「现在不行，你得先找个掩体。」'
  }
  s.flags.help = true
  s.local.escort = 13
  note(s, b.name + '靠到你身旁，「我盯着路口。你先走。」')
  return ''
}
function allyTurn(s: Road, dt: number) {
  const b = s.ally,
    p = actor(s),
    f = s.foe
  if (b.hp <= 0) return
  const around = conscious(s)
  const c = s.car
  if (s.flags.stored && !c.gone && dist(c, b) < 10 && (b.hp < 85 || s.time >= 14)) {
    s.flags.stored = false
    b.hp = Math.min(100, b.hp + 16)
    if (around) note(s, b.name + '取用了车内的公共饮水。')
  }
  if (
    s.flags.keys &&
    s.flags.signalHeard &&
    !s.flags.talked &&
    !s.driving &&
    !c.gone &&
    c.fuel > 12 &&
    c.health > 0 &&
    s.time < 78 &&
    !s.flags.help
  ) {
    if (dist(c, b) > 2.8 || !line(s,c, b)) {
      walk(s,b, c, 3 * dt, 2.6)
      return
    }
    s.flags.keys = false
    s.flags.departed = true
    c.gone = true
    c.fuel -= 8
    c.cruise = false
    c.velocity = 0
    s.local.keeper = 'ally'
    if (around) warn(s, 'sawDeparture', b.name + '开车循着呼号离开了，可到维修间电台呼叫她。')
    Object.assign(b, { x: 1, y: 185, moving: false })
  }
  if (s.flags.departed) return
  if (s.site === 0 && s.time >= 80 && !s.cleared) {
    walk(s,b, { x: 14.8, y: 97 }, 3.7 * dt, 0.6)
  } else if (n(s, 'escort') > 0) {
    if (f.hp > 0 && dist(b, f) < 16 && shotClear(s,b, f)) {
      b.angle = bearing(b, f)
      if (!s.cooldowns.guard) {
        if (around && threatened(s)) {tracer(s, b, f);s.local.allyFiredAt=s.time}
        s.cooldowns.guard = 1.8
        if (threatened(s)) hit(s, 14, around)
        else f.hp = Math.max(0, f.hp - 14)
      }
    } else if (dist(b, p) > 4) walk(s,b, { x: p.x - 2, y: p.y - 1 }, 3.8 * dt, 0.5)
  } else if (s.site === 0 && s.time > 17 && !s.flags.radio) {
    if (walk(s,b, radio, 2.15 * dt, 1.5) === 'done') {
      b.angle = bearing(b, radio)
      if (around) warn(s, 'radioWork', b.name + '蹲下身，开始焊接电台线圈。')
      s.local.repair = n(s, 'repair') + dt
      if (n(s, 'repair') >= 18 && s.flags.power && !s.flags.cut) {
        s.flags.radio = true
        if (around) note(s, '电台亮了。' + b.name + '把手套紧紧攥在掌心。')
      }
    }
  } else if (s.site === 0 && s.flags.radio && s.time > 46) {
    if (!s.flags.signalHeard) {
      s.flags.signalHeard = true
      if (around) warn(s, 'echo', b.name + '听见北方的呼号，拎起背包走向门口。', s.speed > 1)
    }
    const target = s.flags.talked ? { x: 10.7, y: 98 } : { x: 2, y: 116 }
    walk(s,b, target, 2.05 * dt, 1)
  } else if (around && dist(p, b) < 6) {
    b.angle = bearing(b, p)
    if (!s.flags.greeted) {
      s.flags.greeted = true
      note(
        s,
        b.name +
          (s.site === 0
            ? (s.driving ? '敲了三下车窗。' : '举起了手里的短波天线。') +
              '「电台里有人在叫我。能帮我听听吗？」'
            : '挥了挥手，示意你去维修间。'),
      )
    }
  } else {
    // Return to the work site by the west door after a patrol.
    const target = s.site === 0 ? { x: 8.2, y: 92 } : { x: 12.3, y: 98 }
    if (dist(b, target) > 1.5) walk(s,b, target, 1.7 * dt, 0.9)
  }
}
function interrupt(s:Road, reason=''){
  if(n(s,'windup')<=0)return
  s.local.windup=0
  s.cooldowns.enemy=1.35
  if(reason)feedback(s,'deflect',reason)
}
function resolveAim(s:Road,p:Point,dt:number){
  const f=s.foe
  const aim={x:n(s,'aimX'),y:n(s,'aimY')}
  f.angle=bearing(f,aim)
  if(!shotClear(s,f,p) || !shotClear(s,f,aim)){
    interrupt(s,'掩体挡住了枪线')
    return
  }
  // Fast evasive moves break the attack early. A normal sidestep can make the fixed shot miss.
  if(n(s,'evade')>0){
    interrupt(s,'')
    feedback(s,'dodge','闪避成功')
    return
  }
  s.local.windup=Math.max(0,n(s,'windup')-dt)
  if(s.local.windup>0)return
  s.cooldowns.enemy=2.65
  s.local.foeFiredAt=s.time
  tracer(s,f,aim)
  const heldLane=segmentDistance(f,aim,p)<(s.driving?1.45:.78)
  if(!heldLane){
    feedback(s,'deflect','躲过射击')
    return
  }
  const old=s.driving?s.car.health:s.hero.hp
  if(s.driving)s.car.health=Math.max(0,old-(n(s,'reinforced')>0?1:2))
  else damage(s, 3.2)
  const loss=old-(s.driving?s.car.health:s.hero.hp)
  if(loss>0){
    Object.assign(s.local,{
      hurtAt:s.time,hurtAngle:bearing(p,f),hurtAmount:Math.round(loss*10)/10,hurtCar:s.driving,impact:.22
    })
    warn(s,'ambush','袭击者开火！移到墙后可挡住射线。')
  }else feedback(s,'deflect',n(s,'evade')>0?'预判闪避':'护盾吸收')
}
function enemyTurn(s: Road, dt: number) {
  const f = s.foe,
    p = actor(s)
  if (f.hp <= 0 || n(s, 'stun') > 0 || s.storm > .28) {
    interrupt(s)
    return
  }
  const seen = threatened(s)
  const range = dist(p, f)
  if (seen && range < 20) warn(s, 'spotted', '看见路匪了。可手动射击、躲到掩体后面或离开。', s.speed > 1)
  if (s.paused || s.time < 12) return
  if (n(s,'lure')>0 || n(s,'hidden')>0) {
    interrupt(s)
    walk(s,f,{x:-5,y:88},3.6*dt,1.4)
    return
  }
  if (!seen)interrupt(s,!line(s,f,p)?'已脱离枪线':'')
  if (range > 33) return
  if (!line(s,f, p)) {
    // The raider cannot track the player through walls.
    if (n(s, 'pursuit') > 0) walk(s,f, { x: n(s, 'lastX'), y: n(s, 'lastY') }, 1.8 * dt, 0.6)
    return
  }
  s.local.lastX = p.x
  s.local.lastY = p.y
  s.local.pursuit = 4
  if(n(s,'windup')>0){
    resolveAim(s,p,dt)
    return
  }
  f.angle = bearing(f, p)
  if (range > 11) walk(s,f, p, 1.5 * dt, 7)
  else if (!shotClear(s,f, p)) walk(s,f, p, 1.5 * dt, 1.6)
  else if (seen && !s.cooldowns.enemy) {
    const duration=range<6.5?.85:1.15
    Object.assign(s.local,{aimX:p.x,aimY:p.y,windup:duration,windupMax:duration,attackAt:s.time})
    if(!s.flags.inSights && (s.speed>1||(!s.driving&&range<6.5))){
      warn(s,'inSights','枪口已对准你！可以安排闪避、开火或转入掩体。',true)
    }
  }
}

export function think(s: Road, dt: number) {
  if(n(s,'evade')>0 && n(s,'dodgeLeft')<=0)feedback(s,'dodge','闪避')
  s.local.dodgeLeft=n(s,'evade')
  allyTurn(s, dt)
  enemyTurn(s, dt * (n(s, 'timeWarp') > 0 ? 0.33 : 1))
}
function weatherDamage(s: Road, u: Unit, dt: number) {
  if (u.hp <= 0 || safe(s, u)) return
  if (u === s.hero) {
    if (n(s, 'windbreak') > 0 || n(s, 'shield') > 0) return
    if (s.driving) s.car.health = Math.max(0, s.car.health - dt * 2)
    damage(s, dt * 5.4)
  } else if (u === s.ally && n(s, 'allyShield') <= 0) {
    u.hp = Math.max(0, u.hp - dt * 5.4)
    if (!u.hp && visible(s, u)) note(s, s.ally.name + '倒在风沙里。')
  }
}
export function weather(s: Road, dt: number) {
  if (s.site !== 0 || s.cleared) {
    s.storm = 0
    return
  }
  const left = s.stormStart - s.time
  s.storm = limit(Math.min(-left, s.stormEnd - s.time) / 3, 0, 1)
  if (left <= 25 && left > 0) warn(s, 'gust', '风墙正在靠近。维修间有顶棚，向北 170 米外是高地。')
  if (left <= 5 && left > 0 && !safe(s, actor(s)))
    warn(s, 'lastCall', '风墙近在眼前！进入维修间、用滤芯搭棚或驶向北侧高地。', s.speed > 1)
  if (s.storm > 0) {
    weatherDamage(s, s.hero, dt * s.storm)
    weatherDamage(s, s.ally, dt * s.storm)
  }
  if (s.hero.hp > 0 && s.time + 1e-8 >= s.stormEnd) {
    s.storm = 0
    s.cleared = true
    s.speed = 1
    note(s, '风停了。你活了下来，可以继续探索和经营据点。')
  }
}
