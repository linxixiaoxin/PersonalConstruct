import {build} from 'esbuild'
import {createRequire} from 'node:module'
const bundled=await build({stdin:{contents:`
import assert from 'node:assert/strict'
import {setup} from './src/world/seed.ts'
import {experiment} from './src/world/trials.ts'
import {dynamics,defaultWeights} from './src/world/interior.ts'
import {diaryOf,missed} from './src/world/engine.ts'
import {minds} from './src/world/minds.ts'
import {advance} from './world/rules.mjs'
export async function run(){
const r=await experiment(setup(),{cases:[0,1,2,3,4,5],base:defaultWeights,runs:1,nights:12,turns:8,target:'Z',seed:37,cycles:0},()=>{},()=>assert.fail())
let echoes=0,relapses=0,repeats=0
for(const {w,metrics,scenario} of r.trials){
 const d=dynamics(w)
 assert.equal(d.night,12)
 assert.equal(metrics.失效回指,0)
 const history=d.echoes.filter(e=>e.via&&w.log.slice(e.root,e.at).some(x=>x.kind==='meet'))
 echoes+=history.length
 relapses+=Object.values(d.by).reduce((sum,m)=>sum+m.falls,0)
 repeats+=metrics.重复句
 for(const p of w.people.filter(x=>!x.player)){
 const away=missed(w,p.id)
 const ids=new Set([...away].map(e=>e.id))
 assert.ok(!diaryOf(w,p.id).some(m=>ids.has(m.id)))
 assert.ok(!minds(w).by[p.id].memory.some(m=>ids.has(m.id)))
 assert.ok(!d.by[p.id].beliefs.some(m=>away.has(w.log[m.at-1])))
 }
 assert.ok(d.edges.every(e=>e.v.length===10&&e.v.every(n=>n>=0&&n<=100)))
 console.log(scenario,metrics.重复句,metrics.分歧,metrics.修复,history.length)
}
assert.ok(echoes>0&&relapses>0)
const [a,,,,b,c]=r.trials
assert.notDeepEqual(a.w.log.map(e=>e.body),c.w.log.map(e=>e.body))
assert.ok(missed(b.w,'Z').size>=8)
const w={...setup(),log:[]}
const say=body=>advance(w,'say',{seat:'me',to:'Z',kind:'speech',body})
say('我不同意，你必须先说。')
const old=dynamics(w)
assert.notEqual(old.by.Z.beliefs[0].read,old.by.X.beliefs[0].read)
say('我说重了，对不起。')
assert.equal(dynamics(w).by.Z.beliefs[0].cause,2)
assert.deepEqual(dynamics(w,1),old)
console.log('PASS 576 turns, repeats, delayed responses, setbacks',repeats,echoes,relapses)
}
`,resolveDir:process.cwd()},write:false,bundle:true,platform:'node',format:'cjs'})
const obj={}
Function('require','module',bundled.outputFiles[0].text)(createRequire(import.meta.url),obj)
await obj.exports.run()
