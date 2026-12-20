import { useState } from 'react'
import {ArrowRight,Check,Eye,LockKeyhole,MessageCircle,Users} from 'lucide-react'
import type {Card,Room,Stage,Actor} from './types'
import {letter,link,local} from './types'
import {Print} from '../lab/Print'

export function Portrait({actor}:{actor:Actor}){
 const i='LHCGQDXZT'.indexOf(actor.face)
 return <i className="ptFace" style={{backgroundPosition:(i%3)*50+'% '+Math.floor(i/3)*50+'%'}}/>
}
export function Backdrop({card}:{card:Card}){
 return <div className="ptBanner" style={{backgroundColor:card.palette[0]}}><Print c={card}/><div><small>{card.book}　/　{card.chapter}</small><h2>{card.title}</h2></div></div>
}
export function Scene({room,card}:Pick<Stage,'room'|'card'>){
 return <article className="ptPanel scene"><Backdrop card={card}/><div className="pad"><small>共同身份　{card.player}</small>
 <p>{card.premise}</p>
 {room.roles.map(a=><div key={a.face} className="speech"><Portrait actor={a}/><div><b>{a.name}</b>　<small>{a.part}</small><p>{a.line}</p>
 {room.insight&&<details><summary>看这个人的旁白</summary><p>{a.secret}</p><p>想要　{a.need}<br/>顾虑　{a.guard}</p></details>}</div></div>)}
 <h3>你们共同说出的第一句</h3><blockquote>{card.lines[room.open]}</blockquote>
 {room.dialogue&&[room.dialogue.first,room.dialogue.next].map((who,i)=><div key={who} className="speech"><Portrait actor={room.roles[who]}/><div><b>{room.roles[who].name}</b>　<small>{i?'随后':'先接话'}</small><p>{i?room.dialogue?.reaction:room.dialogue?.answer}</p></div></div>)}
 </div></article>
}
export function CopyInvite({room}:{room:Room}){
 const [status,show]=useState('')
 const invite=link(room.code)
 return <div className="ticket">
 <small>邀请同桌　·　房间码</small><b className="pin">{room.code}</b>
 <div className="flex"><input aria-label="邀请链接" value={invite} readOnly onFocus={e=>e.target.select()}/>
 <button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(invite);show('已复制邀请链接')}catch{
 const input=document.querySelector<HTMLInputElement>('.ticket input')!;input.focus();input.select()
 show(document.execCommand?.('copy')?'已复制邀请链接':'请长按或按 Ctrl+C 复制选中的链接')
 }}}>复制链接</button></div>
 {status&&<small role="status">{status}</small>}
 {local?<><p>这个地址仅本机可用。可用两个独立标签页测试，或另开局域网桌后邀请其他电脑。</p><a target="_blank" href={invite} rel="noopener noreferrer">本机打开第二个座位 <ArrowRight size={14}/></a></>:<p>请把链接发给能访问此地址的伙伴。进入房间后，等待房主开局。</p>}
 </div>
}
export function JoinHelp(){
 return <details className="instructions"><summary>怎样在不同电脑或手机上玩？</summary>
 <p>房主在完整工程中打开「启动局域网联机.cmd」，选当前可信网络对应的网卡。打开窗口里显示的地址，在那里重新开桌，把新邀请链接交给同一网络的伙伴。其他人只需要浏览器。窗口要保持运行。</p>
 <p>局域网模式只提供多人推演，通过 HTTP 传输。请用化名，不填真实团体隐私。跨公网需要另行托管。</p>
 </details>
}
export function Roster({room,send,busy}:Stage){
 const wait=room.step==='wait'
 return <div className="roster"><div className="flex apart"><b><Users size={16}/> 本桌 · {room.roster.length} 人</b><small>{wait?'最多六人':room.step==='done'?'本轮结束':room.roster.filter(s=>s.ready).length+' / '+room.roster.length+' 已封存'}</small></div>
 <div className="seats">{room.roster.map((s,i)=><div key={s.id}><i data-online={s.online}/><span>{s.name}{s.id===room.me.id?'（我）':''}</span>
 <small>{i===0?'房主 ':''}{!s.online?'暂离':!wait&&s.ready?'✓':''}</small>
 {wait&&room.me.host&&i>0&&<button disabled={busy} className="plain" aria-label={'移除'+s.name} onClick={()=>{if(confirm('请'+s.name+'离开候场区？'))void send('kick',{seat:s.id})}}>移除</button>}</div>)}
 </div></div>
}
function Picks({room,title,value,onPick}:{room:Room;title:string;value:number;onPick:(i:number)=>void}){
 return <fieldset><legend>{title}</legend><div className="picks">{room.roles.map((a,i)=><button aria-pressed={value===i} key={i} onClick={()=>onPick(i)}><Portrait actor={a}/>{a.name}</button>)}</div></fieldset>
}
export function Turn(props:Stage){
 const {room:r,send,busy,card}=props,me=r.me
 const [choice,pick]=useState(-1),[other,predict]=useState(-1),[level,set]=useState(65),[why,note]=useState(''),[v,choose]=useState(-1)
 const target=r.roster.find(x=>x.id===me.target)
 const wait=r.step==='wait'
 const voting=r.step==='vote'
 const locked=voting?me.vote!==undefined:!!me.forecast
 return <div className="ptPanel pad turn" id="current">
 {wait?<><small>候场　/　{me.host?'你是房主':'等待房主开局'}</small><h2>{me.host?'邀请伙伴入座':'你们看到同一个开场'}</h2>
 {me.host?<CopyInvite room={r}/>:<p>开局后先独立判断。等各自听完旁白，试着预测另一位玩家会怎么选。</p>}
 <Roster {...props}/>
 {me.host?<><button className="primary wide" disabled={busy||r.roster.length<2} onClick={()=>send('start')}>开始推演 <ArrowRight size={17}/></button>
 {r.roster.length<2&&<small>至少再来一人。开局后将锁定座位。</small>}
 {local&&<JoinHelp/>}</>:<button className="secondary" disabled={busy} onClick={()=>send('leave')}>离开房间</button>}</>:locked?<div className="holding"><LockKeyhole size={28}/><h2>{voting?'介入已封存':'判断已封存'}</h2>
 <p>{voting?'你选择了「'+r.dialogue!.options[me.vote!]+'」':'你猜'+r.roles[me.forecast!.who].name+'先开口，猜'+target!.name+'会选'+r.roles[me.forecast!.other].name+'。'}</p>
 <p>等大家都提交后自动揭晓。你可以再读一遍公开对白，想想有没有别的解释。</p>
 <Roster {...props}/></div>:voting?<>
 <small>第三步　/　一起做决定</small>
 <h2>{r.roles[r.dialogue!.first].name} 最先开口</h2>
 <blockquote>{r.dialogue!.answer}</blockquote><p>{r.roles[r.dialogue!.next].name}　{r.dialogue!.reaction}</p>
 <h3>接下来，你会怎么做？</h3>
 <div className="ptOptions">{r.dialogue!.options.map((o,i)=><button key={i} aria-pressed={v===i} onClick={()=>choose(i)}><b>{letter(i)}</b>{o}</button>)}</div>
 <p>先各自投一票，等所有人交卷后一起看两条路的代价。</p>
 <button className="primary" disabled={busy||v<0} onClick={()=>send('vote',{vote:v})}>封存选择 <Check size={15}/></button></>:!me.first?<>
 <small>第一步　/　只看公开信息</small><h2>谁最可能接话？</h2>
 <blockquote>{card.lines[r.open]}</blockquote>
 <Picks room={r} title="先记下你的第一印象" value={choice} onPick={pick}/>
 <p>在拿到旁白之前选一个人。答案先保留在你的座位，下一步可以改变判断。</p>
 <button className="primary wide" onClick={()=>send('first',{who:choice})} disabled={busy||choice<0}><Eye size={16}/> 封存并听旁白</button></>:<>
 <small>第二步　/　换一个位置看</small><h2>知道这件事后呢？</h2>
 <div className="aside"><small><Eye size={14}/> {r.roles[r.aside!.who].name} 的旁白</small><p>{r.aside!.text}</p></div>
 <Picks room={r} title={'原先选了'+r.roles[me.first.who].name+'，现在你选谁？'} value={choice} onPick={pick}/>
 <div className="flex levels"><small>我的把握</small>{[40,65,90].map(x=><button aria-pressed={x===level} key={x} onClick={()=>set(x)}>{x}%</button>)}</div>
 <Picks room={r} title={'你猜玩家「'+target!.name+'」现在选了谁？'} value={other} onPick={predict}/>
 <p>每人只听一条旁白，你暂时不知道对方听到的是哪一条。</p>
 <textarea aria-label="判断依据" placeholder="可选 · 是哪句话让你这样想？" maxLength={160} value={why} onChange={e=>note(e.target.value)}/>
 <button className="primary wide" disabled={busy||choice<0||other<0} onClick={()=>send('forecast',{who:choice,other,level,why:why.trim()})}><LockKeyhole size={15}/> 封存判断</button>
 <small>所有人完成最后一步后，选择、把握与理由会向本桌公开。</small></>}
 </div>
}
