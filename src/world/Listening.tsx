import { useState, useRef, useEffect } from 'react'
import { Mic, Square, Volume2, VolumeX } from 'lucide-react'
import { read, save } from '../model'
import { changesOf, type Beat, type World } from './engine'
import { nameOf } from './shared'
import { dictate, canBrowser, canLocal, type MicState } from './voice'

const tts =
  typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'
export function useListening(
  w: Pick<World, 'people' | 'log'>,
  seat: string,
  muted: boolean,
  immersed = false,
) {
  const key = 'listen-' + seat
  const [thoughtPref, think] = useState(() => read(key + '-thoughts', true))
  const [scorePref, score] = useState(() => read(key + '-scores', false))
  const thoughts = !immersed && thoughtPref,
    scores = !immersed && scorePref
  const [auto, setAuto] = useState(false),
    [playing, setPlaying] = useState(''),
    [error, warn] = useState('')
  const owned = useRef<SpeechSynthesisUtterance | null>(null)
  const last = w.log.at(-1)
  const seen = useRef(last?.id)
  function stop() {
    if (owned.current) {
      owned.current = null
      window.speechSynthesis.cancel()
    }
    setPlaying('')
  }
  function speak(e: Beat) {
    if (!tts) return
    stop()
    warn('')
    if (playing === e.id) return
    const text = [nameOf(w, e.who), e.body]
    if (thoughts && e.note) text.push('心声', e.note)
    for (const impact of changesOf(e)) {
      if (!thoughts && !scores) break
      text.push(nameOf(w, impact.from) + '对' + nameOf(w, impact.to) + '的印象')
      if (thoughts && impact.why) text.push(impact.why)
      if (scores)
        impact.delta.forEach((v, i) => {
          if (v)
            text.push(['信任', '亲近', '紧张', '理解'][i] + (v > 0 ? '增加' : '减少') + Math.abs(v))
        })
    }
    const line = new SpeechSynthesisUtterance(text.join('。'))
    line.lang = 'zh-CN'
    const cast = w.people.findIndex((p) => p.id === e.who)
    const available =
      window.speechSynthesis.getVoices?.().filter((v) => /^zh|^cmn/.test(v.lang)) || []
    if (available.length) line.voice = available[cast % available.length]
    line.pitch = [1.04, 0.96, 0.88, 1.16, 1.09, 0.81, 1.02, 1.21, 0.91][cast % 9] || 1
    line.rate = [0.92, 0.86, 1.04, 1.09, 1.12, 0.97, 1.02, 0.91, 0.89][cast % 9] || 1
    owned.current = line
    setPlaying(e.id)
    line.onend = line.onerror = (ev: SpeechSynthesisEvent) => {
      if (owned.current !== line) return
      owned.current = null
      setPlaying('')
      if (ev.type === 'error') warn('朗读失败，请检查设备的中文语音。')
    }
    window.speechSynthesis.speak(line)
  }
  useEffect(() => {
    if (seen.current === last?.id) return
    seen.current = last?.id
    if (
      auto &&
      !muted &&
      last &&
      !document.hidden &&
      w.people.some((p) => !p.player && p.id === last.who)
    )
      speak(last)
  }, [last?.id])
  useEffect(() => {
    function hide() {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      stop()
    }
  }, [])
  const toggleThoughts = () => {
    stop()
    think(!thoughts)
    save(key + '-thoughts', !thoughts)
  }
  const toggleScores = () => {
    stop()
    score(!scores)
    save(key + '-scores', !scores)
  }
  const settings = (
    <div className="cwListening">
      <button aria-pressed={thoughts} onClick={toggleThoughts}>
        {thoughts ? '隐藏心声' : '显示心声'}
      </button>
      <button aria-pressed={scores} onClick={toggleScores}>
        {scores ? '隐藏数值' : '看数值'}
      </button>
      {tts && (
        <button
          aria-pressed={auto}
          onClick={() => {
            stop()
            setAuto(!auto)
          }}
        >
          {auto ? <Volume2 size={14} /> : <VolumeX size={14} />}自动朗读{auto ? '开' : '关'}
        </button>
      )}
      {error && <small role="status">{error}</small>}
    </div>
  )
  return {
    settings,
    playing,
    thoughts,
    scores,
    stop,
    readButton: (event: Beat) =>
      tts && (
        <button
          aria-label={(playing === event.id ? '停止朗读' : '朗读') + nameOf(w, event.who)}
          onClick={() => speak(event)}
        >
          {playing === event.id ? <Square size={14} /> : <Volume2 size={15} />}
        </button>
      ),
  }
}

export function useVoice(
  draft: string,
  write: (value: string) => void,
  pause: () => void,
  focus: () => void,
) {
  const [mode, select] = useState(canLocal ? 'local' : canBrowser ? 'browser' : 'system')
  const [state, status] = useState<MicState>('idle'),
    [preview, show] = useState(''),
    [msg, tell] = useState('')
  const recording = useRef<ReturnType<typeof dictate> | null>(null)
  const active = state !== 'idle'
  useEffect(() => {
    const hide = () => {
      if (document.hidden) recording.current?.cancel()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      recording.current?.cancel()
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  function start() {
    pause()
    if (mode === 'system') {
      focus()
      tell(
        /Windows/i.test(navigator.userAgent)
          ? '按 Win + H 开始系统听写。'
          : '请用输入法的麦克风进行听写。',
      )
      return
    }
    show('')
    tell('')
    recording.current = dictate(mode === 'local', {
      status,
      preview: show,
      done: (text, why) => {
        recording.current = null
        status('idle')
        show('')
        if (text) {
          const next = draft + text
          write(next.slice(0, 600))
          tell(
            next.length > 600
              ? '已达到 600 字上限。未放入草稿的内容：' + next.slice(600)
              : '已转为文字，确认后再发言。',
          )
          focus()
        } else tell(why || '没有听清，请重试。')
      },
    })
  }
  const button = active ? (
    <button
      className="cwMic active"
      onClick={() =>
        state === 'listening' ? recording.current?.stop() : recording.current?.cancel()
      }
    >
      <Square size={14} />
      {state === 'listening' ? '结束' : '取消'}
    </button>
  ) : (
    <button className="cwMic" title="语音转文字" onClick={start} disabled={draft.length >= 600}>
      <Mic size={15} />
      语音
    </button>
  )
  const controls = (
    <div className="cwVoice">
      {!active && (
        <select
          aria-label="语音识别方式"
          value={mode}
          onChange={(e) => {
            select(e.target.value)
            tell('')
          }}
        >
          {canLocal && <option value="local">本机中文</option>}
          {canBrowser && <option value="browser">浏览器中文</option>}
          <option value="system">系统听写</option>
        </select>
      )}
      <small role="status">
        {active
          ? state === 'asking'
            ? '等待麦克风授权…'
            : state === 'processing'
              ? '正在转文字…'
              : preview || '正在听，停顿后自动转文字…'
          : msg ||
            (mode === 'browser'
              ? '语音可能由浏览器联网处理'
              : mode === 'local'
                ? '停顿自动转文字 · 最长 30 秒'
                : '使用输入法麦克风')}
      </small>
      {state === 'listening' && <button onClick={() => recording.current?.cancel()}>取消</button>}
    </div>
  )
  return { button, controls, active }
}
