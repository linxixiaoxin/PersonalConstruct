import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, CloudRain, Moon, Wind } from 'lucide-react'

const wet = [1, 4, 6, 10],
  breezy = [2, 5, 9]
export function WindowScene({ night }: { night: number }) {
  const rain = wet.includes(night),
    wind = breezy.includes(night)
  return (
    <svg className="tnWindow" viewBox="0 0 160 108" aria-hidden="true">
      <defs>
        <linearGradient id="sky-night" x2="0" y2="1">
          <stop stopColor={rain ? '#425b64' : wind ? '#3d635b' : '#264652'} />
          <stop offset="1" stopColor={rain ? '#acbbb0' : wind ? '#e9b985' : '#90a89b'} />
        </linearGradient>
        <clipPath id="window-night">
          <path d="M31 97V48a46 46 0 0192 0V97Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#window-night)">
        <path fill="url(#sky-night)" d="M30 0h96v100H30z" />
        {!rain && <circle cx={52 + night * 4} cy="33" r="10" fill="#fff0c1" />}
        <path d="M29 70l18-18 18 13 17-16 20 16 27-9v46H29Z" fill="#496962" />
        <path d="M25 89l14-17 14 4 15-15 22 20 16-10 24 1v30H25Z" fill="#244941" />
        <path d="M39 82h4v5h-4zm29-7h4v6h-4zm33 10h7v5h-7z" fill="#f1c881" />
        {rain &&
          Array.from({ length: 26 }, (_, i) => (
            <path
              className="tnDrop"
              key={i}
              style={{ animationDelay: -(i % 9) * 0.18 + 's' }}
              d={'M' + (33 + ((i * 31) % 94)) + ' ' + ((i * 13) % 89) + ' l-3 7'}
              stroke="#dae0d7"
              opacity=".6"
            />
          ))}
        <path stroke="#e1cfaa" strokeWidth="4" d="M77 0v99M30 51h95" />
      </g>
      <path
        d="M31 97V48a46 46 0 0192 0V97M19 99h115"
        fill="none"
        stroke="#ad9167"
        strokeWidth="4"
      />
      <g className={wind ? 'tnLeaves' : ''} fill="#3b715c">
        <path d="M129 84Q101 80 104 55Q127 58 129 84M129 85Q126 52 147 46Q151 74 129 85M128 88Q140 70 157 77Q150 92 128 88" />
      </g>
      <path fill="#b56d46" d="M114 84h30l-5 20h-20z" />
    </svg>
  )
}
export function Ambience({ night, turn }: { night: number; turn: string }) {
  const audio = useRef<AudioContext | null>(null)
  const [on, set] = useState(false),
    [failed, fail] = useState(false)
  const rain = wet.includes(night)
  const wind = breezy.includes(night)
  const Icon = rain ? CloudRain : wind ? Wind : Moon
  function stop() {
    const ac = audio.current
    audio.current = null
    if (ac) void ac.close()
  }
  useEffect(() => {
    function hide() {
      if (document.hidden) {
        stop()
        set(false)
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  useEffect(() => {
    const ac = audio.current
    if (!ac || !on) return
    const noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const source = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      gain = ac.createGain()
    source.buffer = noise
    source.loop = true
    filter.type = 'lowpass'
    filter.frequency.value = rain ? 2400 : wind ? 480 : 260
    gain.gain.value = 0
    gain.gain.linearRampToValueAtTime(rain ? 0.035 : wind ? 0.07 : 0.025, ac.currentTime + 0.7)
    source.connect(filter).connect(gain).connect(ac.destination)
    source.start()
    return () => {
      source.stop()
      source.disconnect()
    }
  }, [on, night, rain, wind])
  useEffect(() => {
    const ac = audio.current
    if (!ac || !on) return
    const t = ac.currentTime
    for (const [i, f] of (turn ? [392, 493.88] : [293.66, 440]).entries()) {
      const note = ac.createOscillator(),
        amp = ac.createGain(),
        start = t + i * 0.18
      note.frequency.value = f
      amp.gain.setValueAtTime(0, start)
      amp.gain.linearRampToValueAtTime(0.035, start + 0.025)
      amp.gain.exponentialRampToValueAtTime(0.0001, start + 1.5)
      note.connect(amp).connect(ac.destination)
      note.start(start)
      note.stop(start + 1.6)
    }
  }, [turn, night, on])
  return (
    <button
      className="tnSound"
      aria-pressed={on}
      onClick={async () => {
        if (on) {
          stop()
          set(false)
          return
        }
        try {
          const ac = new AudioContext()
          audio.current = ac
          await ac.resume()
          if (audio.current === ac) {
            set(true)
            fail(false)
          }
        } catch {
          stop()
          fail(true)
        }
      }}
    >
      <Icon size={15} />
      {rain ? '窗外有雨' : wind ? '晚风入窗' : '静夜'}　
      {on ? <Volume2 size={15} /> : <VolumeX size={15} />}
      {failed ? '声音不可用' : on ? '关闭声音' : '开启声音'}
    </button>
  )
}
