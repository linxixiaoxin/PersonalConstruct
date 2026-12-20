import { useEffect, useState, useRef } from 'react'
import {
  AudioLines,
  BookOpen,
  ChevronDown,
  CircleDot,
  Drama,
  LibraryBig,
  History,
  Orbit,
  Settings2,
  UsersRound,
  X,
} from 'lucide-react'
import { read, save } from '../model'
import { stateOf } from './engine'
import { setup } from './seed'
import { api, nameOf } from './shared'
import type { Account, Both, Choice, Data, Seat } from './shared'
import type { World, SaveInfo } from './engine'
import { Live } from './Live'
import { Inspect, Replay } from './Inspect'
import { Settings } from './Settings'
import { Theatre } from '../lab/Theatre'
import { Knowledge } from '../lab/Knowledge'
import { Observe } from '../lab/Observe'
import './world.css'
import '../lab/lab.css'

const nav = [
  ['live', '团体现场', CircleDot],
  ['cases', '案例剧场', Drama],
  ['people', '人物世界', UsersRound],
  ['replay', '经历回放', History],
  ['library', '动力知识库', LibraryBig],
  ['settings', '世界设定', Settings2],
] as const
const query = () => new URLSearchParams(location.hash.slice(1))
function tab() {
  if (query().get('world') === 'observe') return 'observe'
  return nav.find((x) => x[0] === query().get('world'))?.[0] || 'live'
}
const blank: Both = { me: '', pal: '' }
function activeDraft(id: string): Both {
  try {
    return JSON.parse(sessionStorage.getItem('circle-compose-' + id) || 'null') || blank
  } catch {
    return blank
  }
}
const error = (e: unknown) => (e instanceof Error ? e.message : '本机服务暂时不可用。')
export function WorldApp() {
  const [w, world] = useState<World>(),
    [saves, records] = useState<SaveInfo[]>([]),
    [msg, issue] = useState(query().get('issue') || '')
  const [route, setRoute] = useState(location.hash)
  const params = new URLSearchParams(route.slice(1))
  const [view, page] = useState<string>(tab),
    [at, seek] = useState(0),
    [start, pair] = useState(['Z', 'X'])
  const [seat, sit] = useState<Seat>('me'),
    [ids, bind] = useState<Both>(() => read('seats', blank)),
    [accounts, users] = useState<Account[]>([])
  const [model, setModel] = useState(''),
    [models, options] = useState<Choice[]>([]),
    [reload, refresh] = useState(0)
  const [busy, lock] = useState(false),
    [thinking, think] = useState(false),
    [remaining, count] = useState(0),
    [cap, max] = useState(6),
    [delay, gap] = useState(7)
  const [dialog, show] = useState(''),
    [drafts, write] = useState<Both>(blank)
  const control = useRef<AbortController | null>(null),
    saving = useRef(false)
  const account = accounts.find((x) => x.id === ids[seat])
  const dual = w?.people.some((p) => p.id === 'pal')
  const ready =
    !!account?.enabled &&
    !!model &&
    (!dual ||
      (ids.me !== ids.pal &&
        accounts.some((x) => x.enabled && x.id === ids[seat === 'pal' ? 'me' : 'pal'])))
  function stop() {
    count(0)
    if (control.current) {
      control.current.abort()
      control.current = null
      think(false)
    }
  }
  function go(v: string) {
    stop()
    show('')
    page(v)
    history.replaceState({}, '', '#world=' + v)
    setRoute(location.hash)
    document.querySelector('.cwPage')?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }
  function replay(pos: number) {
    seek(pos)
    go('replay')
  }
  function inspect(a: string, b?: string) {
    pair([a, b || ''])
    go('people')
  }
  function switchSeat(s: Seat) {
    stop()
    sit(s)
    setModel('')
    options([])
  }
  function assign(s: Seat, value: string) {
    stop()
    const x = { ...ids, [s]: value }
    bind(x)
    save('seats', x)
  }
  function accept(r: Data, reset = false) {
    if (r.accounts) users(r.accounts)
    const v = r.world
    if (!v) return
    world(v)
    save('activeWorld', v.id)
    seek(v.log.length)
    if (reset) {
      sit('me')
      write(activeDraft(v.id))
    }
    records((prev) => [
      {
        id: v.id,
        title: v.title,
        origin: v.origin,
        count: v.log.length,
        meetings: stateOf(v).meeting,
        updated: v.updated,
      },
      ...prev.filter((x) => x.id !== v.id),
    ])
  }
  useEffect(() => {
    document.title = '团体观察室 · 围坐现场'
    async function load() {
      try {
        const status = await api('status')
        records(status.saves)
        const stored = read('activeWorld', '')
        const current = status.saves.find((x) => x.id === stored) || status.saves[0]
        const r = current
          ? await api('get', { id: current.id })
          : await api('create', { demo: true, setup: setup() })
        accept(r)
        write(activeDraft(r.world.id))
        const q = query(),
          id = q.get('account')
        if (id) {
          const k = q.get('seat') === 'pal' ? 'pal' : 'me'
          const user = r.accounts.find((a) => a.id === id && a.signed)
          if (user) {
            if (id === ids[k === 'me' ? 'pal' : 'me'])
              issue('这个账号已绑定另一座位。请使用自己的 ChatGPT 账号。')
            else {
              assign(k, id)
              if (r.world.people.some((p) => p.id === k)) sit(k)
              if (user.enabled) show('welcome')
            }
          }
        }
        if (id || q.get('issue')) history.replaceState({}, '', '#world=settings')
      } catch (e) {
        issue(error(e))
      }
    }
    void load()
    const pause = () => {
      if (document.hidden) stop()
    }
    const move = () => {
      stop()
      show('')
      setRoute(location.hash)
      page(tab())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', move)
    window.addEventListener('pagehide', stop)
    document.addEventListener('visibilitychange', pause)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', pause)
      window.removeEventListener('hashchange', move)
      window.removeEventListener('pagehide', stop)
    }
  }, [])
  useEffect(() => {
    let current = true
    setModel('')
    options([])
    if (account?.enabled) {
      api('models', { account: account.id })
        .then((d) => {
          if (!current) return
          options(d.models)
          setModel(
            d.models.find((m) => m.id === read('choice-' + account.id, ''))?.id || d.models[0].id,
          )
        })
        .catch((e) => {
          if (current) issue(error(e))
        })
    }
    return () => {
      current = false
    }
  }, [account?.id, account?.enabled, reload, seat])
  async function act(op: string, p: object = {}) {
    if (saving.current) return
    stop()
    lock(true)
    saving.current = true
    issue('')
    try {
      const r = await api(op, { id: w?.id, rev: w?.log.length, seat, ...p })
      if (op === 'login') {
        location.assign(r.url)
        return
      }
      if (op === 'logout' && !r.confirmed)
        issue('本机凭据已移除，未确认远端撤销，请在 ChatGPT 设置中检查授权。')
      accept(r, op === 'get' || op === 'create' || op === 'fork')
      return r.world
    } catch (e) {
      issue(error(e))
    } finally {
      saving.current = false
      lock(false)
    }
  }
  async function next(auto = false) {
    if (!w || control.current || saving.current || document.hidden) return
    if (!ready) {
      show('connect')
      return
    }
    const c = new AbortController()
    control.current = c
    think(true)
    issue('')
    try {
      const r = await api(
        'next',
        { id: w.id, rev: w.log.length, seat, accounts: ids, model },
        c.signal,
      )
      if (control.current !== c) return
      accept(r)
      if (auto) count((v) => Math.max(0, v - 1))
    } catch (e) {
      if (control.current === c) {
        issue(error(e))
        count(0)
      }
    } finally {
      if (control.current === c) {
        think(false)
        control.current = null
      }
    }
  }
  useEffect(() => {
    if (!remaining || thinking || view !== 'live' || !ready || busy) return
    const timer = setTimeout(() => void next(true), delay * 1000)
    return () => clearTimeout(timer)
  }, [remaining, thinking, view, ready, busy, w, delay])
  useEffect(() => {
    document.title = (nav.find((r) => r[0] === view)?.[1] || '现场观察手记') + ' · 团体观察室'
  }, [view])
  if (!w && msg && (view === 'library' || view === 'cases'))
    return (
      <div className="cw">
        <header className="cwHead simple">
          <a href="/#atlas=nights">阅读书架</a>
          <a href="#world=cases">案例剧场</a>
          <a href="#world=library">动力知识库</a>
        </header>
        {view === 'library' ? (
          <Knowledge offline key={route} params={params} />
        ) : (
          <Theatre busy={false} goLive={() => go('live')} params={params} />
        )}
      </div>
    )
  if (!w)
    return (
      <div className="cwWaiting">
        <Orbit size={36} />
        <h2>{msg ? '团体观察室' : '正在入座…'}</h2>
        {msg && (
          <>
            <p>{msg}</p>
            <p>互动现场需要本机服务。静态版可以进入剧场、知识库或书架。</p>
            <a href="/#world=cases">案例剧场</a>
            <a href="/#world=library">动力知识库</a>
            <a href="/#atlas=nights">打开群像总览</a>
            <a href="/#atlas=jury">十二怒汉</a>
            <button onClick={() => location.reload()}>重新载入</button>
          </>
        )}
      </div>
    )
  function updateDraft(id: string, updated: Both) {
    write(updated)
    try {
      sessionStorage.setItem('circle-compose-' + id, JSON.stringify(updated))
    } catch {}
  }
  const common = { w, busy, act, goLive: () => go('live') }
  const settings = () => go('settings')
  return (
    <div className="cw">
      <header className="cwHead">
        <button className="cwBrand" onClick={common.goLive}>
          <span>
            <Orbit size={25} />
          </span>
          团体观察室
        </button>
        <nav>
          {nav.map(([key, title, Icon]) => (
            <button
              key={key}
              aria-label={title}
              className={view === key || (view === 'observe' && key === 'live') ? 'on' : ''}
              onClick={() => (key === 'replay' ? replay(w.log.length) : go(key))}
            >
              <Icon size={17} />
              <span className="cwNavLong">{title}</span>
              <span className="cwNavShort">
                {
                  {
                    live: '现场',
                    cases: '剧场',
                    people: '人物',
                    replay: '回放',
                    library: '知识库',
                    settings: '设定',
                  }[key]
                }
              </span>
            </button>
          ))}
        </nav>
        <div className="cwUtilities">
          <a href="/#atlas=nights" onClick={stop}>
            <BookOpen size={17} />
            书架
          </a>
          {dual ? (
            <button onClick={() => switchSeat(seat === 'me' ? 'pal' : 'me')} title="切换玩家">
              <UsersRound size={16} />
              {nameOf(w, seat)} · 换座
            </button>
          ) : (
            <button onClick={settings}>
              <i className={ready ? 'connected' : ''} />
              {ready ? '已连接' : '连接 GPT'}
              <ChevronDown size={14} />
            </button>
          )}
        </div>
      </header>
      {msg && (
        <div className="cwIssue" role="alert">
          {msg}
          {msg.includes('限额') && (
            <a href="https://chatgpt.com/#settings/Usage" target="_blank" rel="noreferrer">
              查看用量
            </a>
          )}
          <button onClick={() => location.reload()}>重新载入</button>
          <button aria-label="关闭提示" onClick={() => issue('')}>
            <X size={16} />
          </button>
        </div>
      )}
      {view === 'library' ? (
        <Knowledge key={route} params={params} />
      ) : view === 'cases' ? (
        <Theatre
          {...common}
          params={params}
          prepare={(id, question) => updateDraft(id, { me: question, pal: '' })}
        />
      ) : view === 'observe' ? (
        <Observe key={w.id + seat} w={w} seat={seat} replay={replay} goLive={common.goLive} />
      ) : view === 'live' ? (
        <Live
          {...common}
          key={w.id + seat}
          seat={seat}
          stop={stop}
          thinking={thinking}
          remaining={remaining}
          observe={() => go('observe')}
          auto={() => show(ready ? 'auto' : 'connect')}
          next={() => next()}
          inspect={inspect}
          replay={replay}
          ready={ready}
          settings={settings}
          model={model}
          account={account?.label}
          draft={drafts[seat]}
          write={(v) => {
            const updated = { ...drafts, [seat]: v }
            updateDraft(w.id, updated)
          }}
        />
      ) : view === 'people' ? (
        <Inspect {...common} start={start} seat={seat} replay={replay} />
      ) : view === 'replay' ? (
        <Replay {...common} at={at} seek={seek} saves={saves} issue={issue} />
      ) : (
        <Settings
          {...common}
          seat={seat}
          ids={ids}
          saves={saves}
          accounts={accounts}
          models={models}
          model={model}
          setModel={(v) => {
            setModel(v)
            save('choice-' + account?.id, v)
          }}
          assign={assign}
          switchSeat={switchSeat}
          login={(s, id) => act('login', { seat: s, account: id })}
          logout={(id) => act('logout', { account: id })}
          refresh={() => refresh((x) => x + 1)}
        />
      )}
      {dialog && (
        <div
          className="cwBackdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) show('')
          }}
        >
          <section className="cwPane" role="dialog" aria-modal="true">
            <div className="cwRow">
              <h2>
                <AudioLines size={19} />
                {dialog === 'auto'
                  ? '让成员自由接话'
                  : dialog === 'welcome'
                    ? '已连接 ChatGPT'
                    : '让成员回应你'}
              </h2>
              <button
                autoFocus
                aria-label="关闭"
                onClick={() => show('')}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') show('')
                }}
              >
                <X size={19} />
              </button>
            </div>
            {dialog === 'auto' ? (
              <>
                <p>
                  本轮使用 {account?.label} 的 {model}
                  。每次接话单独消耗套餐额度。输入文字、切换视角、离开标签页或换座都会暂停。
                </p>
                <label>
                  最多接话 {cap} 次
                  <input
                    type="range"
                    min="1"
                    max="20"
                    value={cap}
                    onChange={(e) => max(+e.target.value)}
                  />
                </label>
                <label>
                  间隔 {delay} 秒
                  <input
                    type="range"
                    min="3"
                    max="30"
                    value={delay}
                    onChange={(e) => gap(+e.target.value)}
                  />
                </label>
                <button
                  className="cwPrimary"
                  onClick={() => {
                    show('')
                    count(cap)
                    void next(true)
                  }}
                >
                  开始接话
                </button>
              </>
            ) : (
              <>
                <p>
                  生成对白会使用所选 ChatGPT 账号的套餐额度。当前角色的设定和相关对话将发给
                  OpenAI。请勿输入真实团体成员的隐私。
                </p>
                {dual && <p>同屏双人请分别登录不同账号，换座后使用当下玩家的额度。</p>}
                <p>
                  <a href="https://chatgpt.com/#settings/Usage" target="_blank" rel="noreferrer">
                    查看 ChatGPT 用量 ↗
                  </a>
                </p>
                {dialog === 'welcome' ? (
                  <button className="cwPrimary" onClick={() => show('')}>
                    知道了
                  </button>
                ) : !account && !dual ? (
                  <button className="cwLogin" onClick={() => act('login', { seat })}>
                    Continue with ChatGPT
                  </button>
                ) : (
                  <button className="cwPrimary" onClick={settings}>
                    检查座位与模型
                  </button>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
