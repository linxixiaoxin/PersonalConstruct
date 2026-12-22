import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Check,
  Pause,
  Play,
  Map,
  Navigation,
  Footprints,
  CarFront,
  FileText,
  X,
  Route,
  Flag,
  CircleHelp,
} from 'lucide-react'
import { actor } from '../types'
import { dist } from '../simGeometry'
import { Journey } from '../world'
import { center, lane, metres, north, places, type Place } from './route'
import { createTrip, dt, type Trip } from './trip'
import { view } from './view'
import { PeopleHud, ResidentsPanel } from './People'
import './g17.css'

function session(t: Trip, j: Journey, canvas: HTMLCanvasElement, refresh: () => void) {
  const scene = view(canvas)
  const held = new Set<string>()
  const s = t.s
  let last = performance.now(),
    acc = 0,
    id = 0,
    display = 0,
    saved = s.time,
    redraw = false
  const resize = new ResizeObserver(() => {
    redraw = true
  })
  resize.observe(canvas)
  const app = {
    modal: '',
    labels: scene.labels,
    who: -1,
    tab: 'local',
    follow: -1,
    note: null as Place | null,
    fault: '',
    started: false,
    show(name: string) {
      this.modal = name
      held.clear()
      refresh()
    },
    board(tab = 'local') {
      this.who = -1
      this.tab = tab
      if (tab === 'wire') t.people.away = 0
      this.show('people')
    },
    visit(id: number) {
      const p = t.people.data.people[id]
      if (!p) return
      if (t.people.meet(s, id)) {
        this.follow = -1
        this.who = id
        this.tab = 'local'
        t.autoWalk = undefined
        this.show('people')
        this.save()
        return
      }
      const dest = t.people.pose(id)
      if (!s.driving && !p.journey && dist(s.hero, dest) < 55) {
        const dir = dest.x >= places[p.at].x ? -1 : 1
        t.walk({ x: dest.x + dir * 1.15, y: dest.y })
        this.follow = id
        this.show('')
      } else {
        this.who = id
        this.show('people')
      }
    },
    save() {
      t.people.save()
      try {
        localStorage.setItem(key(j), t.snapshot())
      } catch {
        this.fault = '本机存储不可用，当前进度尚未保存'
      }
      saved = s.time
    },
    start() {
      if (!this.started && s.driving && s.car.y === 0) t.cruise()
      this.started = true
      s.paused = false
    },
    enter(place: Place) {
      this.save()
      if (!j.travel(place.id) || j.error) {
        this.fault = j.error || '暂时无法进入该章节'
        refresh()
        return
      }
      location.hash = 'road'
    },
    action(code: string) {
      if (this.modal) {
        if (['Escape', 'KeyM', 'Space', 'KeyF', 'KeyN', 'KeyQ'].includes(code)) this.show('')
        return
      }
      if (code === 'KeyN') this.board()
      if (code === 'KeyQ') {
        const person = t.people
          .visible(s)
          .filter((p) => !t.people.data.people[p.id].journey)
          .sort((a, b) => dist(a, s.hero) - dist(b, s.hero))[0]
        if (person && !s.driving) this.visit(person.id)
        else this.board()
      }
      if (code === 'KeyM') this.show('map')
      if (code === 'KeyH') this.show('help')
      if (code === 'Space') {
        if (s.paused) this.start()
        else s.paused = true
        held.clear()
      }
      if (code === 'KeyE') {
        this.follow = -1
        t.mount()
        this.save()
      }
      if (code === 'KeyR') {
        if (s.car.cruise) {
          s.car.cruise = false
          t.say('已手动接管')
        } else t.cruise()
      }
      if (code === 'KeyF') {
        this.follow = -1
        const record = t.reading
        if (record && !t.records.includes(record.id)) {
          t.interact()
          this.note = record
          this.show('record')
          this.save()
        } else t.interact()
      }
      if (code === 'KeyT') s.speed = s.speed === 1 ? 2 : s.speed === 2 ? 4 : 1
      if (!s.paused) this.started = true
      refresh()
    },
    hold(code: string) {
      if (this.modal) return
      this.follow = -1
      s.paused = false
      this.started = true
      held.add(code)
    },
    lift(code: string) {
      held.delete(code)
    },
    close() {
      this.save()
      cancelAnimationFrame(id)
      resize.disconnect()
      scene.dispose()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('pagehide', blur)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pageshow', visibility)
      canvas.removeEventListener('pointerdown', pick)
    },
  }
  const move = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyX', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
  function down(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (['Space', ...move].includes(e.code)) e.preventDefault()
    if (e.repeat) return
    if (move.includes(e.code)) app.hold(e.code)
    else app.action(e.code)
  }
  function up(e: KeyboardEvent) {
    app.lift(e.code)
  }
  function blur() {
    held.clear()
    s.paused = true
    app.save()
    refresh()
  }
  function visibility() {
    if (document.hidden) {
      blur()
      t.people.hide()
    } else {
      t.people.resume()
      redraw = true
      refresh()
    }
  }
  function pick(e: PointerEvent) {
    if (s.driving || app.modal) return
    app.follow = -1
    const p = scene.pick(e.clientX, e.clientY)
    if (p) t.walk(p)
  }
  function frame(now: number) {
    const elapsed = Math.max(0, Math.min(0.25, (now - last) / 1000))
    last = now
    if (!s.paused && !app.modal) {
      acc += elapsed * s.speed
      const on = (a: string, b: string) => Number(held.has(a) || held.has(b))
      const input = {
        x: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
        y: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'),
        brake: held.has('KeyX'),
      }
      while (acc >= dt) {
        t.tick(input)
        acc -= dt
      }
      if (app.follow !== -1) {
        if (t.people.nearby(s, app.follow)) app.visit(app.follow)
        else if (!t.autoWalk || t.people.data.people[app.follow].journey) {
          t.autoWalk = undefined
          app.follow = -1
          t.say('对方已经离开，按 N 查看值班表。')
        }
      }
      if (s.time - saved > 5) app.save()
      if (now - display > 85) {
        display = now
        refresh()
      }
    }
    if (!app.modal && (!s.paused || redraw)) {
      scene.draw(t)
      redraw = false
    }
    id = requestAnimationFrame(frame)
  }
  scene.draw(t)
  id = requestAnimationFrame(frame)
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  window.addEventListener('pagehide', blur)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pageshow', visibility)
  canvas.addEventListener('pointerdown', pick)
  return app
}
function key(j: Journey) {
  return 'gates.road.g17.v1.' + j.lineId + '.' + j.hero.id
}
export type Game = { t: Trip; j: Journey; app: ReturnType<typeof session> }

