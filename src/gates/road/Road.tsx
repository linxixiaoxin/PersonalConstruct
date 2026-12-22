import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import {
  ArrowUpRight,
  ChevronsRight,
  Play,
  Pause,
  Map,
  LifeBuoy,
  Compass,
  Shield,
  Wind,
  Sun,
  UserRound,
  Volume2,
  VolumeX,
  Gauge,
  Fuel,
  Heart,
  HeartPulse,
  ChevronRight,
  Mountain,
  Clock3,
  Route,
  Layers,
  Radio,
  Footprints,
  Info,
  Save,
  CarFront,
  Crosshair,
  Sparkles,
  Hand,
  Box,
  BriefcaseMedical,
  Navigation,
  FlagTriangleRight,
  BookOpen,
  History,
  Keyboard,
  TriangleAlert,
  MapPin,
  CloudSun,
  Wrench,
} from 'lucide-react'
import { actor, dist, garage, pump, radio, generator, supplies, type Point, type Card } from './types'
import { visible, sheltered } from './sim'
import { Session, clock, pad } from './session'
import { Panels, Queue } from './Panels'
import './road.css'
type Props = { g: Session }
const icons: Record<string, typeof Map> = {
  ride: CarFront,
  fire: Crosshair,
  skill: Sparkles,
  dodge: Footprints,
  talk: Radio,
  loot: Box,
  pump: Fuel,
  bandage: BriefcaseMedical,
  horn: Radio,
  cruise: Gauge,
  service: Wrench,
  help: Shield,
  cover: Shield,
}
const keys: Record<string, string> = { ride: 'E', fire: 'J', skill: 'Q', dodge: '⇧', cruise: 'R' }
function Dial({ g }: Props) {
  const { s } = g,
    c = s.car
  const value = s.driving ? Math.round(Math.abs(c.velocity) * 3.6) : Math.ceil(s.hero.hp)
  return (
    <div className="rdMeter">
      <div className="rdDial">
        <svg viewBox="0 0 100 100">
          <path
            d="M19,81 A44,44 0 1,1 81,81"
            fill="none"
            stroke="#fff6"
            strokeWidth={4}
            pathLength={100}
            strokeDasharray="1 2.125"
          />
          <path
            d="M19,81 A44,44 0 1,1 81,81"
            fill="none"
            stroke="#ffcc72"
            strokeWidth={5}
            pathLength={100}
            strokeDasharray={value + ' 100'}
          />
        </svg>
        <b>{pad(value)}</b>
        <small>{s.driving ? 'KM/H' : '生命'}</small>
      </div>
      <div className="rdMeterSide">
        <b>
          {s.driving ? <CarFront /> : <Footprints />}{' '}
          {s.driving
            ? g.ready
              ? '准备出发'
              : c.cruise
                ? '自动巡航'
                : c.velocity < 0
                  ? '倒车'
                  : '手动驾驶'
            : s.name}
        </b>
        {(s.driving
          ? ([
              [Fuel, c.fuel, '燃油'],
              [Wrench, c.health, '车况'],
            ] as const)
          : ([
              [HeartPulse, s.hero.hp, '生命'],
              [Sparkles, s.spirit, '灵性'],
            ] as const)
        ).map(([I, n, label]) => (
          <div title={label} key={label}>
            <I size={15} />
            <i>
              <em style={{ width: Math.max(n, 0) + '%', background: n < 35 ? '#fa8057' : undefined }} />
            </i>
            {Math.max(0, Math.ceil(n))}
          </div>
        ))}
      </div>
    </div>
  )
}
function MapDial({ g }: Props) {
  const s = g.s,
    p = actor(s),
    c = s.car
  const u = Math.min(1.85, Math.max(0.68, 56 / (Math.abs(p.y - 92) + 3)))
  return (
    <button className="rdRadar" aria-label="公路地图" onClick={() => g.open('map')}>
      <svg viewBox="-70 -70 140 140">
        <defs>
          <pattern id="rdLines" width="19" height="19" patternUnits="userSpaceOnUse">
            <path d="M19,0 H0 V19" stroke="#906b4330" fill="none" strokeWidth=".8" />
          </pattern>
        </defs>
        <rect x="-70" y="-70" width="140" height="140" fill="#f0dfb9" />
        <g transform={'scale(' + u + ') translate(' + -p.x + ' ' + p.y + ')'}>
          <path
            d="M-87 -190 Q-28 -121 -37 -94 T-47 55 L-145 55 V-200 M41 -191 Q24 -100 58 -80 T22 65 H155 V-198"
            fill="#d5b581"
          />
          <path
            d="M-60 -195 Q-19 -108 -26 -96 T-40 55 M31 -191 Q15 -105 50 -70 T18 65"
            stroke="#bd905f"
            fill="none"
          />
          <path d="M0 -210 V80" stroke="#fffdf0" strokeWidth="12" />
          <path d="M0 -210 V80" stroke="#324751" strokeWidth="8" />
          <path d="M0 -210 V80" stroke="#ffcc76" strokeWidth="1.1" strokeDasharray="4 3" />
          <path d="M0 -87 H30" stroke="#fff" strokeWidth="5" />
          <rect x="10" y="-103" width="12" height="10" fill="#14776d" stroke="white" strokeWidth="1.8" />
          <path d="M-3 -48 H1" stroke="#db6331" strokeWidth="3" />
          {s.foe.hp > 0 && visible(s, s.foe) && <circle cx={s.foe.x} cy={-s.foe.y} r="2.5" fill="#b82319" />}
          {!s.driving && !c.gone && visible(s, c) && <circle cx={c.x} cy={-c.y} r="2" fill="#143641" />}
        </g>
        <rect x="-70" y="-70" width="140" height="140" fill="url(#rdLines)" />
        <path
          transform={'rotate(' + ((s.driving ? c : s.hero).angle * 180) / Math.PI + ')'}
          d="M0 -11 L8 7 0 4 -8 7Z"
          fill="#f4802f"
          stroke="#fff"
          strokeWidth="2"
        />
        <text x="0" y="-51" textAnchor="middle" fontSize="12" fontWeight="900" fill="#172f34">
          N
        </text>
      </svg>
      <span>
        <Map size={14} /> 地图　M
      </span>
    </button>
  )
}
function Marker({ g, p, text, style = '' }: Props & { p: Point; text: string; style?: string }) {
  const v = g.view?.project(p)
  if (!v?.visible || v.y < 100 || v.y > innerHeight - 70 || v.x < 24 || v.x > innerWidth - 24) return null
  return (
    <button className={'rdMark ' + style} style={{ left: v.x, top: v.y }} onClick={() => g.go(p, text)}>
      {text}
    </button>
  )
}
function Markers({ g }: Props) {
  const s = g.s
  if (s.driving) return null
  return (
    <>
      {g.j.neighbors?.map((person) => (
        <Marker key={person.id} g={g} p={person} text={person.name} style="friend" />
      ))}
      {s.ally.hp > 0 && visible(s, s.ally) && <Marker g={g} p={s.ally} text={s.ally.name} style="friend" />}
      {s.foe.hp > 0 && visible(s, s.foe) && (
        <Marker g={g} p={s.foe} text={'掠夺者 ' + Math.ceil(s.foe.hp)} style="danger" />
      )}
      {!s.car.gone && visible(s, s.car) && <Marker g={g} p={s.car} text="房车" />}
      {(
        [
          [supplies, '补给箱', !s.flags.looted],
          [pump, '油泵', !s.flags.spent],
          [radio, '短波台', true],
          [generator, '发电机', s.flags.power],
        ] as const
      ).map(([p, t, show]) => show && visible(s, p) && <Marker key={t} g={g} p={p} text={t} />)}
      {s.queue
        .filter((a) => a.id === 'move' && a.point)
        .map((a, i) => (
          <Marker key={i} g={g} p={a.point!} text={'→ ' + (i + 1)} style="waypoint" />
        ))}
    </>
  )
}
function Stick({ g }: Props) {
  const nub = useRef<HTMLDivElement>(null)
  function drag(e: PE) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const b = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2
    const factor = Math.max(b.width * 0.32, Math.hypot(x, y))
    const u = x / factor,
      v = y / factor
    g.pointer.x = Math.abs(u) < 0.16 ? 0 : u
    g.pointer.y = Math.abs(v) < 0.16 ? 0 : -v
    if (nub.current) nub.current.style.transform = 'translate(' + u * 26 + 'px,' + v * 26 + 'px)'
  }
  return (
    <div
      className="rdStick"
      aria-label="方向摇杆"
      onPointerDown={(e) => {
        if (g.ready) g.start()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag(e)
      }}
      onPointerMove={drag}
      onLostPointerCapture={() => {
        g.pointer.x = 0
        g.pointer.y = 0
        if (nub.current) nub.current.style.transform = ''
      }}
    >
      <div ref={nub} />
    </div>
  )
}
function Controls({ g }: Props) {
  const { s } = g
  const menu = g.menu
  const find = (id: string) => menu.find((c) => c.id === id)
  const important = menu
    .filter(
      (c) =>
        !c.disabled &&
        ![
          'fire',
          'skill',
          'burst',
          'ride',
          'cruise',
          'dodge',
          'cover',
          'drink',
          'bandage',
          'service',
          'world:lend',
          'world:shareWater',
          'world:fuel',
          'breaker',
        ].includes(c.id),
    )
    .sort((a, b) => +b.id.startsWith('world:') - +a.id.startsWith('world:'))
  const choices = (
    s.driving
      ? [find('cruise'), find('ride')]
      : [
          find('fire'),
          find('dodge'),
          find('skill'),
          ...(find('ride') && !find('ride')?.disabled ? [find('ride')] : []),
          ...important.slice(0, 2),
        ]
  ).filter((v): v is Card => !!v)
  return (
    <>
      {g.ready ? (
        <div className="rdStart">
          <button onClick={() => g.start()}>
            <Play size={19} fill="currentColor" />
            {s.driving ? '开始驾驶' : '开始探索'}
            <kbd>空格</kbd>
          </button>
          <small>{s.driving ? '自动巡航前往加油站 · 随时接管' : '点击地面前往目标'}</small>
        </div>
      ) : (
        <>
          <div className="rdActions">
            {s.paused && (
              <button className="rdGo" onClick={() => g.start()}>
                <Play fill="currentColor" />
                继续
              </button>
            )}
            {choices.map((c) => {
              const I = icons[c.id] || Hand
              return (
                <button
                  key={c.id}
                  className={c.id === 'ride' ? 'rdRide' : ''}
                  disabled={!!c.disabled && !s.paused}
                  title={c.disabled || c.hint}
                  onClick={() => g.choose(c)}
                >
                  <I />
                  <span>{c.label}</span>
                  {keys[c.id] && <kbd>{keys[c.id]}</kbd>}
                </button>
              )
            })}
            {s.driving && (
              <button
                className="rdBrake"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  g.pointer.brake = true
                }}
                onLostPointerCapture={() => (g.pointer.brake = false)}
              >
                <CircleStop />
                刹车
              </button>
            )}
            <button onClick={() => g.open('deck')}>
              <Layers />
              行动牌<kbd>F</kbd>
            </button>
            <button onClick={() => g.open('commands')} aria-label="自由行动">
              <Radio />
              <span>自由行动</span>
              <kbd>↵</kbd>
            </button>
          </div>
          {!s.paused && <Stick g={g} />}
        </>
      )}
    </>
  )
}
function CircleStop() {
  return <span>◉</span>
}
function Hud({ g }: Props) {
  const { s, j } = g,
    p = actor(s),
    c = s.car
  const episode = j.sites[s.site]
  const waiting = s.time < s.stormStart
  const active = !s.cleared && s.site === 0
  const remaining = Math.ceil((waiting ? s.stormStart : s.stormEnd) - s.time)
  const safe = sheltered(s)
  const destination = p.y > 112 ? { x: 0, y: 172 } : garage
  const t = performance.now()
  const log = t < g.messageUntil && !g.ready ? g.lastLine : ''
  return (
    <>
      <div className="rdTop">
        <button className="rdBrand" onClick={() => g.open('map')}>
          <span className="rdBadge">
            <Mountain />
            <b>G-17</b>
          </span>
          <span>
            <small>末日公路　/　0{s.site + 1}</small>
            <b>{episode.name}</b>
          </span>
        </button>
        <div className="rdStatus">
          <button onClick={() => g.toggle()} aria-label={g.frozen ? '继续游戏' : '战术暂停'}>
            {g.frozen ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
          </button>
          <button
            aria-label="切换倍速"
            onClick={() => {
              s.speed = s.speed === 1 ? 2 : s.speed === 2 ? 4 : 1
              g.invalid()
            }}
          >
            {s.speed}×<ChevronsRight />
          </button>
        </div>
        <div className="rdTools">
          <button title="保存此刻 (K)" aria-label="手动存档" onClick={() => g.savePoint()}>
            <Save />
          </button>
          <button title="世界线 (B)" aria-label="世界线" onClick={() => g.open('book')}>
            <History />
          </button>
          <button title="穿行者 (P)" aria-label="穿行者" onClick={() => g.open('people')}>
            <UserRound />
          </button>
          <button title="环境音" aria-label="环境音" aria-pressed={!g.muted} onClick={() => g.sound()}>
            {g.muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button title="操作说明 (H)" aria-label="操作说明" onClick={() => g.open('guide')}>
            <Info />
          </button>
        </div>
      </div>
      <div className={'rdMission ' + (s.storm > 0 ? 'wind' : '')}>
        <div>
          {active ? <Wind /> : <FlagTriangleRight />}
          <strong>
            {active ? (waiting ? '沙暴抵达' : '沙暴消散') : episode.cleared ? '任务完成' : '当前任务'}
          </strong>
          {active && <b>{clock(remaining)}</b>}
        </div>
        <p>
          {active
            ? safe
              ? '已在避风区 · 等待风停'
              : p.y < 65
                ? '前往加油站，活过沙暴'
                : '进入维修间或向北驶出风区'
            : j.goal}
        </p>
      </div>
      <div className="rdCompass">
        <Navigation size={15} />
        {safe && active
          ? '安全区域'
          : (p.y > 112 ? '北侧高地' : s.site === 0 ? '废弃加油站' : episode.name) +
            '　' +
            Math.round(dist(p, destination)) +
            ' m'}
      </div>
      <Markers g={g} />
      {!s.paused && s.slow > 0 && (
        <div className="rdSlow">
          <Wind size={18} /> 感知减速 · ¼
        </div>
      )}
      {s.paused && !g.ready && (
        <div className="rdTactic">
          <div>
            <Pause size={15} fill="currentColor" /> 战术暂停　{Math.floor(s.time)} s
          </div>
          <p>{s.queue.length ? '恢复后按顺序执行' : '右键移动或选择行动牌，编排行动'}</p>
          <Queue g={g} />
          <button onClick={() => g.open('deck')}>＋ 安排行动</button>
        </div>
      )}
      <Dial g={g} />
      <MapDial g={g} />
      <div className="rdQuick">
        {s.driving ? (
          <>
            <kbd>W A S D</kbd>驾驶<kbd>X</kbd>刹车
          </>
        ) : (
          <>
            <kbd>W A S D</kbd>移动<kbd>右键</kbd>前往
          </>
        )}
        <kbd>空格</kbd>暂停
      </div>
      <Controls g={g} />
      {!g.panel && log && (
        <div className="rdCall" role="status">
          <Radio size={17} />
          {log}
        </div>
      )}
      <Panels g={g} />
      {(t < g.until || (!g.panel && j.error)) && (
        <div className="rdToast" role="status">
          {t < g.until ? g.flash : j.error}
        </div>
      )}
    </>
  )
}
export default function Road() {
  const [g] = useState(() => new Session())
  const [, update] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null),
    flat = useRef<HTMLCanvasElement>(null)
  const [loaded, load] = useState(false)
  const [failed, fail] = useState(false)
  useEffect(() => {
    document.title = '末日公路 · 万界中枢'
    let left = false,
      frame = 0,
      then = 0,
      hud = 0,
      idle = 0
    g.invalid = () => {
      if (!left) update((n) => n + 1)
    }
    function render(now: number) {
      const dt = Math.min(0.2, (now - (then || now)) / 1000)
      then = now
      if (!document.hidden) {
        g.tick(dt)
        const s = g.s
        if (!g.frozen || now - idle > 100) {
          const shown = { ...s, neighbors: g.j.neighbors }
          if (!visible(s, s.ally)) shown.ally = { ...s.ally, hp: 0 }
          if (!visible(s, s.foe)) shown.foe = { ...s.foe, hp: 0 }
          g.view!.render(shown)
          idle = now
        }
        if (now - hud > 85) {
          g.invalid()
          hud = now
        }
      }
      frame = requestAnimationFrame(render)
    }
    const begin = async () => {
      try {
        const mod = await import('./scene')
        if (left) return
        if (!canvas.current?.getContext('webgl2', { antialias: true })) throw Error('WebGL')
        g.view = mod.createScene(canvas.current)
      } catch (e) {
        const mod = await import('./flat')
        if (left) return
        g.fallback = true
        g.view = mod.createFlat(flat.current!)
      }
      load(true)
      frame = requestAnimationFrame(render)
    }
    void begin().catch(() => fail(true))
    const store = () => {
      g.stop()
      g.j.save()
    }
    const hide = () => {
      if (document.hidden) {
        if (!g.ready) g.s.paused = true
        g.abort()
        store()
        g.audio?.update(true, g.s)
      }
      then = 0
    }
    const blur = () => g.stop()
    window.addEventListener('keydown', g.keysDown)
    window.addEventListener('keyup', g.keysUp)
    window.addEventListener('pagehide', store)
    window.addEventListener('blur', blur)
    document.addEventListener('visibilitychange', hide)
    return () => {
      left = true
      cancelAnimationFrame(frame)
      g.view?.dispose()
      g.abort()
      g.audio?.close()
      window.removeEventListener('keydown', g.keysDown)
      window.removeEventListener('keyup', g.keysUp)
      window.removeEventListener('pagehide', store)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [g])
  function aim(e: PE) {
    const a = g.view?.ground(e.clientX, e.clientY)
    g.pointer.aim = a || null
    return a
  }
  function pointer(e: PE) {
    if (!loaded || g.panel || g.s.driving) return
    const a = aim(e)
    if (!a) return
    if (g.ready) g.start()
    if (e.button === 2 || e.pointerType === 'touch') {
      g.go(a)
      return
    }
    if (g.s.paused) g.action({ id: 'fire', label: '射击', point: a })
    else {
      g.pointer.fire = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }
  return (
    <main
      className={'rdApp ' + (!g.s.driving ? 'onFoot' : '') + (g.panel ? ' rdModal' : '')}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="rdStage"
        onPointerMove={(e) => {
          aim(e)
          g.aiming = true
        }}
        onPointerLeave={() => {
          g.aiming = false
          g.pointer.aim = null
        }}
        onPointerDown={pointer}
        onLostPointerCapture={() => (g.pointer.fire = false)}
      >
        <canvas ref={canvas} hidden={g.fallback} aria-label="公路实景" />
        <canvas ref={flat} hidden={!g.fallback} aria-label="公路俯视地图" />
      </div>
      {loaded ? (
        <Hud g={g} />
      ) : (
        <div className="rdWait">
          <Mountain size={60} />
          <b>末日公路</b>
          {failed ? <a href="#gates">实景加载失败，回到万界中枢</a> : '正在装载公路…'}
        </div>
      )}
    </main>
  )
}
