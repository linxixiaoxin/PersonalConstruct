import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { networkInterfaces } from 'node:os'
import {createInterface} from 'node:readline/promises'
import {createTableRoute} from './tables.mjs'

// Serve just the table entry and its compiled dependencies. No world, OAuth or reading-room endpoints.
export function partyServer(){
 const api=createTableRoute(true)
 const allowed=new Map()
 const root=new URL('../dist/',import.meta.url)
 function include(name){
  if(allowed.has(name))return
  const data=readFileSync(new URL(name.slice(1),root))
  allowed.set(name,data)
  if(name.endsWith('.png'))return
  const source=data.toString()
  for(const match of source.matchAll(/["'(](?:\.\/|\/assets\/)([A-Za-z0-9._-]+\.(?:js|png|css))["')]/g))include('/assets/'+match[1])
 }
 include('/table.html')
 return createServer(async(req,res)=>{
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
  res.setHeader('Cache-Control','no-store')
  const path=req.url.split('?')[0]
  if(path==='/api/table')return await api(req,res)
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
  const name=path==='/'?'/table.html':path
  if(!allowed.has(name)){res.writeHead(404);return res.end()}
  const type={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',png:'image/png'}[name.split('.').pop()]
  res.writeHead(200,{'Content-Type':type});res.end(allowed.get(name))
 })
}
async function chooseHost(){
 const interfaces=Object.entries(networkInterfaces()).flatMap(([name,list])=>list.filter(i=>!i.internal&&i.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address)).map(i=>[name,i.address]))
 if(!interfaces.length)throw Error('没有找到可用的局域网地址。请连接可信的局域网。')
 console.log('只在可信的局域网中使用。房间通过 HTTP 传输，网络内能访问该地址的人都能开桌。请用昵称，不要输入隐私。')
 interfaces.forEach(([name,ip],i)=>console.log(i+1,name,ip))
 const cli=createInterface({input:process.stdin,output:process.stdout})
 try{
  const answer=(await cli.question('输入要使用的网卡序号并回车，直接回车取消：')).trim()
  if(!answer)return
  const choice=interfaces[Number(answer)-1]
  if(!choice)throw Error('无效的网卡序号')
  return choice[1]
 }finally{cli.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const lan=process.argv.includes('--lan'),host=lan?await chooseHost():'127.0.0.1'
  if(host){
   const s=partyServer()
   s.on('error',e=>{console.error('无法启动联机桌',e.message);process.exitCode=1})
   s.listen(lan?4175:4174,host,()=>{
    const address='http://'+host+':'+s.address().port+'/table.html'
    console.log('在浏览器中打开 '+address)
    console.log('关闭窗口或按 Ctrl+C 会结束所有临时房间。')
   })
  }
 }catch(e){console.error(e.message);process.exitCode=1}
}
