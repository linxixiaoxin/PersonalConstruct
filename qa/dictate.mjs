import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { mkdtempSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
process.env.WORLD_DIR = mkdtempSync(join(tmpdir(), 'dictate-'))
const { default: server } = await import('../server.mjs')
const synth = String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$s=[System.Speech.Synthesis.SpeechSynthesizer]::new()
$s.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::NotSet,[System.Speech.Synthesis.VoiceAge]::NotSet,0,[cultureinfo]'zh-CN')
$m=[IO.MemoryStream]::new()
$s.SetOutputToAudioStream($m,[System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,16,1))
$s.Speak('你好，今天的天气很好。')
$s.Dispose()
[Console]::Write([Convert]::ToBase64String($m.ToArray()))
`
const body = Buffer.from(
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', synth], {
    windowsHide: true,
    encoding: 'utf8',
  }),
  'base64',
)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  const base = 'http://127.0.0.1:' + server.address().port
  const send = (origin, pcm = body) =>
    fetch(base + '/dictate', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/octet-stream' },
      body: pcm,
    })
  assert.equal((await send('https://example.org')).status, 403)
  assert.equal((await send(base, Buffer.alloc(100))).status, 400)
  const result = await (await send(base)).json()
  console.log('Windows zh-CN', result)
  assert.match(result.text, /你好|今天|天气/)
  const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
  })
  try {
    const p = await browser.newPage()
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript((raw) => {
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext()
        await ctx.resume()
        const destination = ctx.createMediaStreamDestination()
        const pcm = new Int16Array(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)).buffer)
        const buffer = ctx.createBuffer(1, pcm.length, 16000)
        buffer.getChannelData(0).set(Float32Array.from(pcm, (n) => n / 32768))
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.connect(destination)
        src.start(ctx.currentTime + 0.3)
        window.testStream = destination.stream
        return destination.stream
      }
    }, body.toString('base64'))
    await p.goto(base+'#world=live')
    const select = p.getByLabel('语音识别方式')
    assert.equal(await select.inputValue(), 'local')
    const box = p.locator('.cwCompose textarea')
    await box.fill('前文。')
    await p.locator('.cwMic').click()
    await p.locator('.cwVoice').getByText('取消', { exact: true }).click()
    assert.equal(await box.inputValue(), '前文。')
    assert.equal(await p.evaluate(() => window.testStream.active), false)
    await p.locator('.cwMic').click()
    await p
      .locator('.cwVoice small')
      .filter({ hasText: '已转为文字' })
      .waitFor({ timeout: 25000 })
      .catch(async (e) => {
        console.log(await p.locator('.cwVoice').innerText())
        throw e
      })
    const value = await box.inputValue()
    console.log('Automatic end and transcription:', value)
    assert.match(value, /^前文。.*(今天|天气|你好)/)
    assert.equal(await p.evaluate(() => window.testStream.active), false)
    assert.equal(await p.locator('.cwLine.mine').count(), 0)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
} finally {
  server.close()
}
