import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {growth} from '../src/world/growth.ts'
import {planTurn} from '../src/world/engine.ts'
import {livePrompt,familiarPhrases} from '../world/live-api.mjs'
import {readNight} from '../world/overnight.mjs'
const {world:w}=JSON.parse(readFileSync('qa/results/season.json','utf8'))
const records=JSON.parse(readFileSync('src/world/season.json','utf8'))
const turns=w.log.filter(e=>e.autonomous)
assert.deepEqual(records.flatMap(r=>r.lines.map(l=>l.body)),turns.map(e=>e.body))
let max=0
for(const [i,e] of w.log.entries()){
 if(!e.autonomous)continue
 const prior={...w,log:w.log.slice(0,i)}
 const {input}=livePrompt(prior)
 const json=JSON.stringify(input)
 max=Math.max(max,json.length)
 assert.ok(json.length<=24000)
 for(const m of prior.log.filter(x=>x.night))for(const [id,page] of Object.entries(m.night)){
   if(id!==input.self.id)assert.ok(!json.includes(page.diary))
 }
 if(input.path.earlier)assert.ok(prior.log.some(x=>x.id===input.path.earlier.id))
}
const who=w.people.find(p=>p.id==='L')
const demo={...w,log:[]}
const add=(who,to,body,delta)=>demo.log.push({id:String(demo.log.length),kind:'speech',who,to,body,impact:{from:who,to,delta}})
for(let i=0;i<4;i++){
 add('X','L','慢慢说',[2,2,-1,1])
 demo.log.push({kind:'meet',who:'*',to:'*',body:'再见'})
}
assert.equal(growth(demo,who,'X').phase,'相处自如')
assert.notEqual(growth(demo,who,'C').phase,'相处自如')
add('X','L','别替我做主',[-2,-1,4,0])
assert.equal(growth(demo,who,'X').phase,'重新试探')
add('X','L','对不起',[2,2,-2,0])
assert.equal(growth(demo,who,'X').repairs,1)
assert.equal(growth({...demo,log:demo.log.slice(0,2)},who,'X').repairs,0)
const test={...demo,log:[{id:'test',who:'Q',to:'G',kind:'speech',autonomous:true,body:'高热忱，你先把界线搁下了——那张孤单，你后来接的那句，她到底是不是不想练？'}]}
assert.equal(planTurn(test).actor.id,'Z')
assert.ok(familiarPhrases(w).includes('手痒'))
const pages=Object.fromEntries(w.people.filter(p=>!p.player).map((p,i,a)=>[p.name,['记得','生活'+i,'希望','心虚',a[(i+1)%a.length].name,'试探']]))
assert.equal(readNight(w,JSON.stringify({pages,mail:['在吗','在']}),'mock').night.Z.feeling,'心虚')
console.log('PASS archive matches, 106 private prompts, growth, relapse, repair, fork, named question, night schema. Max input',max,'repeated phrases',familiarPhrases(w))