function Radar({ t }: Pick<Game, 't'>) {
  const s = t.s,
    p = actor(s),
    c = s.car
  const u = s.driving ? 1.12 : 2.35
  const coords = (x: number, y: number) => (x - p.x) * u + ',' + (p.y - y) * u
  const points = (stop?: Place) =>
    Array.from({ length: 61 }, (_, i) => {
      const y = p.y + (i - 30) * 3
      return coords(stop ? lane(y, stop) : center(y), y)
    }).join(' ')
  const b = t.near
  return (
    <svg viewBox="-68 -68 136 136" aria-hidden="true">
      <rect x="-68" y="-68" width="136" height="136" fill="#e8d6b3" />
      <g fill="none" strokeLinejoin="round">
        <polyline points={points(b)} stroke="#fff4dc" strokeWidth={7 * u} />
        <polyline points={points()} stroke="#40595a" strokeWidth={12 * u} />
        <polyline points={points()} stroke="#ffd268" strokeDasharray="3 3" />
      </g>
      <rect
        x={(b.x - p.x - b.w / 2) * u}
        y={(p.y - b.y - b.d / 2) * u}
        width={b.w * u}
        height={b.d * u}
        fill={b.sign}
        stroke="white"
        strokeWidth={1.8}
      />
      {t.people.visible(s).map((person) => (
        <circle
          key={person.id}
          cx={(person.x - p.x) * u}
          cy={(p.y - person.y) * u}
          r={3.3}
          fill="#088470"
          stroke="white"
        />
      ))}
      {!s.driving && <circle cx={(c.x - p.x) * u} cy={(p.y - c.y) * u} r={5} fill="#173f40" stroke="white" />}
      <path
        d="M0 -10 L8 8 L0 4 L-8 8Z"
        fill="#f55c28"
        stroke="#fff"
        strokeWidth="2"
        transform={'rotate(' + ((s.driving ? c : s.hero).angle * 180) / Math.PI + ')'}
      />
      <text
        x="0"
        y="-51"
        fill="#14383d"
        stroke="#fffae9"
        strokeWidth="2.5"
        paintOrder="stroke"
        textAnchor="middle"
        fontWeight="900"
        fontSize="12"
      >
        N
      </text>
    </svg>
  )
}
function Dialog({ t, j, app }: Game) {
  const s = t.s,
    a = actor(s),
    note = app.note
  const route = Array.from({ length: 201 }, (_, i) => center(i * 20) * 0.37 + 65 + ',' + (410 - i * 2)).join(
    ' ',
  )
  const close = () => app.show('')
  const read = (p: Place) => {
    app.note = p
    app.show('record')
  }
  return (
    <div className="g17Overlay" onClick={close}>
      <section role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <header>
          <b>
            {app.modal === 'map' ? '北境走廊 · 全线地图' : app.modal === 'help' ? '驾驶与探索' : note?.name}
          </b>
          <button aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </header>
        {app.modal === 'map' ? (
          <>
            <div className="g17Atlas">
              <svg viewBox="0 0 130 420" preserveAspectRatio="none">
                <polyline points={route} stroke="#d5c5a9" strokeWidth="13" fill="none" />
                <polyline points={route} stroke="#274a4e" strokeWidth="8" fill="none" />
                <polyline
                  points={route}
                  stroke="#ffe8a3"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  fill="none"
                />
                {places.map((p) => (
                  <circle
                    key={p.id}
                    cx={center(p.y) * 0.37 + 65}
                    cy={410 - p.y / 10}
                    r="8"
                    stroke="white"
                    strokeWidth="2"
                    fill={p.sign}
                  />
                ))}
                <circle
                  cx={a.x * 0.37 + 65}
                  cy={410 - a.y / 10}
                  r="5.5"
                  fill="#fb722e"
                  stroke="white"
                  strokeWidth="2"
                />
              </svg>
              <div>
                {[...places].reverse().map((p) => (
                  <div className="g17Row" key={p.id}>
                    <div>
                      <b>
                        0{p.id + 1}　{p.name}
                      </b>
                      <small>
                        {p.y > a.y ? '北' : '南'} · {metres(p.y - a.y)}　{j.sites[p.id].name}
                        <br />
                        {
                          t.people.data.people.filter((person) => !person.journey && person.at === p.id)
                            .length
                        }{' '}
                        人在站
                      </small>
                    </div>
                    {t.records.includes(p.id) && (
                      <button aria-label={'查看' + p.ledger} onClick={() => read(p)}>
                        <FileText size={16} />
                      </button>
                    )}
                    <button
                      disabled={!s.driving}
                      onClick={() => {
                        t.next = p.id
                        close()
                        t.cruise(p.id)
                        app.started = true
                      }}
                    >
                      导航
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <p>
              橙点是你的位置。导航沿车头方向巡航，若要折返请先手动掉头。车停在路肩后，按 E 下车，按 F
              走进建筑。
            </p>
          </>
        ) : app.modal === 'help' ? (
          <>
            <p>
              <b>人物</b>　按 N 看值班表、人物关系和沿线广播。下车后点击姓名或按 Q 走近交谈。每 15
              秒为站点的一小时，暂停时居民也会停下。离线结算可在广播页关闭。
            </p>
            <p>
              <b>驾驶</b>　WASD 或方向键手动接管，X 刹车，R
              切换巡航。开过站后可以手动掉头，从地图选择返程站点。
            </p>
            <p>
              <b>步行</b>　E 上下车。方向键或点击地面行走，F
              前往调查点、阅读档案或返回车旁。五份档案可从地图重读。
            </p>
            <p>
              <b>站口信号灯</b>
              　黄灯表示等待物资，绿灯表示上次救援成功，红灯表示受阻。冰湖救援失败后，桥上巡航会自动限速。
            </p>
            <p>
              <b>时间</b>　空格暂停，T 切换 1、2、4 倍速，M
              打开地图。国道探索自动保存，单独记录当前角色的位置和档案。副本里的车辆、资源和时间仅在进入章节后按原规则结算。
            </p>
          </>
        ) : (
          note && (
            <>
              <h2>{note.ledger}</h2>
              <p>{note.record}</p>
              {t.people.data.news.some((item) => item.site === note.id) && (
                <p>
                  <b>站点近况</b>　{t.people.data.news.find((item) => item.site === note.id)?.line}
                </p>
              )}
              <p>
                {t.records.length === 5
                  ? '全线五份记录已集齐。你可以返回调查其他站点，或进入已解锁的章节。'
                  : '已收录 ' + t.records.length + ' / 5　·　可在地图中重读'}
              </p>
              {dist(a, note) < 26 &&
                (j.sites[note.id].unlocked ? (
                  <button className="primary" onClick={() => app.enter(note)}>
                    进入副本 · {j.sites[note.id].name} <ArrowUpRight size={17} />
                  </button>
                ) : (
                  <p>完成前一站的剧情任务后可在这里进入副本。</p>
                ))}
              <button onClick={close}>继续探索</button>
            </>
          )
        )}
        {app.fault && <p>{app.fault}</p>}
        <footer>
          <a href="#road">返回章节现场</a>
          <a href="#gates">回到万界中枢</a>
        </footer>
      </section>
    </div>
  )
}
function Hud({ t, j, app }: Game) {
  const s = t.s,
    c = s.car,
    b = t.near,
    p = actor(s),
    nearCar = dist(c, p) < 3.5
  const arrived = s.driving && dist(c, t.destination.checkpoint) < 5 && Math.abs(c.velocity) < 0.6
  const canRead = !!t.reading && !t.records.includes(b.id)
  const goBack = dist(b, p) > 65 || t.records.includes(b.id)
  const stop = () => app.action('Space')
  const hot = (code: string) => () => app.action(code)
  const move = (code: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      app.hold(code)
    },
    onPointerUp: () => app.lift(code),
    onLostPointerCapture: () => app.lift(code),
  })
  return (
    <>
      <div className="g17Info">
        <button onClick={() => app.show('map')}>
          <span className="badge">
            <Route size={20} />
            G17
          </span>
          <span>
            <small>末日公路　/　北境走廊</small>
            <b>{s.driving ? t.destination.name : b.name}</b>
          </span>
        </button>
        <div className="g17Distance">
          <Flag size={15} />
          {s.driving
            ? arrived
              ? '已停靠'
              : metres(dist(c, t.destination.checkpoint))
            : t.here
              ? '已进入建筑'
              : metres(dist(p, b))}
          <i /> 档案 {t.records.length}/5
        </div>
      </div>
      <div className="g17Tools">
        <button title="暂停或继续（空格）" onClick={stop}>
          {s.paused ? <Play /> : <Pause />}
        </button>
        <button title="速度（T）" onClick={hot('KeyT')}>
          {s.speed}×
        </button>
        <button title="地图（M）" onClick={hot('KeyM')}>
          <Map />
        </button>
        <button title="操作帮助（H）" onClick={hot('KeyH')}>
          <CircleHelp />
        </button>
      </div>
      <div className="g17Track">
        <div>
          {places.map((v) => (
            <i
              key={v.id}
              style={{
                left: (v.y / north) * 100 + '%',
                background: t.records.includes(v.id) ? '#83f4c7' : '',
              }}
            />
          ))}
          <b style={{ left: Math.min(100, Math.max(0, (p.y / north) * 100)) + '%' }} />
        </div>
      </div>
      <div className="g17Meter">
        {s.driving ? (
          <>
            <strong>
              {Math.round(Math.abs(c.velocity) * 3.6)
                .toString()
                .padStart(2, '0')}
            </strong>
            <div>
              <small>KM/H　·　{t.surface}</small>
              <b>{s.paused ? (c.y === 0 ? '准备出发' : '已暂停') : c.cruise ? '自动巡航' : '手动驾驶'}</b>
            </div>
          </>
        ) : (
          <>
            <Footprints />
            <div>
              <small>步行探索</small>
              <b>房车 {metres(dist(c, p))}</b>
            </div>
          </>
        )}
      </div>
      <button className="g17Radar" aria-label="全线地图" onClick={hot('KeyM')}>
        <Radar t={t} />
        <span>地图　M</span>
      </button>
      <div className="g17Action">
        {(app.fault || (t.message && s.time < t.until)) && <span>{app.fault || t.message}</span>}
        {s.paused ? (
          <button className="primary" onClick={stop}>
            <Play size={18} fill="currentColor" />
            {!app.started && c.y === 0 ? '驶入北境走廊' : '继续探索'}
            <kbd>空格</kbd>
          </button>
        ) : s.driving ? (
          <div>
            {Math.abs(c.velocity) < 0.6 && (
              <button className="primary" onClick={hot('KeyE')}>
                <Footprints />
                下车<kbd>E</kbd>
              </button>
            )}
            <button onClick={hot('KeyR')}>
              <Navigation />
              {c.cruise ? '接管' : arrived && b.id < 4 ? '下一站' : '巡航'}
              <kbd>R</kbd>
            </button>
          </div>
        ) : (
          <div>
            {nearCar && (
              <button className={goBack ? 'primary' : ''} onClick={hot('KeyE')}>
                <CarFront />
                上车<kbd>E</kbd>
              </button>
            )}
            {(!goBack || !nearCar) && (
              <button className="primary" onClick={hot('KeyF')}>
                {canRead ? <FileText /> : t.autoWalk ? <Check /> : <Footprints />}
                {canRead ? '查看' + b.ledger : t.autoWalk ? '行进中' : goBack ? '返回车旁' : '走进' + b.name}
                <kbd>F</kbd>
              </button>
            )}
            {t.records.includes(b.id) && dist(p, b) < 26 && !nearCar && (
              <button
                onClick={() => {
                  app.note = b
                  app.show('record')
                }}
              >
                档案
              </button>
            )}
          </div>
        )}
        <small>{s.driving ? 'WASD 驾驶　X 刹车　M 地图' : '方向键或点地面行走　E 上下车'}</small>
      </div>
      {!s.paused && (
        <div className="g17Pad">
          <div>
            <button aria-label="左" {...move('KeyA')}>
              <ChevronLeft />
            </button>
            <button aria-label="右" {...move('KeyD')}>
              <ChevronRight />
            </button>
          </div>
          <div>
            {s.driving && <button {...move('KeyX')}>刹车</button>}
            <button aria-label="后退" {...move('KeyS')}>
              <ChevronDown />
            </button>
            <button aria-label="前进" {...move('KeyW')}>
              <ChevronUp />
            </button>
          </div>
        </div>
      )}
      <PeopleHud t={t} j={j} app={app} />
      {app.modal === 'people' ? (
        <ResidentsPanel t={t} j={j} app={app} />
      ) : (
        app.modal && <Dialog t={t} j={j} app={app} />
      )}
    </>
  )
}
export default function G17() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [game, set] = useState<Game>()
  const [error, fail] = useState(false)
  const [, refresh] = useState(0)
  useEffect(() => {
    let off = false,
      t: Trip | undefined,
      app: Game['app'] | undefined
    async function run() {
      const j = new Journey()
      let saved = null
      try {
        saved = localStorage.getItem(key(j))
      } catch {}
      t = await createTrip(saved)
      if (off) {
        t.dispose()
        return
      }
      let storage: Storage | undefined
      try {
        storage = localStorage
      } catch {}
      t.people.attach(storage, j.lineId, j.hero.id)
      app = session(t, j, canvas.current!, () => refresh((x) => x + 1))
      set({ t, j, app })
    }
    run().catch((e) => {
      console.error(e)
      if (!off) fail(true)
    })
    return () => {
      off = true
      app?.close()
      t?.dispose()
    }
  }, [])
  return (
    <main className="g17" data-engine={game?.t.mode}>
      <canvas ref={canvas} aria-label="北境走廊实景" />
      {game ? (
        <Hud {...game} />
      ) : (
        <div className="g17Load">
          {error ? (
            <>
              场景启动失败，请检查浏览器是否已启用 WebGL 2。 <a href="#road">返回章节</a>
            </>
          ) : (
            '正在装载北境走廊…'
          )}
        </div>
      )}
    </main>
  )
}
