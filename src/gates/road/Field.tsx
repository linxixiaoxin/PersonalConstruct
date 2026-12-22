import { Check, Footprints, Map, MapPin, Navigation, Wrench, Backpack, Compass, Hand } from 'lucide-react'
import { actor, dist, garage, type Road, type Point } from './types'
import { visible, jobSeconds } from './sim'
import { terrain } from './terrain'
import type { Session } from './session'
import './field.css'

type Props = { g:Session }
type Place = Point & { name:string; id:string }
const path = (points: Point[]) => points.map(p=>p.x+','+(-p.y)).join(' ')
function places(s:Road):Place[] {
  const map=terrain(s)
  return [...map.stops,
    {...garage,name:'维修间',id:'base'},
    ...(!s.car.gone&&!s.driving?[{...s.car,name:'停放的房车',id:'van'}]:[])]
}
function target(s:Road):Place|undefined {
  if(s.local.pin==='ground') return {x:Number(s.local.pinX),y:Number(s.local.pinY),id:'ground',name:'标记点'}
  return places(s).find(p=>p.id===s.local.pin)
}
function mark(g:Session,p:Place) {
  const s=g.s
  s.local.pin=p.id
  if(p.id==='ground') {
    s.local.pinX=p.x
    s.local.pinY=p.y
  }
  g.open('')
  if(!s.driving) {
    g.go(p,'前往'+p.name)
    g.toast((s.paused?'已编排 · ':'正在前往 · ')+p.name)
  } else g.toast('已标记'+p.name+' · 手动驾驶或下车步行前往')
}
function Roads({s}:{s:Road}){
  const t=terrain(s)
  return <>
    {t.branches.map((nodes,i)=>
      <g key={i} fill="none" strokeLinejoin="round" strokeLinecap="round">
        <polyline points={path(nodes)} stroke="#ae8960" strokeWidth="6"/>
        <polyline points={path(nodes)} stroke="#fff1ca" strokeWidth="4.4"/>
      </g>
    )}
    <g fill="none" strokeLinejoin="round">
      <polyline points={path(t.route)} stroke="#fffbe6" strokeWidth={12}/>
      <polyline points={path(t.route)} stroke={s.site===2 && !s.flags.broken?'#477894':'#365057'} strokeWidth={9}/>
      <polyline points={path(t.route)} stroke="#ffcf76" strokeWidth={1} strokeDasharray="4 3"/>
    </g>
    <path d="M0 -87 H25" stroke="#fffcf0" strokeWidth={5}/>
    <rect x="10" y="-103" width="12" height="10" fill="#14776d" stroke="white" strokeWidth="1.4"/>
    {t.blocks.filter(b=>b.kind!=='wall').map((b,i)=><rect key={i} x={b.x-b.w/2} y={-b.y-b.h/2} width={b.w} height={b.h} fill={b.kind==='gap'?'#17628a':b.kind==='barrier'?'#dc5328':'#875c42'}/>)}
    {!s.driving && !s.car.gone && <rect x={s.car.x-1.9} y={-s.car.y-2.9} width={3.8} height={5.8} rx="1" fill="#17434a" stroke="#fff" strokeWidth="1"/>}
  </>
}

