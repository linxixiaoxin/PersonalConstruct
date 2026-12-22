import { useEffect, useState, type CSSProperties } from 'react'
import { dynamics, hash } from './interior'
import type { World } from './engine'
import { nameOf } from './shared'
import './lantern.css'
const palette: Record<string, string[]> = {
  L: ['#ae6551', '#623f32'],
  H: ['#718276', '#332a2a'],
  C: ['#657e93', '#37393b'],
  G: ['#bc934f', '#523934'],
  Q: ['#677956', '#282529'],
  D: ['#6d5864', '#4e3731'],
  X: ['#4f7777', '#322831'],
  Z: ['#ab7b75', '#362d30'],
  T: ['#a7a392', '#c3baaa'],
  me: ['#42615f', '#4b3e39'],
}
function Figure({
  id,
  active,
  listen,
  looking,
  mood,
  empty,
  pending,
}: {
  id: string
  active: boolean
  listen: boolean
  looking: number
  mood: number
  empty: boolean
  pending: boolean
}) {
  const [shirt, hair] = palette[id] || palette.me
  const long = 'LHDZ'.includes(id),
    glasses = 'CHT'.includes(id),
    n = hash(id) % 7
  return (
    <svg
      viewBox="0 0 110 142"
      className="lnFigure"
      data-empty={empty}
      aria-hidden="true"
      style={
        {
          '--delay': -(n * 1.37) + 's',
          '--lean': (mood > 36 ? -5 : listen ? 6 : 1) * looking + 'deg',
          '--turn': looking * 3 + 'px',
        } as CSSProperties
      }
    >
      <ellipse cx="55" cy="133" rx="46" ry="6" fill="#1b1a19" opacity=".44" />
      <path
        d="M20 130L24 58Q55 46 86 58L90 130M17 103H93"
        stroke="#9f6843"
        strokeWidth="7"
        fill="none"
      />
      <rect x="23" y="56" width="64" height="44" rx="8" fill="#704732" />
      <g className="lnOccupant">
        <path d="M26 94L84 94 83 124 65 124 55 105 45 124 27 124Z" fill="#333b41" />
        <path
          d="M27 121L46 121 45 132 20 132Q16 126 27 121M64 121H82Q97 126 88 132H65Z"
          fill="#302728"
        />
        <g className="lnTorso">
          <path
            d="M25 103L28 67Q28 53 52 51Q82 51 83 69L86 103Z"
            fill={shirt}
            stroke="#2c24233d"
            strokeWidth="2"
          />
          <path d="M40 54L55 72 70 54" fill="#f3dbb8" />
          <path d="M55 72V99" stroke="#f8e9d666" />
          <path
            d="M33 65L21 87 45 97M78 64L89 86 69 93"
            stroke={shirt}
            strokeWidth="15"
            fill="none"
            strokeLinecap="round"
          />
          <ellipse cx="47" cy="97" rx="9" ry="5" fill="#e6aa83" />
          <g className={pending ? 'lnRaise' : active ? 'lnTalkHand' : ''}>
            <path d="M89 86L69 93" stroke={shirt} strokeWidth="15" strokeLinecap="round" />
            <ellipse cx="65" cy="94" rx="10" ry="5" fill="#f2bf95" />
          </g>
          <g
            className="lnHead"
            style={{
              transform:
                'translate(' +
                looking * 3 +
                'px,' +
                (mood > 35 ? 6 : 0) +
                'px) rotate(' +
                (mood > 35 ? 9 : listen ? -5 : 0) +
                'deg)',
            }}
          >
            {long && <path d="M29 34Q21 73 39 69L80 60 78 28Z" fill={hair} />}
            <ellipse cx="55" cy="33" rx={21 + n / 2} ry="25" fill={n % 2 ? '#f3c8a3' : '#eab590'} />
            <path
              d={
                long
                  ? 'M31 46Q19 5 53 4Q89 2 78 46L71 26Q61 25 46 14Q42 27 31 33Z'
                  : id === 'X'
                    ? 'M31 40L26 16 32 17 31 6 47 10 60 2 74 9 83 7 78 37 70 20 55 25 44 21 34 30Z'
                    : 'M32 39Q21 6 53 5Q88 2 78 38L71 19Q49 22 36 19Z'
              }
              fill={hair}
            />
            <g transform={'translate(' + looking * 2 + ' 0)'}>
              <g className="lnBlink">
                {[45, 65].map((x) => (
                  <g key={x}>
                    <ellipse cx={x} cy="34" rx="3" ry="3.6" fill="#ffefe1" />
                    <circle cx={x + looking} cy="34" r="2.3" fill="#322624" />
                  </g>
                ))}
              </g>
              {glasses && (
                <path
                  d="M36 31H52V36Q45 44 36 36ZM58 31H74V36Q66 44 58 36ZM52 32H58"
                  fill="#727f8233"
                  stroke="#423632"
                  strokeWidth="1.8"
                />
              )}
              <path
                d={mood > 35 ? 'M39 29L50 26M60 26L71 29' : 'M39 27L49 27M61 27L70 27'}
                stroke={hair}
                strokeWidth="2"
              />
              <path
                className={active ? 'lnSpeaking' : ''}
                d={mood > 35 ? 'M49 48Q55 43 61 48' : 'M49 45Q55 49 61 45'}
                fill="none"
                stroke="#965949"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>
          </g>
        </g>
      </g>
    </svg>
  )
}
export function Lantern({
  w,
  select,
  to,
  thinking,
}: {
  w: World
  select: (id: string) => void
  to: string[]
  thinking: boolean
}) {
  const [rain, setRain] = useState(false)
  const room = dynamics(w),
    last = w.log.filter((x) => x.kind !== 'rating' && !x.after).at(-1)
  const index = w.log.map((x) => x.kind).lastIndexOf('meet'),
    ticks = w.log.length - index - 1
  const points = w.people.map((p, i) => {
    const a = (2 * Math.PI * (i + 0.5)) / w.people.length,
      stream = room.flow.by[p.id]
    const dist = 1 + (stream?.pressure || 0) / 900
    return { p, x: 50 + 38 * Math.sin(a) * dist, y: 51 - 32 * Math.cos(a) * dist, stream }
  })
  useEffect(() => {
    if (!rain) return
    const ctx = new AudioContext(),
      buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const wave = buf.getChannelData(0)
    for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() - 0.5) * 0.18
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = buf
    src.loop = true
    filter.frequency.value = 1350
    gain.gain.value = 0.32
    src.connect(filter).connect(gain).connect(ctx.destination)
    src.start()
    void ctx.resume()
    return () => {
      src.stop()
      void ctx.close()
    }
  }, [rain])
  return (
    <div
      className="lnRoom"
      data-rain={rain}
      style={{ '--depth': Math.min(0.54, ticks * 0.007) } as CSSProperties}
    >
      <div className="lnWindow">
        <i />
        <i />
        <i />
      </div>
      <div className="lnLight" />
      <div className="lnTime">
        <b>第 {room.night} 夜</b>　{19 + Math.floor(((ticks % 100) * 2) / 60)}:
        {String((ticks * 2) % 60).padStart(2, '0')}
      </div>
      <button className="lnRain" aria-pressed={rain} onClick={() => setRain(!rain)}>
        {rain ? '关掉雨声' : '听雨'}
      </button>
      <div className="lnMat" />
      <div className="lnTea">☕　▤</div>
      {points.map(({ p, x, y, stream }) => {
        const active = last?.who === p.id,
          listen = last?.to === p.id || last?.gaze === p.id
        const look = points.find((q) => q.p.id === (active ? last?.gaze || last?.to : last?.who))
        const empty = !!stream?.away
        return (
          <button
            key={p.id}
            className="lnActor"
            style={{
              left: x + '%',
              top: y + '%',
              zIndex: Math.round(y),
              width: 10 + y * 0.055 + '%',
            }}
            data-on={active}
            aria-label={'对' + p.name + '说'}
            aria-pressed={to.includes(p.id)}
            disabled={empty || !!p.player}
            onClick={() => select(p.id)}
          >
            <Figure
              id={p.id}
              empty={empty}
              active={active && last?.kind === 'speech'}
              pending={!!stream && stream.urge > 9 && thinking}
              listen={listen}
              looking={Math.sign((look?.x || 50) - x)}
              mood={stream?.pressure || 0}
            />
            <span>
              {empty ? '空座 · ' : ''}
              {p.name}
            </span>
          </button>
        )
      })}
      <div className="lnLine" key={last?.id}>
        <b>{last && last.kind !== 'meet' ? nameOf(w, last.who) : '入座'}</b>　
        {last?.body || w.context}
      </div>
    </div>
  )
}
