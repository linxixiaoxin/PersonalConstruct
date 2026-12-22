import { Crosshair, Skull, Shield, ShieldCheck, Footprints, CircleAlert } from 'lucide-react'
import type { Session } from './session'
import { actor, type Point, type Road } from './types'
import { n, visible, shotClear } from './simMotion'
import { assisted, fireRange, inFireLane } from './simEncounter'
import { dist, offset, limit } from './simGeometry'
import './combat.css'

type Projection=Point&{visible:boolean}
type Props={g:Session}
const centered=(p:Point)=>({left:p.x,top:p.y})
const age=(s:Road,key:string,span:number)=>{
 const stamp=s.local[key+'At']
 return typeof stamp==='number'&&s.time>=stamp?Math.min(1,(s.time-stamp)/span):1
}
const fade=(t:number)=>Math.min(1,(1-t)*3)

// Use simulation time for the reticle, warning line and floating numbers. Pausing holds their exact state.
function Intent({from,to,s}:{from:Projection;to:Projection;s:Road}){
 const ratio=limit(n(s,'windup')/(n(s,'windupMax')||1),0,1)
 if(!ratio||!to.visible)return null
 const fromPlayer=actor(s)
 const onLine=dist(fromPlayer,{x:n(s,'aimX'),y:n(s,'aimY')})<(s.driving?1.45:.78)
 const color=onLine?'#f54825':'#f5b845'
 return <>
   {from.visible&&<svg aria-hidden className="rbc-beam" width="100%" height="100%">
    <line x1={from.x} y1={from.y-13} x2={to.x} y2={to.y} stroke="#501b18" strokeWidth="4" opacity=".5"/>
    <line x1={from.x} y1={from.y-13} x2={to.x} y2={to.y} stroke={color} strokeWidth="2.5"/>
    <line x1={from.x} y1={from.y-13} x2={to.x} y2={to.y} stroke="white" strokeDasharray="3 9"
     strokeDashoffset={ratio*48} strokeWidth="1.8"/>
   </svg>}
   <svg aria-hidden className="rbc-ring" width="74" height="74" viewBox="-37 -37 74 74" style={centered(to)}>
    <circle r="29" fill={color} fillOpacity=".10" stroke="#481b19" strokeWidth="6" strokeOpacity=".66"/>
    <circle r="29" fill="none" stroke={color} strokeWidth="4" pathLength="1" strokeDasharray={1-ratio+' 1'} transform="rotate(-90)"/>
    <circle r={12+ratio*15} fill="none" stroke="white" strokeDasharray="2 4" strokeWidth="1.5"/>
    <path d="M0 24l-4 -6h8Z M0 -24l-4 6h8Z M24 0l-6 -4v8Z M-24 0l6 -4v8Z" fill={color}/>
   </svg>
   <span className="rbc-count" style={{left:to.x,top:to.y+32}}>
    <CircleAlert size={13}/> {s.paused?'来袭':(n(s,'windup')*(n(s,'timeWarp')>0?3:1)).toFixed(1)+' s'}
   </span>
 </>
}