export function MapDial({g}:Props) {
  const s=g.s,p=actor(s), c=s.car
  const u=s.driving? 1.26-Math.min(0.52,Math.abs(c.velocity)*0.025) : 2
  const track=target(s)
  const move = s.queue.find(q=>q.id==='move')?.point
  const to = move || track
  const d=to && dist(p,to)
  const angle=(s.driving?c:s.hero).angle
  return <button className="rdRadar" aria-label="公路地图" onClick={()=>g.open('map')}>
    <svg viewBox="-70 -70 140 140">
      <defs><pattern id="rdLines" width="19" height="19" patternUnits="userSpaceOnUse"><path d="M19,0 H0 V19" stroke="#906b4330" fill="none" strokeWidth=".8"/></pattern></defs>
      <rect x="-70" y="-70" width="140" height="140" fill={s.site===2?'#d9edf0':'#eed9ad'}/>
      <g transform={'scale('+u+') translate('+-p.x+' '+p.y+')'}>
        <path d="M-87 -220 Q-28 -121 -37 -94 T-47 55 L-145 55 V-230 M41 -191 Q24 -100 58 -80 T22 65 H155 V-198" fill={s.site===2?'#a3cfda':'#d5b581'}/>
        <Roads s={s}/>
        {terrain(s).stops.map(q=><circle key={q.id} cx={q.x} cy={-q.y} r={4/u} fill={s.flags[q.id]?'#667f6b':'#cf621c'} stroke="#fff" strokeWidth={1.6/u}/>)}
        {s.foe.hp>0&&visible(s,s.foe)&& <circle cx={s.foe.x} cy={-s.foe.y} r={3/u} fill="#bd311c" stroke="#fff" strokeWidth={1/u}/>}
        {s.ally.hp>0&&visible(s,s.ally)&& <circle cx={s.ally.x} cy={-s.ally.y} r={3/u} fill="#167d65" stroke="#fff" strokeWidth={1/u}/>}
      </g>
      <rect x="-70" y="-70" width="140" height="140" fill="url(#rdLines)"/>
      {to && !!d && <g transform={'rotate('+Math.atan2(to.x-p.x,to.y-p.y)*180/Math.PI+')'}>
        <line y2={-Math.min(59,d*u)} stroke="#bf4814" strokeDasharray="3 3" strokeWidth={2}/>
        <circle cy={-Math.min(59,d*u)} r={5} fill="#fff" stroke="#d95116" strokeWidth="2.5"/>
      </g>}
      <path transform={'rotate('+angle*180/Math.PI+')'} d="M0 -11 L8 7 0 4 -8 7Z" fill="#f4802f" stroke="#fff" strokeWidth={2}/>
      <text x="0" y="-51" textAnchor="middle" fontSize="12" fontWeight="900" fill="#172f34" stroke="#fff8dc" strokeWidth="2" paintOrder="stroke">N</text>
    </svg>
    <span><Map size={14}/> 地图　M</span>
  </button>
}

export function FieldMap({g}:Props) {
  const s=g.s,t=terrain(s),p=actor(s),pin=target(s)
  const toPoint=(e:React.MouseEvent<SVGSVGElement>)=>{
    const el=e.currentTarget, m=el.getScreenCTM()
    if(!m) return
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())
    const x=Math.max(-36,Math.min(38,pt.y)), y=Math.max(-28,Math.min(196,pt.x))
    if(t.blocks.some(b=>Math.abs(x-b.x)<b.w/2+0.35&&Math.abs(y-b.y)<b.h/2+0.35)){
      g.toast('该位置无法站立，请选择旁边的空地')
      return
    }
    mark(g,{x,y,id:'ground',name:'标记点'})
  }
  return <section className="rdField">
    <div className="rdFieldHead"><Compass size={17}/><strong>{t.name}</strong><span>已搜寻 {t.stops.filter(q=>s.flags[q.id]).length} / {t.stops.length}</span>
      {pin && <button onClick={()=>{delete s.local.pin; g.invalid()}}>清除标记</button>}
    </div>
    <svg className="rdTerrain" viewBox="-28 -39 224 80" role="img" aria-label={t.name+'实地地图，北向右'} onClick={toPoint}>
      <defs><pattern id="mapGrid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0 H0 V10" stroke="#8963412b" fill="none" strokeWidth=".45"/></pattern></defs>
      <rect x="-28" y="-39" width="224" height="80" fill={s.site===2?'#d8edec':'#f2e3c6'}/>
      <rect x="-28" y="-39" width="224" height="80" fill="url(#mapGrid)"/>
      <g transform="rotate(90)"><Roads s={s}/></g>
      {t.stops.map((q,i)=><g key={q.id} transform={'translate('+q.y+' '+q.x+')'} onClick={e=>{e.stopPropagation(); mark(g,q)}}>
        <circle r="5" stroke="#fffcf0" strokeWidth="1" fill={s.flags[q.id]?'#52766b':'#b6501d'}/>
        <text textAnchor="middle" y={1.95} fontSize="5.5" fontWeight="bold" fill="white">{s.flags[q.id]?'✓':i+1}</text>
      </g>)}
      <text x="183" y="-30" fontSize="5" fill="#134949" fontWeight="bold">N →</text>
      {s.site===2&&s.flags.broken&&<text x="50" y="33" fill="#fff" fontSize="5" transform="rotate(-90 50 33)">冰道已断</text>}
      {pin && <circle cx={pin.y} cy={pin.x} r="6.5" fill="none" stroke="#de621c" strokeWidth="1.3"/>}
      <circle cx={p.y} cy={p.x} r="6.2" fill="#1d78775a"/>
      <path transform={'translate('+p.y+' '+p.x+') rotate('+(s.driving?s.car.angle:s.hero.angle)*180/Math.PI+')'} d="M5 0 -3 -3 -2 0 -3 3Z" fill="#076e67" stroke="white" strokeWidth="1"/>
    </svg>
    <div className="rdPlaces">
      {places(s).map((q,i)=><button key={q.id} onClick={()=>mark(g,q)} aria-pressed={s.local.pin===q.id}>
        {i<2?<i>{s.flags[q.id]?<Check size={13}/>:i+1}</i>:<MapPin size={14}/>}
        <b>{q.name}</b><small>{Math.round(dist(p,q))} m</small>
      </button>)}
    </div>
    <p>{s.driving?'点击地图标记目标。巡航沿主路行驶，驶入支路请手动接管。':'点击地图或地点即可步行前往，按方向键随时接管。'}</p>
  </section>
}

