import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CircleHelp,
  Search,
  Share2,
  Users,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  BookOpen,
  BookOpenCheck,
  Menu,
  X,
  ArrowLeft,
  Link2,
  Eye,
  LockKeyhole,
  List,
  MessageSquare,
  NotebookPen,
  Globe,
  Lightbulb,
  Clock3,
  PanelRightClose,
  ArrowRight,
  Compass,
  BookMarked,
} from 'lucide-react'
import {
  start,
  names,
  night,
  events,
  titles,
  byNight,
  startPages,
  locate,
  all,
  tags,
  scenes,
  contextKind,
  charts,
  ids,
  range,
  fromLink,
  urlFor,
  clean,
  save,
  read,
  tokens,
  nick,
  searchable,
  type Position,
  type EventRow,
} from './model'
import { Orbit, Moon, Steps, Analysis, Arrow, Marker } from './Views'
import { Relations } from './relations/Relations'
import { Changes } from './process/Changes'
import { People } from './people/People'
import { Practice } from './practice/Practice'
import { Study } from './study/Study'
import { chapters, canRead } from './study/links'
import { useClub, RoomPanel, Notes } from './Club'
import './style.css'
import { Navigation, Shelf } from './atlas/Navigation'
import { Atlas } from './atlas/Atlas'
import { WorldApp } from './world/WorldApp'
const saved = read('read', { page: 45, pos: start })
const safePage = Math.min(273, Math.max(11, Math.trunc(+saved.page || 45)))
const known = clean(saved.pos)
const resume =
  events.get(known.id)!.end <= safePage
    ? known
    : clean({ id: all.filter((t) => t.end <= safePage).at(-1)!.id })
const initURL = new URLSearchParams(location.hash.slice(1))
const panels = ['互动记录', '多角度解读', '笔记与讨论']
const views = ['团体现场', '人物关系', '团体动力', '变化解读', '人物模型', '群像总览', '十二怒汉']
const entry =
  !location.hash && !read('seenAtlas', false) ? clean({ ...resume, view: 5, a: '', b: '' }) : resume
