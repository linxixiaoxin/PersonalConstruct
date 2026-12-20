import {randomBytes,randomInt} from 'node:crypto'
import {stories,findStory} from '../src/lab/stories.ts'

const id=(bytes=6)=>randomBytes(bytes).toString('hex')
const check=(pass,error='请核对本轮选项')=>{if(!pass)throw new Error(error)}
const clean=(value,limit)=>{check(typeof value==='string'&&value.trim().length<=limit,'请缩短文字');return value.trim()}
const index=(x,size=3)=>{check(Number.isInteger(x)&&x>=0&&x<size);return x}
function storyInfo({id,title,group,book,chapter,palette,premise,player,moves}){
 return {id,title,group,book,chapter,palette,premise,player,lines:moves.map(m=>m.line)}
}
const catalog=stories.map(storyInfo)
const lifetime=2*60*60*1000
const answered=s=>s.vote!==undefined
const phase=r=>!r.started?'wait':!r.seats.every(s=>s.forecast)?'think':!r.seats.every(answered)?'vote':'done'
function view(r,you,now){
 const step=phase(r), done=step==='done', revealed=step==='vote'||done
 const story=findStory(r.story), m=story.moves[r.open]
 const roster=r.seats.map(s=>({
   id:s.id,name:s.name,online:now-s.seen<20000,
   ready:step==='think'?!!s.forecast:answered(s),
   ...(done?{first:s.first,forecast:s.forecast,listen:s.listen,target:s.target,vote:s.vote,take:s.take}:{}),
 }))
 // A room code allows joining only while waiting. Never serialize the server seat objects.
 return {
  code:r.code,step,round:r.round,expires:r.expires,rev:r.rev,story:r.story,open:r.open,roster,
  me:{id:you.id,host:r.seats[0]===you,first:you.first,target:you.target,forecast:you.forecast,vote:you.vote},
  roles:story.roles.map(([name,part,line,need,guard,secret,,face],i)=>({
     name,part,line,face,...(done?{need,guard,secret}:{}),
  })),
  ...(you.first?{aside:{who:you.listen,text:story.roles[you.listen][5]}}:{}),
  ...(revealed?{dialogue:{first:m.first,next:m.next,answer:m.answer,reaction:m.reaction,options:m.ends.map(x=>x[0])}}:{}),
  ...(done?{insight:{ends:m.ends,under:m.under,echo:m.echo,thought:story.thought,probe:story.probe,topic:story.topics[0]}}:{})
 }
}
function reset(r,story,open){
 check(typeof story==='string'&&findStory(story),'请选择一个故事')
 const choice=index(open)
 r.story=story;r.open=choice;r.started=false;r.round=id()
 r.seats=r.seats.map(({id,name,token,seen})=>({id,name,token,seen}))
}
export function createTables(clock=Date.now){
 const tables=new Map()
 function expire(now){for(const [code,r] of tables)if(now>=r.expires)tables.delete(code)}
 const timer=setInterval(()=>expire(clock()),60_000);timer.unref()
 return p=>{
  const now=clock()
  expire(now)
  check(p&&typeof p==='object')
  const op=p.action
  if(op==='list')return {kind:'tables-v1',catalog}
  check(typeof p.token==='string'&&/^[0-9a-f]{48}$/.test(p.token),'请刷新后再入座')
  let r
  if(op==='create'){
    check(tables.size<128,'房间已满，请稍后再试')
    r={code:id(),rev:0,expires:now+lifetime,seats:[]}
    reset(r,p.story,p.open)
    check(!tables.has(r.code),'请重新开桌')
  }else{
    r=tables.get(p.code)
    check(r,'没有这张桌子，可能已关闭或已过期')
  }
  let me=r.seats.find(s=>s.token===p.token)
  if(op==='create'||op==='join'){
   if(!me){
    check(!r.started,'已经开局，请等房主开启下一轮')
    check(r.seats.length<6,'六个位置已经坐满了')
    const name=clean(p.name,12)
    check(name&&!r.seats.some(s=>s.name===name),'请用一个桌上还没有的昵称')
    me={id:id(),token:p.token,name,seen:now}
    r.seats.push(me)
    if(op==='create')tables.set(r.code,r)
   }
  }else{
   check(me,'座位已失效，请使用原标签页或重新加入')
   const host=me===r.seats[0],step=phase(r)
   if(op!=='read')check(p.round===r.round,'轮次已改变，请等待同步')
   if(['start','kick','reset','close'].includes(op))check(host,'只有房主可以这样做')
   if(op==='close'){tables.delete(r.code);return {left:true}}
   if(op==='reset'){
     check(p.rev===r.rev,'有新进展，请核对后重试')
     reset(r,p.story,p.open)
     me=r.seats[0]
   }else if(op==='kick'||op==='leave'){
     check(step==='wait'||step==='done','开局后请先由房主撤回本轮')
     const pos=op==='leave'?r.seats.indexOf(me):r.seats.findIndex(s=>s.id===p.seat)
     check(pos>0,'无法移除这个座位')
     if(op==='kick')check(step==='wait','本轮还没回到候场')
     if(step==='done')check(op!=='leave','请在候场时离座，或直接关闭页面')
     r.seats.splice(pos,1)
     if(op==='leave'){r.rev++;return {left:true}}
   }else if(op==='start'){
     check(step==='wait'&&r.seats.length>=2,'至少两人入座后才能开局')
     check(r.rev===p.rev,'座位有变化，确认后再开局')
     const offset=randomInt(3),sign=randomInt(2)?1:-1
     r.seats.forEach((s,i)=>{
       s.listen=(offset+sign*i+6)%3
       s.target=r.seats[(i+1)%r.seats.length].id
     })
     r.started=true
   }else if(op==='first'){
     check(step==='think'&&!me.first,'第一印象已封存，无法重复提交')
     me.first={who:index(p.who)}
   }else if(op==='forecast'){
     check(step==='think'&&me.first&&!me.forecast,'请按顺序完成一次预测')
     check([40,65,90].includes(p.level))
     me.forecast={who:index(p.who),other:index(p.other),level:p.level,why:clean(p.why,160)}
   }else if(op==='vote'){
     check(step==='vote'&&!answered(me),'请在接话后选择一次')
     me.vote=index(p.vote,2)
   }else if(op==='take'){
     check(step==='done'&&!me.take,'每人可分享一条复盘')
     const take=clean(p.text,240)
     check(take,'请写下你的观察')
     me.take=take
   }else check(op==='read','未知操作')
  }
  if(op!=='read')r.rev++
  me.seen=now
  return view(r,me,now)
 }
}
export function createTableRoute(standalone=false){
 const api=createTables(),rates=new Map()
 return async function tableRoute(req,res){
   function reply(status,obj){
     res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
     res.end(JSON.stringify(obj))
   }
   try{
     if(req.method!=='POST'||req.headers['content-type']!=='application/json'||!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host)return reply(403,{error:'请从房间页面操作'})
     const ip=req.socket.remoteAddress,minute=Math.floor(Date.now()/60000)
     for(const [key,bucket] of rates)if(bucket.minute!==minute)rates.delete(key)
     const bucket=rates.get(ip)||{minute,n:0,creates:0}
     rates.set(ip,bucket)
     if(++bucket.n>1200)return reply(429,{error:'请求太频繁，请稍后重试'})
     let raw=''
     req.setEncoding('utf8')
     for await(const part of req){raw+=part;check(raw.length<=4096,'请求内容太长')}
     const p=JSON.parse(raw)
     if(p?.action==='create'&&++bucket.creates>20)return reply(429,{error:'开桌过于频繁，请稍后再试'})
     const result=api(p)
     return reply(200,p.action==='list'?{...result,standalone}:result)
   }catch(e){return reply(400,{error:e instanceof SyntaxError||e instanceof TypeError?'请求内容无效':e.message})}
 }
}