function Enemy({g,at}:{g:Session;at:Projection}){
 const s=g.s
 const distance=dist(actor(s),s.foe)
 const out=distance>fireRange
 const blocked=!shotClear(s,actor(s),s.foe)
 const friendly=!s.driving&&inFireLane(s,s.foe)
 const locked=assisted(s,g.keys.has('KeyJ')?null:g.pointer.aim)&&!blocked&&!friendly
 const windup=n(s,'windup')>0
 const title= s.driving?'掠夺者':friendly?'同伴挡枪':blocked?'有掩体':out?'射程外':locked?'辅助瞄准':'掠夺者'
 const high=at.y<135
 const position={left:limit(at.x,58,innerWidth-58),top:high?at.y+28:at.y-47}
 const hp=Math.ceil(s.foe.hp)
 const hit=age(s,'hit',.36)
 return <>
   {locked&&<svg aria-hidden className="rbc-lock" width="54" height="54" viewBox="-27 -27 54 54" style={{left:at.x,top:at.y-13}}>
    <path d="M-10 -19H-19V-10M10 -19H19V-10M-10 19H-19V10M10 19H19V10" fill="none" stroke="#fff8df" strokeWidth="2.5"/>
    {hit<1&&<path d="M-11 -11L-4 -4M11 -11L4 -4M-11 11L-4 4M11 11L4 4" stroke="#ffdb75" strokeWidth="3" opacity={fade(hit)}/>}
   </svg>}
   <div style={position} className={'rbc-anchor'+(high?' rbc-below':'')}>
     <button className={'rbc-enemy'+(windup?' rbc-danger':'')} disabled={s.driving}
       aria-label={'掠夺者 · 生命 '+hp+' · '+title} title={s.driving?'停车后可还击':s.paused?'安排射击':'瞄准掠夺者开火'}
       onClick={()=>{if(!s.driving&&visible(s,s.foe)&&s.foe.hp>0)g.action({id:'fire',label:'射击',point:{x:s.foe.x,y:s.foe.y}})}}>
       <span>{blocked||friendly?<Shield size={12}/>:<Crosshair size={12}/>} {title}<b>{hp}</b></span>
       <i><em style={{width:hp+'%'}}/></i>
     </button>
   </div>
 </>
}
function Damage({g,at}:{g:Session;at:Projection}) {
 const s=g.s
 const t=age(s,'hurt',.92)
 if(t>=1||!at.visible)return null
 const toward=g.view!.project(offset(actor(s),n(s,'hurtAngle'),2))
 const angle=Math.atan2(toward.x-at.x,at.y-toward.y)
 return <>
   <svg className="rbc-wound" aria-hidden viewBox="-48 -48 96 96" width="96" height="96"
     style={{...centered(at),opacity:fade(t),transform:'translate(-50%,-50%) rotate('+angle+'rad)'}}>
     <path d="M-28 -23Q0 -49 28 -23Q0 -35 -28 -23Z" fill="#fb4126" stroke="#fff9d7" strokeWidth="1.5"/>
     <path d="M-6 -40L0 -46L6 -40Z" fill="#ff5935"/>
   </svg>
   <strong className="rbc-hurt" style={{left:at.x+26,top:at.y-28-t*27,opacity:fade(t)}}>
     {s.local.hurtCar?'车况 ':''}−{n(s,'hurtAmount')}
   </strong>
 </>
}

export function Combat({g}:Props) {
 const {s,view}=g
 if(!view||g.panel||g.ready||s.dead)return null
 const known=s.foe.hp>0&&visible(s,s.foe)
 const foe=known?view.project(s.foe):null
 const hero=view.project(actor(s))
 const t=age(s,'hit',s.local.hitFinal?1.15:.64)
 const hit={x:n(s,'hitX'),y:n(s,'hitY')}
 const strike=t<1&&visible(s,hit)?view.project(hit):null
 const event=(['warning','deflect','dodge'] as const)
   .filter(key=>age(s,key,.95)<1)
   .sort((a,b)=>n(s,b+'At')-n(s,a+'At'))[0]
 const Icon=event==='warning'?CircleAlert:event==='dodge'?Footprints:ShieldCheck
 const target=foe&&n(s,'windup')>0?view.project({x:n(s,'aimX'),y:n(s,'aimY')}):null
 if(!foe&&!strike&&!event&&age(s,'hurt',.92)>=1)return null
 return <div className="rbc">
    {foe&&target&&<Intent s={s} from={foe} to={target}/>}
    {foe?.visible&&<Enemy g={g} at={foe}/>}
    {strike?.visible&&<strong className={'rbc-hit'+(s.local.hitFinal?' rbc-kill':'')} style={{
       left:limit(strike.x+(strike.x>innerWidth-85?-68:26),8,innerWidth-90),top:strike.y-23-32*t,
       opacity:fade(t),transform:'scale('+(1+Math.max(0,.26-t))+')'
    }}>
     {s.local.hitFinal?<><Skull size={17}/>击倒</>:s.local.hitAssist?'掩护 ':''} −{n(s,'hitAmount')}
    </strong>}
    <Damage g={g} at={hero}/>
    {event&&hero.visible&&<span className={'rbc-event rbc-'+event}
      style={{left:limit(hero.x,84,innerWidth-84),top:hero.y+(target?65:34),opacity:fade(age(s,event,.95))}}>
      <Icon size={14}/>{s.local[event+'Text']}
    </span>}
 </div>
}
