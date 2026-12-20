import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {existsSync, mkdirSync, readFileSync} from 'node:fs'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const {scenes} = JSON.parse(readFileSync('src/data/book.json','utf8'))
const events = scenes.flatMap(s=>s.events)
const {lessons} = await import('../src/study/nights.ts')
assert.equal(lessons.length, 13)
for(const [n, chapter] of lessons.entries()){
  assert.equal(chapter.moments.length,n ? 3 : 1)
  const scene = scenes.find(s=>s.events.some(e=>e.id===chapter.moments[0][0]))
  assert.equal(scene?.night, n)
  let prev = -1
  for (const [id] of chapter.moments) {
    const index = scene.events.findIndex(e=>e.id===id)
    assert.ok(index > prev, 'Check moment '+id+' in night '+n)
    prev = index
  }
}
assert.equal(events.find(e=>e.id==='ec99ee62af23').who,'H')
console.log('PASS 13 readings and 37 anchors')

const {default: server} = await import('../server.mjs')
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base = 'http://127.0.0.1:'+server.address().port+'/'
const executablePath = [process.env.BROWSER_PATH,chromium.executablePath(),'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium'].find(x=>x&&existsSync(x))
const out = resolve('qa/results')
mkdirSync(out,{recursive:true})
const errors = []
let browser
try{
  browser = await chromium.launch({headless:true,executablePath})
  const p = await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:'reduce'})
  p.setDefaultTimeout(12000)
  p.on('pageerror', e=>errors.push(e.message))
  const {clickNav}=await import('./nav.mjs')
  const click = name=>clickNav(p,name)
  const loc = s=>p.locator(s)
  const snap = async name=>{await p.screenshot({path:resolve(out,'study-'+name+'.png')})}
  const body = ()=>loc('.studyBody').innerText()
  const saved = ()=>p.evaluate(()=>JSON.parse(localStorage.getItem('twelve-read')))
  await p.goto(base+'#study=guide')
  await loc('.studyScene').waitFor()
  assert.equal((await saved()).page,45)
  await click('团体现场')
  await click('团体动力')
  assert.match(await body(),/谁把发言权/)
  assert.doesNotMatch(await body(),/举手表决|第三夜|姥姥/)
  await snap('guide')
  await loc('.studyTrail button').first().click()
  assert.match(await loc('.steps .picked').innerText(),/望向左边/)
  await click('记笔记')
  await loc('.notes textarea').waitFor()
  await click('互动记录')
  await loc('.studyReading .conceptLink').first().click()
  assert.match(await body(),/相互依赖/)
  await snap('theory')
  await click('分享')
  const share = await loc('dialog .url').innerText()
  assert.equal(new URLSearchParams(new URL(share).hash.slice(1)).get('study'),'theory/field')
  await click('关闭')
  await p.goto(share)
  await loc('.studyCatalog').waitFor()
  await click('经典书目')
  assert.equal(await loc('.studyShelf article').count(),6)
  assert.equal(await loc('.studyShelf a[href^="https://"]').count(),13)
  await snap('books')
  await click('逐夜导读')
  await loc('.sidebar .night').nth(12).click()
  await loc('dialog.gate').waitFor()
  await click('临时查看本段')
  assert.match(await body(),/延长团体/)
  assert.doesNotMatch(await body(),/第七夜|提前离开/)
  await click('返回个人进度')
  assert.equal((await saved()).page,45)
  assert.match(await body(),/发言权/)
  console.log('PASS progress, temporary reading, notes, references and share')
  await loc('.modebtn').click()
  await loc('.modes button').nth(1).click()
  for(const [n,chapter] of lessons.entries()){
    await loc('.sidebar .night').nth(n).click()
    assert.equal(await loc('.studyScene h2').innerText(),chapter.title)
    for(const [i,[id]] of chapter.moments.entries()){
      await loc('.studyTrail button').nth(i).click()
      assert.ok((await loc('.steps .picked').innerText()).includes(events.find(e=>e.id===id).text),id)
    }
    if(n===8)await snap('repair')
  }
  await click('基础理论')
  for(const [section,count] of [['基础理论',9],['观察方法',7]]){
    await click(section)
    const catalog = loc('.studyCatalog button')
    assert.equal(await catalog.count(),count)
    for(let i=0;i<count;i++){
      await catalog.nth(i).click()
      assert.equal(await catalog.nth(i).getAttribute('aria-pressed'),'true')
      assert.ok(await loc('.studyExamples button').count()>0)
    }
    await snap(section==='基础理论'?'existence':'method')
  }
  await loc('.studyExamples button').first().click()
  await click('看现场')
  await loc('.orbit').waitFor()
  await click('多角度解读')
  await loc('.analysis .linkrow').first().click()
  await loc('.studyArticle').waitFor()
  await click('主题对照')
  await loc('.topicPick').waitFor()
  await click('逐夜导读')
  await loc('.sidebar .night').nth(1).click()
  await p.mouse.move(0,0)
  console.log('PASS 12 nights, 9 theories, 7 methods, topic comparison and scene links')
  for (const [width,height] of [[320,700],[390,844],[800,800],[1024,768],[1440,900]]){
    await p.setViewportSize({width,height})
    for(const section of ['逐夜导读','基础理论','观察方法','经典书目','主题对照']){
      await click(section)
      const overflow = await p.evaluate(()=>Array.from(document.querySelectorAll('html,.studyShell,.studyNav,.studyBody,.studyScene,.studyTrail button,.studyCatalog,.studyShelf')).filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.clientWidth,el.scrollWidth]))
      assert.deepEqual(overflow,[],width+' '+section+' '+JSON.stringify(overflow))
      if(width<400&&section!=='主题对照')await snap(width+'-'+section)
    }
  }
  assert.deepEqual(errors,[])
  console.log('PASS responsive layout, no browser errors')
}finally{
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
