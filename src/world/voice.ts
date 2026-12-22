// Both engines write a draft only. The Windows endpoint accepts 16 kHz mono PCM, never a file path.
type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: (e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void
  onerror: (e: { error: string }) => void
  onend: () => void
  start: () => void
  stop: () => void
  abort: () => void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}
const speech = window as SpeechWindow
const Recognizer = speech.SpeechRecognition || speech.webkitSpeechRecognition
export const canBrowser = !!Recognizer
export const canLocal =
  ['localhost', '127.0.0.1'].includes(location.hostname) &&
  /Windows/i.test(navigator.userAgent) &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== 'undefined'
export type MicState = 'idle' | 'asking' | 'listening' | 'processing'
type Events = {
  status: (state: MicState) => void
  preview: (text: string) => void
  done: (text: string, why?: string) => void
}
const permission = '麦克风权限未开启。请在浏览器中允许麦克风后重试。'

export function dictate(local: boolean, events: Events) {
  let closed = false
  let release = () => {}
  let timer: number | undefined
  const finish = (text: string, why?: string) => {
    if (closed) return
    closed = true
    clearTimeout(timer)
    release()
    events.done(text.trim(), why)
  }
  const control = { stop: () => {}, cancel: () => finish('', '已取消录音。') }
  events.status('asking')
  if (!local && Recognizer) {
    try {
      const rec = new Recognizer()
      rec.lang = 'zh-CN'
      rec.continuous = false
      rec.interimResults = true
      let final = ''
      rec.onresult = (e) => {
        if (closed) return
        const rows = Array.from(e.results)
        final = rows
          .filter((r) => r.isFinal)
          .map((r) => r[0].transcript)
          .join('')
        events.preview(rows.map((r) => r[0].transcript).join(''))
      }
      rec.onerror = (e) =>
        finish(
          final,
          (
            {
              'not-allowed': permission,
              'service-not-allowed': '浏览器禁用了语音服务。',
              'audio-capture': '未找到麦克风。',
              'no-speech': '没有听清，请再试一次。',
              network: '浏览器识别服务连接失败。请切换识别方式或使用系统听写。',
            } as Record<string, string>
          )[e.error] || '语音识别中断，请重试。',
        )
      rec.onend = () => finish(final)
      release = () => {
        try {
          rec.abort()
        } catch {}
      }
      control.stop = () => {
        if (closed) return
        clearTimeout(timer)
        events.status('processing')
        timer = window.setTimeout(() => finish(final), 5000)
        try {
          rec.stop()
        } catch {
          finish(final)
        }
      }
      rec.start()
      if (!closed) {
        events.status('listening')
        timer = window.setTimeout(control.stop, 30000)
      }
    } catch {
      finish('', '无法启动语音识别，请检查麦克风权限。')
    }
  } else if (local && canLocal) {
    const abort = new AbortController()
    let stream: MediaStream | undefined,
      ctx: AudioContext | undefined,
      recorder: MediaRecorder | undefined,
      check: number | undefined
    function stopTracks() {
      clearInterval(check)
      stream?.getTracks().forEach((track) => track.stop())
    }
    release = () => {
      abort.abort()
      stopTracks()
      if (recorder?.state === 'recording') recorder.stop()
      if (ctx) void ctx.close()
    }
    async function record() {
      try {
        ctx = new AudioContext()
        await ctx.resume()
        if (closed) return
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        })
        if (closed) {
          stopTracks()
          return
        }
        const meter = ctx.createAnalyser()
        meter.fftSize = 1024
        ctx.createMediaStreamSource(stream).connect(meter)
        const raw = new Float32Array(meter.fftSize)
        const chunks: Blob[] = []
        const mic = (recorder = new MediaRecorder(stream))
        mic.ondataavailable = (e) => {
          if (e.data.size) chunks.push(e.data)
        }
        mic.onerror = () => finish('', '录音中断，请检查麦克风。')
        mic.onstop = async () => {
          stopTracks()
          if (closed || !ctx) return
          events.status('processing')
          try {
            const decoded = await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer())
            const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000)
            const src = offline.createBufferSource()
            src.buffer = decoded
            src.connect(offline.destination)
            src.start()
            const samples = (await offline.startRendering()).getChannelData(0)
            const pcm = Int16Array.from(samples, (v) =>
              Math.round(32767 * Math.max(-1, Math.min(1, v))),
            )
            if (closed) return
            const response = await fetch('/dictate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/octet-stream' },
              body: pcm,
              signal: abort.signal,
            })
            const data = await response.json()
            finish(data.text || '', data.error)
          } catch {
            finish('', '本机转写失败，请重试或切换到浏览器识别。')
          }
        }
        control.stop = () => {
          if (closed || mic.state !== 'recording') return
          events.status('processing')
          clearTimeout(timer)
          clearInterval(check)
          mic.stop()
        }
        mic.start()
        events.status('listening')
        timer = window.setTimeout(control.stop, 30000)
        let last = 0
        check = window.setInterval(() => {
          meter.getFloatTimeDomainData(raw)
          const energy = Math.sqrt(raw.reduce((t, x) => t + x * x, 0) / raw.length)
          if (energy > 0.015) last = performance.now()
          if (last && performance.now() - last > 1800) control.stop()
        }, 100)
      } catch (e) {
        finish(
          '',
          e instanceof Error && e.name === 'NotAllowedError'
            ? permission
            : '无法打开录音设备，请检查麦克风或切换识别方式。',
        )
      }
    }
    void record()
  } else finish('', '当前浏览器不支持，请使用系统听写。')
  return control
}