export function FieldHints({g}:Props) {
  const s=g.s,p=actor(s), pin=target(s)
  const heading=s.driving?s.car.angle:0
  const place=pin??(p.y>112 ? {x:0,y:172,name:'北侧高地'}:{...garage,name:s.site===0?'废弃加油站':g.j.sites[s.site].name})
  const nearby=g.nearby, job=s.local.job
  const next=s.queue[0]
  const active=!!job&&!!next
  const go=next?.id==='move'&&next.point
  const near=pin&&dist(p,pin)<3
  return <>
    <div className={'rdCompass'+(pin?' rdTracked':'')}>
      <Navigation size={15} style={{transform:'rotate('+(Math.atan2(place.x-p.x,place.y-p.y)-heading-Math.PI/4)+'rad)'}}/>
      {near?'到达 · ':''}{place.name}　{Math.round(dist(p,place))} m
    </div>
    {!g.ready&&!s.paused&&!g.panel && <>
      {active?<div className="rdDoing">
        <Wrench size={16}/> {next.label}
        <progress value={Number(s.local.work)||0} max={jobSeconds(s,next.id)}/>
      </div>: nearby && !next?<button className="rdDo" onClick={()=>g.choose(nearby)}>
        <Hand size={16}/><kbd>C</kbd>{nearby.label}
      </button>:go&&<button className="rdDo rdStop" onClick={()=>{s.queue=[];g.invalid()}}>
        <Footprints size={16}/>{Math.round(dist(p,go))} m　停止移动
      </button>}
    </>}
  </>
}

export function Vehicle({g}:Props){
  const s=g.s
  return <div className="rdEquipment">
    <h3><Wrench/> 房车改装</h3>
    {s.car.gone?<p>房车不在本路段。</p>:<>
      <div className="rdDays"><span>车况 {Math.ceil(s.car.health)}</span><span>燃油 {Math.ceil(s.car.fuel)}</span>
      <span>{s.car.tires?'已装防滑链':'公路胎'}</span><span>{s.car.armor?'已装护板':'标准车身'}</span></div>
      <p>搜寻路边据点找到防滑链或护板，回到车旁按 C 安装。</p>
    </>}
  </div>
}
