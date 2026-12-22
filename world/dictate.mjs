import { spawn } from 'node:child_process'
import { join } from 'node:path'

// The child receives only signed 16-bit mono PCM on stdin. No user text becomes shell code.
const recognize = String.raw`
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$audio = New-Object System.IO.MemoryStream
[Console]::OpenStandardInput().CopyTo($audio)
$audio.Position = 0
$engine = [System.Speech.Recognition.SpeechRecognitionEngine]::new([cultureinfo]"zh-CN")
try {
  $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
  $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,16,1)
  $engine.SetInputToAudioStream($audio,$format)
  [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  do {
    $result = $engine.Recognize([TimeSpan]::FromSeconds(8))
    if ($null -eq $result) { break }
    [Console]::WriteLine($result.Text)
  } while ($engine.AudioState -ne 'Stopped')
} finally {
  $engine.Dispose()
  $audio.Dispose()
}
`
let running = false
export async function dictate(req, res, json) {
  const port = req.socket.localPort
  if (
    !['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host) ||
    !['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
    req.method !== 'POST' ||
    req.headers.origin !== 'http://' + req.headers.host ||
    req.headers['content-type'] !== 'application/octet-stream'
  )
    return json({ error: '仅限本机使用。' }, 403)
  if (process.platform !== 'win32') return json({ error: '请切换到浏览器识别。' }, 400)
  const chunks = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > 32 * 32000) return json({ error: '每次最多录制 30 秒。' }, 413)
    chunks.push(chunk)
  }
  if (bytes < 3200 || bytes % 2) return json({ error: '录音太短，请重试。' }, 400)
  if (running) return json({ error: '正在处理上一段录音，请稍后再试。' }, 429)
  running = true
  try {
    const text = await new Promise((resolve, reject) => {
      const proc = spawn(
        join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe'),
        ['-NoProfile', '-NonInteractive', '-Command', recognize],
        { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], timeout: 35000 },
      )
      let result = ''
      const cancel = () => proc.kill()
      res.once('close', cancel)
      proc.stdout.setEncoding('utf8').on('data', (s) => (result += s))
      proc.on('error', reject)
      proc.on('close', (code) => {
        res.off('close', cancel)
        if (code === 0) resolve(result.trim().replace(/\r?\n/g, '，'))
        else reject(new Error('recognizer unavailable'))
      })
      proc.stdin.on('error', () => {})
      proc.stdin.end(Buffer.concat(chunks))
    })
    if (!res.destroyed) json({ text })
  } catch {
    if (!res.destroyed) json({ error: '本机中文识别不可用，试试浏览器识别。' }, 503)
  } finally {
    running = false
  }
}
