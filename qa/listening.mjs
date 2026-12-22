import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdtempSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { advance } from '../world/rules.mjs'
import { speaker, promptFor } from '../src/world/engine.ts'
process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'listening-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 850 } })
  p.setDefaultTimeout(18000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.spoken = []
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak(u) {
          window.spoken.push(u.text)
          u.onend({ type: 'end' })
        },
        cancel() {},
      },
    })
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text
      }
    }
    window.SpeechRecognition = class {
      start() {
        window.rec = this
      }
      abort() {}
      stop() {
        this.onend()
      }
    }
  })
  await p.goto(base+'#world=live')
  const l = (s) => p.locator(s)
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click()
  const read = async () => {
    await click('朗读蓝妈妈')
    return p.evaluate(() => window.spoken.at(-1))
  }
  await l('.cwInnerNote').first().waitFor()
  assert.match(await read(), /心声/)
  await click('看数值')
  assert.match(await read(), /心声.*信任增加/)
  await click('隐藏心声')
  assert.equal(await l('.cwInnerNote,.tnWhy').count(), 0)
  assert.doesNotMatch(await read(), /心声/)
  await click('隐藏数值')
  assert.equal(await l('.cwImpact').count(), 0)
  assert.doesNotMatch(await read(), /心声|信任/)
  await p.reload()
  await l('.cwLine').first().waitFor()
  assert.equal(await l('.cwInnerNote,.cwEffect,.tnWhy').count(), 0)
  await click('对蓝妈妈说')
  await click('对许不知说')
  assert.equal(await l('.cwSeat.target').count(), 2)
  await click('对话对象')
  await l('.cwPicker').getByText('韩教育', { exact: true }).click()
  await click('完成')
  assert.equal(await l('.cwSeat.target').count(), 3)
  await click('对韩教育说')
  const box = l('.cwCompose textarea')
  await box.fill('开头')
  await l('.cwVoice select').selectOption('browser')
  await click('语音')
  await p.evaluate(() =>
    window.rec.onresult({ results: [{ 0: { transcript: '正在识别' }, isFinal: false }] }),
  )
  assert.equal(await box.inputValue(), '开头')
  await click('取消')
  assert.equal(await box.inputValue(), '开头')
  await click('语音')
  await p.evaluate(() => {
    window.rec.onresult({ results: [{ 0: { transcript: '大家好' }, isFinal: true }] })
    window.rec.onend()
  })
  await p.waitForFunction(
    () => document.querySelector('.cwCompose textarea').value === '开头大家好',
  )
  assert.equal(await l('.cwLine.mine').count(), 0)
  await click('语音')
  await p.evaluate(() => window.rec.onerror({ error: 'not-allowed' }))
  await p.getByText(/麦克风权限未开启/).waitFor()
  assert.equal(await box.inputValue(), '开头大家好')
  mkdirSync('qa/results', { recursive: true })
  await click('显示心声')
  await click('看数值')
  for (const width of [320, 390, 820, 1366]) {
    await p.setViewportSize({ width, height: 850 })
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  await p.screenshot({ path: 'qa/results/listening.png' })
  const posted = p.waitForResponse((r) => r.url().endsWith('/world/say'))
  await click('发言')
  const { world } = await (await posted).json()
  const last = world.log.at(-1)
  assert.deepEqual(last.recipients, ['L', 'X'])
  assert.deepEqual(promptFor(world).input.recent.at(-1).recipients, ['L', 'X'])
  assert.equal(world.log.filter((e) => e.body === '开头大家好').length, 1)
  const first = speaker(world).id
  assert(last.recipients.includes(first))
  const mock = {
    ...world,
    log: [...world.log, { who: first, to: 'me', body: '回应', id: 'answer', kind: 'speech' }],
  }
  assert.equal(speaker(mock).id, first === 'L' ? 'X' : 'L')
  for (const recipients of [
    ['L', 'L'],
    ['L', 'me'],
    ['L', '*'],
    ['L', 'bad'],
    ['Z', 'L'],
  ]) {
    assert.throws(() =>
      advance(world, 'say', { to: 'L', seat: 'me', kind: 'speech', body: 'bad', recipients }),
    )
  }
  await p.reload()
  await l('.cwLine.mine').waitFor()
  assert.equal(await l('.cwPaths .voice').count(), 2)
  assert.match(await l('.cwLine.mine').innerText(), /蓝妈妈、许不知/)
  await click('经历回放')
  await p.getByLabel('回放进度').press('End')
  await l('.replay .cwPair').filter({ hasText: '蓝妈妈、许不知' }).first().waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'PASS audience validation, response priority, replay, dictation drafts/cancel/permissions, narration and privacy toggles',
  )
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