type Gate = { pos: Position; reason: string }
function App() {
  const [page, setPage] = useState(safePage)
  const [research, setResearch] = useState(false),
    [temp, setTemp] = useState('')
  const [pos, setPos] = useState<Position>(entry)
  const atlas = pos.view >= 5,
    jury = pos.view === 6
  const readingChanges = pos.view >= 3
  useEffect(() => {
    document.title = (jury ? '十二怒汉' : '忘忧十二夜') + ' · 团体观察室'
  }, [jury])
  const [playing, play] = useState(false),
    [speed, setSpeed] = useState(1)
  const [modal, setModal] = useState(''),
    [gate, setGate] = useState<Gate | null>(null)
  const [msg, message] = useState(''),
    [query, setQuery] = useState(''),
    [input, setInput] = useState(String(page))
  const [missingPg, missingPage] = useState('')
  const [wasStored, setStored] = useState(true)
  const [mobile, setMobile] = useState(false)
  const [back, setBack] = useState<Position | null>(null)
  const [returnTo, setReturn] = useState<Position | null>(null)
  const [pending, setPending] = useState<Position | null>(null)
  const [roomSaved, setRoomSaved] = useState<Position | null>(null)
  const [sceneMenu, setSceneMenu] = useState(false)
  const toastTimer = useRef(0)
  const toast = (m: string) => {
    message(m)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => message(''), 3100)
  }
  const modalBox = useRef<HTMLDialogElement>(null)
  function show(key: string) {
    play(false)
    setSceneMenu(false)
    if (key === 'progress') setInput(String(page))
    setModal(key)
  }
  function clearHash() {
    if (location.hash && location.hash !== '#reader') history.replaceState({ pos }, '', '#reader')
  }
  function close() {
    if (['gate', 'missing', 'club'].includes(modal)) clearHash()
    setGate(null)
    setModal('')
  }
  const e = events.get(pos.id)!,
    s = locate.get(e.id)!,
    n = s.night,
    si = byNight[n].indexOf(s)
  const limit = research ? 273 : page
  const max = temp === s.id ? Math.max(limit, s.end) : limit
  const visible = scenes.filter((t) => t.events[0].end <= limit || t.id === temp)
  const list = all.filter((t) => t.end <= limit || locate.get(t.id)?.id === temp)
  const reader = useRef(resume)
  const club = useClub({ ...pos, playing }, sync, toast)
  function sync(v: Position) {
    const next = clean(v)
    if (!events.has(v.id)) {
      toast('房间的互动记录版本不同，请更新页面')
      return
    }
    if (events.get(next.id)!.end > limit && locate.get(next.id)?.id !== temp) {
      setPending(next)
      return
    }
    if (next.id !== pos.id && temp && locate.get(next.id)?.id !== temp) setTemp('')
    setPending(null)
    setPos(pos.panel === 2 ? { ...next, panel: 2 } : next)
    play(false)
  }
  function unFollow(restore = true) {
    club.toggle(false)
    setPending(null)
    if (roomSaved && restore) {
      setPos(roomSaved)
      setTemp('')
      setReturn(null)
      setBack(null)
    }
    setRoomSaved(null)
  }
  function toggleFollow() {
    if (club.follow) {
      unFollow()
      return
    }
    play(false)
    setRoomSaved(temp ? returnTo || reader.current : pos)
    setTemp('')
    club.toggle(true)
  }
  function apply(v: Position, record = false, auto = false) {
    if (!auto) play(false)
    if (club.follow) {
      if (roomSaved) setBack(roomSaved)
      if (temp && roomSaved) setReturn(roomSaved)
      unFollow(false)
    }
    if (!gate) clearHash()
    const next = clean(v)
    if (
      record &&
      (locate.get(next.id) !== s ||
        (pos.view === 1 && pos.relation && next.view === 0) ||
        (pos.view === 4 && next.view !== 4) ||
        (atlas && next.view < 5)) &&
      !club.follow &&
      !temp
    ) {
      if (!back) setBack(pos)
    }
    if (record) {
      if (!temp && !club.follow) history.replaceState({ pos: clean(pos) }, '', '#reader')
      history.pushState({ pos: next }, '', '#reader')
    }
    setPos({ ...next, panel: v.panel === 2 ? 2 : next.panel })
  }
  function go(v: Partial<Position>, record = false, auto = false) {
    if (club.follow && Object.keys(v).length === 1 && v.panel !== undefined) {
      setPos({ ...pos, panel: v.panel })
      return
    }
    const val = { ...pos, ...v }
    const x = events.get(val.id)
    if (!x) return
    if (x.end > limit && locate.get(x.id)?.id !== temp) {
      setGate({ pos: val, reason: '这个位置超过了你的阅读进度' })
      show('gate')
      return
    }
    if (temp && locate.get(x.id)?.id !== temp) {
      setTemp('')
      setReturn(null)
      setBack(returnTo || reader.current)
    }
    apply(val, record, auto)
  }
  function jump(id: string, view = pos.view, opts: Partial<Position> = {}) {
    if (!events.has(id)) {
      toast('该位置已修订')
      return
    }
    const x = events.get(id)!,
      t = locate.get(id)!
    close()
    setSceneMenu(false)
    go(
      {
        id,
        view,
        tag: t.tag,
        a: tokens(x)[0] || pos.a,
        b: '',
        panel: pos.panel === 2 ? 0 : pos.panel,
        ...opts,
      },
      id !== pos.id || view !== pos.view,
    )
  }
  function chooseNight(i: number) {
    if (pos.view === 4) {
      jump(byNight[i][0].events[0].id, 4, { a: pos.a, b: pos.b, panel: 0 })
      setMobile(false)
      return
    }
    if (pos.view === 1 && pos.relation) {
      const first = byNight[i][0].events[0]
      jump(first.id, 1, { a: pos.a, b: pos.b, relation: pos.relation, fine: false, panel: 0 })
      setMobile(false)
      return
    }
    if (pos.view === 2 && pos.study === 'flow' && i) {
      jump(byNight[i][0].events[0].id, 2, { study: 'flow', panel: 0, fine: true })
      setMobile(false)
      return
    }
    if (pos.view === 2) {
      const chapter = chapters[i]
      const target = canRead(chapter, limit, s, max)
        ? chapter.steps[0].event
        : chapter.scene.events.at(-1)!
      jump(target.id, 2, { study: 'guide', fine: true, panel: 0 })
      setMobile(false)
      return
    }
    const t = byNight[i][0]
    jump(t.events[0].id, 0, { fine: false, panel: 0 })
    setMobile(false)
  }
  function selectView(view: number, opts: Partial<Position> = {}) {
    if (modal) close()
    if (view >= 5) {
      setBack(null)
      go(
        {
          view,
          a: '',
          b: '',
          panel: 0,
          metric: undefined,
          col: view === 6 ? (jury ? pos.col : 1) : pos.view === 5 ? pos.col : n || 1,
          ...opts,
        },
        true,
      )
      setMobile(false)
      return
    }
    const who = tokens(e)
    const at =
      pos.view === 5 && pos.col && pos.col !== n
        ? list.filter((x) => locate.get(x.id)?.night === pos.col).at(-1)
        : undefined
    go(
      {
        view,
        id: at?.id || e.id,
        a: jury ? 'X' : pos.view === 1 || readingChanges ? pos.a : who[0] || 'L',
        b: pos.view === 1 || pos.view === 4 || pos.view === 5 ? pos.b : '',
        tag: s.tag,
        relation: view === 1 ? (pos.view === 1 ? pos.relation : 'path') : undefined,
        study: view === 2 ? (research && s.night ? 'flow' : 'guide') : undefined,
        ...opts,
      },
      true,
    )
    setMobile(false)
  }
  function move(step: number, auto = false) {
    const next = pos.fine ? all[all.indexOf(e) + step] : scenes[scenes.indexOf(s) + step]?.events[0]
    if (!next) {
      play(false)
      return
    }
    if (auto && next.end > limit && locate.get(next.id)?.id !== temp) {
      play(false)
      toast('已到当前阅读进度')
      return
    }
    go({ id: next.id, tag: locate.get(next.id)!.tag }, false, auto)
  }
  function setRead(value: number, at?: Position) {
    const target = Math.min(273, Math.max(11, Math.floor(value || 11)))
    const end = all.filter((t) => t.end <= target).at(-1)!
    let v = at || {
      ...start,
      id: end.id,
      fine: false,
      panel: 0,
      tag: locate.get(end.id)!.tag,
      a: tokens(end)[0] || 'L',
    }
    if (!events.has(v.id) || events.get(v.id)!.end > target)
      v = { ...start, id: end.id, a: '', tag: locate.get(end.id)!.tag }
    setTemp('')
    setResearch(false)
    setPage(target)
    setBack(null)
    setReturn(null)
    setPending(null)
    apply(v)
    close()
  }
  function mode(v?: Position) {
    if (research) {
      setRead(page, reader.current)
      return
    }
    setResearch(true)
    setBack(null)
    setTemp('')
    setReturn(null)
    apply(v || pos)
    close()
  }
  function visit(q: URLSearchParams) {
    if (q.get('room')) {
      club.setCode(q.get('room')!)
      show('club')
      return
    }
    if (!q.has('at')) {
      // A study-only link keeps this reader's own page and selected interaction.
      if (q.has('atlas')) {
        setPos(
          clean({
            ...pos,
            view: q.get('atlas') === 'jury' ? 6 : 5,
            col: Number(q.get('n')),
            a: q.get('a') || '',
            b: q.get('b') || '',
            metric: q.get('metric') as Position['metric'],
            panel: 0,
          }),
        )
        setBack(null)
        setMobile(false)
        play(false)
      } else if (q.has('people')) {
        setPos(
          clean({
            ...pos,
            view: 4,
            a: q.get('people') || 'X',
            b: q.get('b') || '',
            desk: q.get('desk') as Position['desk'],
          }),
        )
        setMobile(false)
        play(false)
      } else if (q.has('changes')) {
        setPos(clean({ ...pos, view: 3, a: q.get('changes') || '', b: '' }))
        setMobile(false)
        play(false)
      } else if (q.has('study')) {
        setPos(clean({ ...pos, view: 2, study: q.get('study')! }))
        setMobile(false)
        play(false)
      }
      return
    }
    if (!events.has(q.get('at')!)) {
      const pg = Number(q.get('pg'))
      missingPage(Number.isInteger(pg) && pg >= 11 && pg <= 273 ? String(pg) : '')
      show('missing')
      return
    }
    const linked = fromLink(q)
    if (!read('opened', false) || events.get(linked.id)!.end > limit) {
      setGate({ pos: linked, reason: '有人与你分享了一段互动' })
      show('gate')
    } else {
      setTemp('')
      setBack(pos)
      setReturn(null)
      setPos(linked)
      play(false)
    }
  }
  useEffect(() => {
    visit(initURL)
    history.replaceState({ pos: entry }, '', location.href)
    save('opened', true)
    if (!location.hash || initURL.has('atlas')) save('seenAtlas', true)
  }, [])
  useEffect(() => {
    if (!research && !temp && !club.follow && !roomSaved && e.end <= page) {
      reader.current = pos
      setStored(save('read', { page, pos: { ...pos, panel: 0 } }))
    }
  }, [pos, page, research, temp, club.follow, roomSaved])
  useEffect(() => {
    if (!club.room && roomSaved) {
      setPos(roomSaved)
      setRoomSaved(null)
      setPending(null)
      setTemp('')
    }
  }, [club.room?.code])
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => move(1, true), (pos.fine ? 3200 : 6200) / speed)
    return () => clearTimeout(timer)
  }, [playing, pos, speed])
  useEffect(() => {
    if (modal) {
      if (!modalBox.current?.open) modalBox.current?.showModal()
    } else if (modalBox.current?.open) modalBox.current.close()
  }, [modal])
  useEffect(() => {
    const pop = (ev: PopStateEvent) => {
      if (location.hash && location.hash !== '#reader') {
        visit(new URLSearchParams(location.hash.slice(1)))
        return
      }
      if (ev.state?.pos) go(clean(ev.state.pos))
    }
    const key = (ev: KeyboardEvent) => {
      if (
        modal ||
        ev.target instanceof HTMLInputElement ||
        ev.target instanceof HTMLTextAreaElement ||
        ev.target instanceof HTMLSelectElement ||
        ev.ctrlKey ||
        ev.metaKey ||
        ev.altKey
      )
        return
      if (!readingChanges && ev.key === 'ArrowLeft') move(-1)
      if (atlas && ['ArrowLeft', 'ArrowRight'].includes(ev.key)) {
        ev.preventDefault()
        go({
          col: Math.max(
            1,
            Math.min(
              jury ? 8 : 12,
              (pos.col || (jury ? 1 : n || 1)) + (ev.key === 'ArrowRight' ? 1 : -1),
            ),
          ),
        })
      }
      if (!readingChanges && ev.key === 'ArrowRight') move(1)
      if (ev.key === 'Escape') {
        setSceneMenu(false)
        setMobile(false)
      }
      if (!readingChanges && ev.code === 'Space' && !(ev.target instanceof HTMLButtonElement)) {
        ev.preventDefault()
        play(!playing)
      }
      if (!jury && ev.key === '/') {
        ev.preventDefault()
        show('search')
      }
    }
    window.addEventListener('keydown', key)
    window.addEventListener('popstate', pop)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('popstate', pop)
    }
  })
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast('链接已复制')
    } catch {
      window.prompt('复制这个链接', text)
    }
  }
  function followBack() {
    if (temp) {
      const v = returnTo || reader.current
      setTemp('')
      setReturn(null)
      setBack(null)
      apply(v)
    } else if (back) {
      go(back)
      setBack(null)
    }
  }
  const props = { s, e, p: pos, limit: max, base: limit, visible, list, go, jump }
  const segment = s.events.filter((x) => x.end <= max)
  const total = pos.fine ? all.length : scenes.length,
    index = pos.fine ? all.indexOf(e) : scenes.indexOf(s)
  const recs = byNight[n]
  const currentTitle = s.end <= max ? s.title : '进行中的互动'
  const searchRows = query.trim()
    ? list.filter((x) => {
        const t = locate.get(x.id)!
        return (
          searchable(x) +
          ' ' +
          night(t.night) +
          (t.end <= limit ? t.title + ' ' + t.tag : '')
        ).includes(query.trim())
      })
    : []
  const room = club.room
  const nav = (
    <div className="navInner">
      <div className="navcap">
        <span>阅读目录</span>
        <button onClick={() => show('help')} aria-label="阅读说明">
          <CircleHelp size={16} />
        </button>
      </div>
      <div className="nightList">
        {titles.map((item, i) => (
          <button
            key={i}
            className={
              'night ' + (i === n ? 'active ' : '') + (startPages[i] > limit ? 'future' : '')
            }
            onClick={() => chooseNight(i)}
            aria-label={night(i)}
            aria-current={i === n ? 'page' : undefined}
          >
            <span className="moon">{i ? <Moon n={i} size={20} /> : <BookOpen size={18} />}</span>
            <span>{i ? night(i) : item}</span>
            {i > 0 && <small>{startPages[i] <= limit || i === n ? item : '未读'}</small>}
            {i === n ? (
              <span className="activeDot" />
            ) : startPages[i] > limit ? (
              <LockKeyhole size={12} />
            ) : null}
          </button>
        ))}
      </div>
      <button className="readingMark" onClick={() => show('progress')}>
        <span>
          <BookOpenCheck size={17} />
          阅读进度
          <ChevronRight size={14} />
        </span>
        <strong>
          {page} <small>/ 273 页</small>
        </strong>
        <i>
          <b style={{ width: (page / 273) * 100 + '%' }} />
        </i>
      </button>
    </div>
  )
  const jumpTo = (v: Position) => {
    setReturn(temp ? returnTo || reader.current : roomSaved || pos)
    setBack(null)
    setTemp(locate.get(v.id)!.id)
    apply(v)
    setGate(null)
    setModal('')
  }
  const holder = research ? '全书研究' : '阅读模式'
  return (
    <div className="app">
      <header className="siteHead">
        <button
          className="mobMenu icon"
          onClick={() => show(jury ? 'shelf' : 'nav')}
          aria-label={jury ? '书目' : '打开目录'}
        >
          <Menu />
        </button>
        <Navigation view={pos.view} poll={!!room?.poll} pick={selectView} show={show} />
        <div className="tools">
          <a className="goWorld" href="/#world=live">
            入座
          </a>
          <button className="openShelf" onClick={() => show('shelf')}>
            <BookMarked size={17} />
            <span>书架</span>
          </button>
          {!jury && (
            <button
              className="icon"
              title="搜索互动 /"
              aria-label="搜索互动"
              onClick={() => show('search')}
            >
              <Search size={19} />
            </button>
          )}
          <button aria-label="分享" className="sharebtn" onClick={() => show('share')}>
            <Share2 size={16} />
            <span>分享</span>
          </button>
          {(!jury || !!room) && (
            <button
              aria-label={room ? '查看读书会' : '读书会'}
              className="clubbtn"
              onClick={() => show('club')}
            >
              <Users size={17} />
              <span>{room ? '房间 · ' + room.people.length : '读书会'}</span>
            </button>
          )}
        </div>
      </header>
      <div
        className={'layout' + (readingChanges ? ' changeMode' : '') + (atlas ? ' isAtlas' : '')}
        hidden={modal === 'practice'}
      >
        {!readingChanges && <aside className="sidebar">{nav}</aside>}
        <main>
          {!atlas && (
            <div className="heading">
              {readingChanges ? (
                <strong>{pos.view === 4 ? '九个人的十二夜' : '人和团体怎样改变'}</strong>
              ) : (
                <div className="title">
                  <button className="nightTitle" onClick={() => show('nav')}>
                    <span>{night(n)}</span>
                    <ChevronDown size={15} />
                  </button>
                  {n > 0 && <h1>{titles[n]}</h1>}
                </div>
              )}
              <button
                className={'modebtn ' + (research ? 'research' : '')}
                onClick={() => show('progress')}
              >
                {research ? <Compass size={15} /> : <BookOpen size={15} />}
                {holder}
                <ChevronDown size={14} />
              </button>
            </div>
          )}
          {!research && (pos.view === 1 || pos.study === 'flow') && page < 273 && !club.follow && (
            <button className="showWhole" onClick={() => mode()}>
              <Compass size={14} />
              展开全书变化 · 保留第 {page} 页进度
              <ChevronRight size={13} />
            </button>
          )}
          {(temp || back || club.follow || !wasStored || room?.owner) && (
            <div className="banner">
              {club.follow ? (
                <>
                  <span>
                    {pending
                      ? '讲解已超出进度'
                      : club.offline
                        ? '重新连接中'
                        : room?.active
                          ? '跟随 ' + room.host + (room.pos.playing ? ' · 回放中' : ' · 已暂停')
                          : '等待主持人'}
                  </span>
                  {pending && (
                    <button
                      onClick={() => {
                        setTemp(locate.get(pending.id)!.id)
                        setPos(pending)
                        setPending(null)
                      }}
                    >
                      临时跟看
                    </button>
                  )}
                  <button onClick={toggleFollow}>退出跟随</button>
                </>
              ) : (
                <>
                  {(temp || back) && (
                    <button onClick={followBack}>
                      <ArrowLeft size={14} />
                      {temp ? '返回个人进度' : '回到之前的互动'}
                    </button>
                  )}
                  {room?.owner && (
                    <button onClick={() => show('club')}>
                      {club.offline ? '正在重新连接' : '正在主持 · ' + room.people.length + ' 人'}
                    </button>
                  )}
                  {!wasStored && <span>进度只能在本次会话保存</span>}
                </>
              )}
            </div>
          )}
          {atlas ? (
            <Atlas
              props={props}
              page={page}
              research={research}
              pick={selectView}
              progress={() => show('progress')}
              expand={club.follow ? undefined : mode}
            />
          ) : pos.view === 4 ? (
            <People
              props={props}
              expand={!research && page < 273 && !club.follow ? mode : undefined}
            />
          ) : readingChanges ? (
            <Changes
              props={props}
              expand={!research && page < 273 && !club.follow ? mode : undefined}
            />
          ) : pos.view === 0 ? (
            <Orbit {...props} />
          ) : pos.view === 1 ? (
            <Relations {...props} />
          ) : (
            <Study
              {...props}
              writeNote={(id) => {
                jump(id, 2, { panel: 2, fine: true })
                setMobile(true)
              }}
            />
          )}
          {!readingChanges && (
            <div className="player">
              <div className="sceneRow">
                <button className="sceneMenuBtn" onClick={() => setSceneMenu(!sceneMenu)}>
                  <List size={17} />
                  <span>
                    {String(si + 1).padStart(2, '0')} / {String(recs.length).padStart(2, '0')}
                  </span>
                  <strong>{currentTitle}</strong>
                  <ChevronDown size={15} />
                </button>
                <div className="segments">
                  {['整段', '逐步'].map((k, i) => (
                    <button
                      key={k}
                      className={+pos.fine === i ? 'on' : ''}
                      onClick={() => go({ fine: !!i })}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
              {sceneMenu && (
                <>
                  <button
                    className="scrim"
                    aria-label="关闭场景列表"
                    onClick={() => setSceneMenu(false)}
                  />
                  <div className="popList scroll">
                    {recs.map((v, i) => (
                      <button
                        key={v.id}
                        className={s === v ? 'on' : ''}
                        onClick={() => jump(v.events[0].id, 0)}
                      >
                        {String(i + 1).padStart(2, '0')}　
                        {v.end <= limit || (v === s && v.end <= max) ? v.title : '未读场景'}
                        <small>第 {v.page} 页</small>
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="transport">
                <div className="playBtns">
                  <button disabled={!index} aria-label="上一步" onClick={() => move(-1)}>
                    <SkipBack size={16} fill="currentColor" />
                  </button>
                  <button
                    className="play"
                    disabled={index === total - 1}
                    aria-label={playing ? '暂停' : '播放'}
                    onClick={() => {
                      if (club.follow) unFollow(false)
                      play(!playing)
                    }}
                  >
                    {playing ? (
                      <Pause fill="currentColor" size={17} />
                    ) : (
                      <Play fill="currentColor" size={17} />
                    )}
                  </button>
                  <button
                    disabled={index === total - 1}
                    aria-label="下一步"
                    onClick={() => move(1)}
                  >
                    <SkipForward fill="currentColor" size={16} />
                  </button>
                </div>
                <div className="track">
                  <input
                    type="range"
                    aria-label={pos.fine ? '段内动作' : '本轮场景'}
                    style={{
                      backgroundSize:
                        ((pos.fine ? s.events.indexOf(e) : si) /
                          Math.max(1, (pos.fine ? s.events : recs).length - 1)) *
                          100 +
                        '% 100%',
                    }}
                    min={0}
                    max={(pos.fine ? s.events : recs).length - 1}
                    value={pos.fine ? s.events.indexOf(e) : si}
                    onChange={(v) =>
                      jump(
                        pos.fine
                          ? s.events[+v.target.value].id
                          : recs[+v.target.value].events[0].id,
                      )
                    }
                  />
                </div>
                <button
                  className="speed"
                  title="切换回放速度"
                  aria-label="切换回放速度"
                  onClick={() =>
                    setSpeed(speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.75 : 1)
                  }
                >
                  {speed}×
                </button>
              </div>
            </div>
          )}
        </main>
        {!readingChanges && (
          <>
            <aside className={'details ' + (mobile ? 'expanded' : '')}>
              <div className="detailTop">
                <span className="recordMark">
                  <i />
                  {pos.fine
                    ? '动作 ' + (s.events.indexOf(e) + 1) + ' / ' + segment.length
                    : '现场手记'}
                </span>
                <button className="pageNum" onClick={() => show('source')}>
                  <BookOpen size={14} /> P.{' '}
                  {pos.fine ? range(e) : range({ page: s.page, end: Math.min(s.end, max) })}
                </button>
                <button aria-label="收起手记" className="mobClose" onClick={() => setMobile(false)}>
                  <X size={20} />
                </button>
              </div>
              <h2>{currentTitle}</h2>
              <div className="detailTabs">
                {panels.map((k, i) => (
                  <button
                    key={k}
                    className={pos.panel === i ? 'on' : ''}
                    onClick={() => go({ panel: i })}
                  >
                    {k}
                  </button>
                ))}
              </div>
              {pos.panel === 0 ? (
                <Steps {...props} />
              ) : pos.panel === 1 ? (
                <Analysis
                  {...props}
                  openStudy={(study) => {
                    go({ view: 2, study }, true)
                    setMobile(false)
                  }}
                />
              ) : (
                <Notes
                  club={club}
                  s={s}
                  e={e}
                  limit={max}
                  base={limit}
                  open={() => show('club')}
                  toast={toast}
                  jump={(id) => jump(id, 0, { panel: 2, fine: true })}
                />
              )}
              {pos.panel === 0 && (
                <button className="interpret" onClick={() => go({ panel: 1 })}>
                  <Lightbulb size={16} />
                  查看团体动力解读
                  <ArrowRight size={15} />
                </button>
              )}
            </aside>
            {mobile && (
              <button
                aria-label="收起手记"
                className="mobBackdrop"
                onClick={() => setMobile(false)}
              />
            )}
            <button
              className="mobileStrip"
              aria-label={'打开现场手记 · ' + nick(e.who) + ' · ' + e.text}
              onClick={() => setMobile(true)}
            >
              <div>
                <Marker k={e.kind} />
                <span>
                  {nick(e.who)} · {e.text}
                </span>
              </div>
              <ChevronRight size={17} />
            </button>
          </>
        )}
      </div>
      <dialog
        ref={modalBox}
        className={'modal ' + modal}
        onCancel={() => close()}
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) close()
        }}
      >
        {modal && (
          <div className="dialogIn">
            <div className="dialogTop">
              <h2>
                {
                  (
                    {
                      share: '分享此刻',
                      shelf: '团体观察室 · 书架',
                      practice: '观察训练',
                      club: '同步读书会',
                      gate: '阅读进度提醒',
                      nav: '探索十二夜',
                      progress: '阅读与研究',
                      source: '回到书中',
                      search: '查找互动',
                      help: '如何观察这个团体',
                      missing: '无法定位互动',
                    } as Record<string, string>
                  )[modal]
                }
              </h2>
              <button className="icon" onClick={close} aria-label="关闭">
                <X size={20} />
              </button>
            </div>
            {modal === 'nav' && nav}
            {modal === 'shelf' && (
              <>
                {!__CIRCLE_BUILD__ && <a href="/" style={{display:'inline-block',margin:'12px 24px'}}>← 忘忧十二夜首页</a>}
                <Shelf pick={selectView} />
              </>
            )}
            {modal === 'practice' && (
              <Practice props={props} club={club} progress={() => show('progress')} />
            )}
            {modal === 'progress' && (
              <>
                <div className="modes">
                  <button
                    className={!research ? 'on' : ''}
                    onClick={() => (research ? mode() : close())}
                  >
                    <BookOpen />
                    阅读模式<small>只看读过的内容</small>
                  </button>
                  <button
                    className={research ? 'on' : ''}
                    onClick={() => (!research ? mode() : close())}
                  >
                    <Compass />
                    全书研究<small>开放全部十二夜</small>
                  </button>
                </div>
                <p>
                  首次打开从第 45
                  页的目光交接开始。读到第几页，人物背景和解读就显示到哪里。全书研究期间保留原来的进度。
                </p>
                <label>
                  已读至 PDF 第{' '}
                  <input
                    type="number"
                    min="11"
                    max="273"
                    aria-label="已读页码"
                    value={input}
                    onChange={(v) => setInput(v.target.value)}
                  />{' '}
                  页
                </label>
                <input
                  type="range"
                  aria-label="阅读进度"
                  min={11}
                  max={273}
                  value={+input || 11}
                  onChange={(v) => setInput(v.target.value)}
                />
                <div className="actions">
                  <button className="secondary" onClick={() => setRead(11)}>
                    从访谈开始
                  </button>
                  <button
                    className="primary"
                    disabled={!Number.isInteger(+input) || +input < 11 || +input > 273}
                    onClick={() => setRead(+input)}
                  >
                    保存并跳转
                  </button>
                </div>
                <button className="linkrow" onClick={() => setRead(Math.max(11, e.end), pos)}>
                  把当前动作设为已读位置 · P. {e.end}
                  <Check size={15} />
                </button>
              </>
            )}
            {modal === 'gate' && gate && (
              <>
                <p>
                  {gate.reason}。目标在{night(locate.get(gate.pos.id)!.night)}
                  ，可能涉及未读内容。临时查看会保留你的进度。
                </p>
                <div className="actions">
                  <button className="secondary" onClick={() => jumpTo(gate.pos)}>
                    临时查看本段
                  </button>
                  <button className="primary" onClick={() => mode(gate.pos)}>
                    进入全书研究
                  </button>
                </div>
                <button
                  className="linkrow"
                  onClick={() => setRead(Math.max(page, locate.get(gate.pos.id)!.end), gate.pos)}
                >
                  读到这一段 · 已读至第 {Math.max(page, locate.get(gate.pos.id)!.end)} 页
                  <ChevronRight size={16} />
                </button>
              </>
            )}
            {modal === 'share' && (
              <>
                <p>
                  {atlas
                    ? jury
                      ? '十二怒汉 · 节点 ' + (pos.col || 1)
                      : '忘忧十二夜 · ' + night(pos.col || n || 1)
                    : night(n) + ' · ' + currentTitle + ' · ' + views[pos.view]}
                </p>
                <div className="url">{urlFor(pos)}</div>
                <button className="primary full" onClick={() => copy(urlFor(pos))}>
                  <Link2 size={16} />
                  复制定位链接
                </button>
                <p className="hint">
                  保留当前动作和视角，接收者沿用自己的进度。不会包含私人笔记或房间邀请码。
                  {['localhost', '127.0.0.1'].includes(location.hostname) &&
                    '当前链接只能在本机使用。'}
                </p>
              </>
            )}
            {modal === 'search' && (
              <>
                <input
                  autoFocus
                  placeholder="人物、动作、主题或关键词"
                  value={query}
                  onChange={(v) => setQuery(v.target.value)}
                />
                <div className="chips">
                  {['沉默', '蓝妈妈', '目光', '带领者', '冲突', '分离'].map((k) => (
                    <button key={k} onClick={() => setQuery(k)}>
                      {k}
                    </button>
                  ))}
                </div>
                <p className="hint">
                  {query ? '找到 ' + searchRows.length + ' 条记录' : '仅搜索当前阅读范围'}
                </p>
                <div className="results scroll">
                  {searchRows.map((x) => (
                    <button
                      key={x.id}
                      onClick={() => {
                        jump(x.id, 0, { fine: true })
                        setMobile(true)
                      }}
                    >
                      <span>
                        {night(locate.get(x.id)!.night)} · P. {x.page} · {nick(x.who)}
                      </span>
                      {x.text}
                    </button>
                  ))}
                </div>
              </>
            )}
            {modal === 'source' && (
              <>
                <p>《忘忧十二夜》 · 李仑</p>
                <p>
                  {night(n)} · {contextKind(e)} · PDF 第 {range(e)} 页
                </p>
                {n > 0 && (
                  <p className="hint">
                    本轮座位图见 PDF 第 {charts[n]} 页。
                    {e.sim ? '该动作和前一动作有时间重叠。' : ''}
                  </p>
                )}
                <div className="url">
                  <Arrow e={e} />
                  <br />
                  {e.text}
                </div>
                <p>
                  按原文件实际页序标记。网页呈现的是互动概述和观察，人物头像为示意。对照原文时，请在自己的
                  PDF 阅读器里跳至上述页码。
                </p>
                <button className="secondary" onClick={() => show('help')}>
                  查看阅读说明
                </button>
              </>
            )}
            {modal === 'help' && (
              <>
                <p>
                  点头像进入人物画像。可选择两人追踪关系演变，或在关系网络里切换夜次。团体动力中的「动力流变」把同一议题放在不同夜晚对读。解读是可被修正的假设，点开依据可核对前后动作。
                </p>
                <p>
                  观察训练会遮住后续记录，提交后可以写下个人复盘。主持人可发起共读投票，成员只提交选项，揭晓后可看到汇总。
                </p>
                <p>在人物关系中打开「互动明细」，可以将私下访谈和团体现场分开核对。</p>
                <p>
                  进入「团体动力」，用目录切换逐夜导读，点击关键动作回看互动。可以随时查阅基础理论、观察方法与经典书目，也可以在「主题对照」里固定一个场景与另一段比较。
                </p>
                <p>
                  「整段」一次看一段互动，「逐步」可以停在每个动作。用左右方向键前进、后退，空格播放或暂停，按
                  / 查找。
                </p>
                <p>
                  阅读模式按 PDF 页码控制范围，首次演示从第一夜第 45
                  页开始。全书研究随时可切回。图像为想象绘制，言行经过概括，心理分析为阅读假设。
                </p>
                <p>
                  私人笔记与进度保存在当前浏览器。通过房间码加入同一读书会，即可跟随主持人并参与讨论。
                </p>
              </>
            )}
            {modal === 'missing' && (
              <p>
                这条链接指向的记录可能已经调整。
                {missingPg && '原位置在 PDF 第 ' + missingPg + ' 页。'}
                请按原书页码或人物重新查找。
              </p>
            )}
            {modal === 'club' && (
              <RoomPanel
                club={club}
                copy={copy}
                close={close}
                toggle={toggleFollow}
                discuss={() => {
                  go({ panel: 2 })
                  close()
                  setMobile(true)
                }}
                leave={async (b) => {
                  if (club.follow) unFollow()
                  await club.exit(b)
                  close()
                  toast(b ? '房间已关闭' : '已离开房间')
                }}
              />
            )}
          </div>
        )}
        {modal && msg && (
          <div className="toast" role="status">
            {msg}
          </div>
        )}
      </dialog>
      {!modal && msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </div>
  )
}
const Experiment=lazy(()=>import('./world/Experiment'))
const RoundArchive=lazy(()=>import('./world/RoundArchive'))
const Human = __CIRCLE_BUILD__ ? null : lazy(() => import('./human/Human'))
const Gates = __CIRCLE_BUILD__ ? null : lazy(() => import('./gates/Gates'))
const Road = __CIRCLE_BUILD__ ? null : lazy(() => import('./gates/road/Road'))
const G17 = __CIRCLE_BUILD__ ? null : lazy(() => import('./gates/road/g17/G17'))
const Original = __CIRCLE_BUILD__ ? null : lazy(() => import('./original/Original'))
function surface() {
  const q = new URLSearchParams(location.hash.slice(1))
  if (!__CIRCLE_BUILD__ && q.get('road') === 'g17') return 'g17'
  if (!__CIRCLE_BUILD__ && q.has('road')) return 'road'
  if (!__CIRCLE_BUILD__ && q.has('gates')) return 'gates'
  if(q.get('world')==='experiment')return 'experiment'
  if(q.get('world')==='rounds')return 'rounds'
  if (q.has('world')) return 'world'
  if (!__CIRCLE_BUILD__ && q.has('listen')) return 'original'
  if (location.hash && !q.has('life')) return 'reader'
  if (__CIRCLE_BUILD__) return 'world'
  if (q.has('life')) return 'human'
  return new URLSearchParams(location.search).has('online') ? 'world' : 'original'
}
function Root() {
  const [entry] = useState(surface)
  useEffect(() => {
    const change = () => {
      if (entry !== surface()) location.reload()
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [entry])
  if (entry === 'original' && Original) return <Suspense fallback={<div className="cwWaiting">忘忧十二夜 · 正在入座…</div>}><Original page={safePage} resume={resume} /></Suspense>
  if (entry === 'gates' && Gates) return <Suspense fallback={<div className="cwWaiting">万界中枢 · 正在接入…</div>}><Gates /></Suspense>
  if (entry === 'g17' && G17) return <Suspense fallback={<div className="cwWaiting">末日公路 · 正在装载北境走廊…</div>}><G17 /></Suspense>
  if (entry === 'road' && Road) return <Suspense fallback={<div className="cwWaiting">末日公路 · 正在装载沿途地形…</div>}><Road /></Suspense>
  if (entry === 'human' && Human) return <Suspense fallback={<div className="cwWaiting">人间模拟器 · 正在开场…</div>}><Human /></Suspense>
  if(entry==='experiment')return <Suspense fallback={<div className="cwWaiting">打开测试轮次…</div>}><Experiment/></Suspense>
  if(entry==='rounds')return <Suspense fallback={<div className="cwWaiting">打开测试轮次…</div>}><RoundArchive/></Suspense>
  return entry === 'world' ? <WorldApp /> : <App />
}
createRoot(document.getElementById('root')!).render(<Root />)
