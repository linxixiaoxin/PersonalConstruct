import { useEffect, useState } from 'react'
import { relatedTheory } from './study/links'
import {
  ArrowRight,
  ChevronRight,
  Eye,
  MessageCircle,
  MoveRight,
  Pause,
  Users,
  BookOpen,
  Lightbulb,
  ChevronLeft,
  ArrowUpRight,
  Footprints,
  Quote,
  NotebookPen,
  Layers3,
  Speech,
  Hand,
  MousePointer2,
} from 'lucide-react'
import {
  names,
  nick,
  ids,
  roles,
  interviews,
  lenses,
  events,
  isHere,
  contextKind,
  night,
  present,
  whoAt,
  range,
  kind,
  all,
  locate,
  scenes,
  groups,
  tags,
  questions,
  tokens,
  byNight,
  type Scene,
  type Position,
  type EventRow,
} from './model'
export function Moon({ n = 1, size = 21 }: { n?: number; size?: number }) {
  const d = 6.6 * Math.cos((Math.PI * 2 * n) / 12),
    left = n > 6
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="currentColor" opacity=".13" />
      <path
        d={`M12 3A9 9 0 0 ${left ? 0 : 1} 12 21A${(Math.abs(d) * 9) / 6.6} 9 0 0 ${d < 0 !== left ? 1 : 0} 12 3Z`}
        fill="currentColor"
      />
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth=".9" />
    </svg>
  )
}
export function Brand({title='忘忧十二夜'}:{title?:string}) {
  return (
    <div className="brand">
      <svg width="43" height="43" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="23" fill="#214e45" />
        <path d="M28 8A16.5 16.5 0 1 0 40 29A15.8 15.8 0 0 1 28 8" fill="#f7dd9c" />
        <path fill="#ffedbe" d="M33 10Q33 16 38 16Q33 16 33 22Q33 16 28 16Q33 16 33 10" />
        <circle cx="24" cy="21" r="1.4" fill="#f2dd9f" />
        <path d="M6 29q13-1 26 9M10 35q10-3 22 0" stroke="#214e45" strokeWidth="1.2" fill="none" />
      </svg>
      <b>{title}</b>
    </div>
  )
}
export function Face({ id, size }: { id: string; size?: number }) {
  const i = ids.indexOf(id)
  return i >= 0 && id.length === 1 ? (
    <span
      className="face"
      style={{
        backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%',
        width: size,
        height: size,
      }}
    />
  ) : (
    <span className="face multi" style={{ width: size, height: size }}>
      <Users size={16} />
    </span>
  )
}
export function Marker({ k }: { k: string }) {
  const I =
    (
      { '>': MessageCircle, ':': Eye, '!': Footprints, '+': Hand, '-': Pause } as Record<
        string,
        typeof Pause
      >
    )[k] || Speech
  return <I size={15} />
}
export function Arrow({ e }: { e: EventRow }) {
  return (
    <span className="arrowtxt">
      {nick(e.who)}
      {e.to && (
        <>
          <ArrowRight size={13} />
          {nick(e.to)}
        </>
      )}
    </span>
  )
}
export type Props = {
  s: Scene
  e: EventRow
  p: Position
  limit: number
  base: number
  visible: Scene[]
  list: EventRow[]
  go: (v: Partial<Position>, record?: boolean) => void
  jump: (id: string, view?: number, opts?: Partial<Position>) => void
}
const points = [
  [50, 10],
  [75.1, 18.5],
  [88.6, 41.8],
  [84, 67.1],
  [64, 85],
  [36, 85],
  [16, 67.1],
  [11.4, 41.8],
  [24.9, 18.5],
]
export function Orbit({ s, e, p, go, base: limit }: Props) {
  const people = whoAt(s, e)
  const [hover, setHover] = useState('')
  const coords = (id: string) =>
    s.night
      ? points[people.indexOf(id)]
      : people.length === 1
        ? [50, 20]
        : id === 'T'
          ? [22, 47]
          : [78, 47]
  const from = e.who === 'A' ? people : e.who
  const to = e.to === 'A' ? '' : e.to
  const edges = [...(e.who === 'A' ? '' : from)]
    .flatMap((a) => [...to].map((b) => [a, b]))
    .filter(([a, b]) => [a, b].every((c) => people.includes(c)) && a !== b)
  const isLook = e.kind === ':'
  return (
    <div className="stage">
      <div
        className="orbit"
        aria-label={nick(e.who) + ' ' + kind[e.kind] + ' ' + nick(e.to) + ' ' + e.text}
      >
        <svg className="web" viewBox="0 0 600 530" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <marker
              id="arr"
              markerWidth="5"
              markerHeight="5"
              refX="4.5"
              refY="2.5"
              orient="auto"
              viewBox="0 0 5 5"
            >
              <path d="M0 0L5 2.5 0 5 1 2.5Z" fill={isLook ? '#b7723f' : '#287567'} />
            </marker>
            <radialGradient id="halo">
              <stop offset="0%" stopColor="#e2ebe0" stopOpacity=".55" />
              <stop offset="100%" stopColor="#d6e6da" stopOpacity=".13" />
            </radialGradient>
          </defs>
          <ellipse
            cx="300"
            cy="247"
            rx="236"
            ry="200"
            fill="url(#halo)"
            stroke="#c5d1c5"
            strokeWidth="1.2"
          />
          <ellipse
            cx="300"
            cy="247"
            rx="220"
            ry="186"
            fill="none"
            stroke="#bbcaba"
            strokeDasharray="1 6"
            strokeLinecap="round"
            strokeWidth="1.45"
          />
          <ellipse cx="300" cy="247" rx="163" ry="139" fill="none" stroke="#cbd9cb" opacity=".55" />
          {edges.map(([a, b], i) => {
            const pos = (x: string) => [coords(x)[0] * 6, coords(x)[1] * 5.3 - 6]
            const [x, y] = pos(a),
              [x2, y2] = pos(b),
              dist = Math.hypot(x2 - x, y2 - y)
            const turn = e.who === e.to ? 1 : edges.length > 1 ? (i % 2 === 0 ? 1 : -1) : 1
            const cx = (x + x2) / 2 + (300 - (x + x2) / 2) * 0.36 - ((y2 - y) / dist) * turn * 27
            const cy = (y + y2) / 2 + (240 - (y + y2) / 2) * 0.36 + ((x2 - x) / dist) * turn * 27
            const point = (a: number, b: number, r: number) => [
              a + ((cx - a) * r) / Math.hypot(cx - a, cy - b),
              b + ((cy - b) * r) / Math.hypot(cx - a, cy - b),
            ]
            const [sx, sy] = point(x, y, 48),
              [tx, ty] = point(x2, y2, 50)
            return (
              <path
                key={e.id + i}
                className={isLook ? 'gaze' : 'speech'}
                d={`M${sx} ${sy} Q${cx} ${cy} ${tx} ${ty}`}
                markerEnd="url(#arr)"
                strokeLinecap="round"
                strokeWidth="2.6"
                fill="none"
              />
            )
          })}
        </svg>
        {!edges.length && (
          <div className="stageLabel">
            <Marker k={e.kind} />
            <strong>
              {e.kind === '-'
                ? e.who === 'A'
                  ? '全组静默'
                  : nick(e.who)
                : e.who === 'U'
                  ? '部分成员'
                  : nick(e.who)}
            </strong>
            <span>
              {e.kind === '-'
                ? e.duration || '暂停片刻'
                : e.who === e.to
                  ? '彼此对视'
                  : e.to === 'O'
                    ? s.night === 2 && e.page === 60
                      ? '看向空椅'
                      : '看向门口'
                    : e.to
                      ? (isLook ? '看向' : '面向') + nick(e.to)
                      : kind[e.kind]}
            </span>
          </div>
        )}
        {[...people].map((id) => {
          const [x, y] = coords(id),
            absent = present(s.night, id, e)
          const target = to.includes(id),
            focus = !absent && from.includes(id) && !(e.who === 'A' && target)
          return (
            <button
              key={id}
              style={{ left: x + '%', top: y + '%' }}
              className={
                'seat ' + (focus ? 'focus ' : target ? 'target ' : '') + (absent ? 'absent' : '')
              }
              aria-label={'查看' + names[id] + '的人物关系'}
              onMouseEnter={() => setHover(id)}
              onMouseLeave={() => setHover('')}
              onClick={() => go({ view: 1, a: id, b: '', relation: 'path' }, true)}
            >
              <span className="rim">
                <Face id={id} />
                {focus && (
                  <em>
                    <Marker k={e.kind} />
                  </em>
                )}
              </span>
              <span className="seatName">
                {names[id]}
                {absent ? (
                  <small>{absent}</small>
                ) : s.night === 2 && id === 'H' && e.page === 69 ? (
                  <small>到场</small>
                ) : s.night === 8 && id === 'X' && e.page <= 176 ? (
                  <small>已返回</small>
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
      <div className="legend">
        {hover ? (
          <span>
            <MousePointer2 size={14} /> 查看{names[hover]}的关系 ·{' '}
            {limit >= interviews[ids.indexOf(hover)] ? roles[ids.indexOf(hover)] : '成员'}
          </span>
        ) : (
          <>
            <span>
              <i className="dot" />
              当前行动
            </span>
            <span>
              <i className="solidLine" />
              发言与动作
            </span>
            <span>
              <i className="dashLine" />
              目光方向
            </span>
          </>
        )}
      </div>
    </div>
  )
}
export function Steps({ s, e, p, limit, jump, go }: Props) {
  useEffect(() => {
    const a = document.querySelector<HTMLElement>('.steps .picked')
    const b = a?.parentElement
    if (a && b) {
      if (a.offsetTop < b.scrollTop || a.offsetTop + a.offsetHeight > b.scrollTop + b.clientHeight)
        b.scrollTop = Math.max(0, a.offsetTop - 58)
    }
  }, [e.id, p.panel])
  const done = limit >= s.end
  return (
    <>
      <div className="desc">
        {done ? s.summary : '这段互动仍有未读内容。以下只显示已经读到的部分。'}
      </div>
      <div className="stepsLabel">
        <span>互动顺序</span>
        <button onClick={() => go({ fine: !p.fine })}>
          {p.fine ? '整段回放' : '逐步回放'}
          <ArrowRight size={13} />
        </button>
      </div>
      <div className="steps">
        {s.events
          .filter((x) => x.end <= limit)
          .map((x) => (
            <button
              key={x.id}
              className={e === x ? 'picked' : ''}
              onClick={() => jump(x.id, p.view, { fine: true })}
            >
              <Face id={x.who} size={33} />
              <span className="ev">
                <b>
                  <Arrow e={x} />
                </b>
                <small>
                  {x.sim && <em className="sim">同时</em>}
                  {x.text}
                </small>
              </span>
              <span className="evKind" title={kind[x.kind]} aria-label={kind[x.kind]}>
                <Marker k={x.kind} />
              </span>
            </button>
          ))}
      </div>
    </>
  )
}
export function Analysis({
  s,
  e,
  limit,
  base,
  visible,
  jump,
  openStudy,
}: Props & { openStudy: (study: string) => void }) {
  const [lens, cue, other] = lenses[s.tag]
  const prev = events.get(e.previous)
  const after = s.events[s.events.indexOf(e) + 1]
  const done = limit >= s.end
  const reviews = byNight[s.night]
    .slice(byNight[s.night].indexOf(s))
    .flatMap((t) => t.reviews)
    .filter((r) => r.end <= base && r.end >= s.page)
    .slice(0, 1)
  const theory = relatedTheory(s)
  return (
    <div key={s.id} className="analysis scroll">
      {done && (
        <button className="linkrow" onClick={() => openStudy(theory.study)}>
          理论延伸 · {theory.name}
          <ArrowUpRight size={15} />
        </button>
      )}
      <section>
        <b>
          <Eye size={16} />
          现场依据
        </b>
        <p>
          <Arrow e={e} />　{e.text}
        </p>
        <small>
          {contextKind(e)} · PDF 第 {range(e)} 页
        </small>
        {prev && (
          <button className="linkrow" onClick={() => jump(prev.id, 0, { fine: true, panel: 1 })}>
            {e.sim ? '同期动作' : e.reply ? '上一句' : '之前'} · {nick(prev.who)} · {prev.text}
            <ArrowUpRight size={14} />
          </button>
        )}
        {after?.end <= limit && (
          <button className="linkrow" onClick={() => jump(after.id, 0, { fine: true, panel: 1 })}>
            {after.sim ? '同期动作' : '随后'} · {nick(after.who)} · {after.text}
            <ArrowUpRight size={14} />
          </button>
        )}
      </section>
      {reviews.length > 0 ? (
        <section>
          <b>
            <BookOpen size={16} />
            原书复盘 · 本轮
          </b>
          <p>{reviews[0].text}</p>
          <small>作者视角 · PDF 第 {range(reviews[0])} 页</small>
        </section>
      ) : (
        <section>
          <b>
            <BookOpen size={16} />
            原书线索
          </b>
          <p>
            {s.night
              ? '当前已读范围内没有这段的独立复盘。'
              : '入组访谈中披露的经历，只代表私下交流。'}
          </p>
        </section>
      )}
      {done && (
        <section className="hyp">
          <b>
            <Lightbulb size={16} />
            补充分析 · {s.tag}
          </b>
          <p>{s.insight}</p>
          <small>团体过程 · 根据本段第 {range(s)} 页提出的假设</small>
        </section>
      )}
      {done && (
        <section>
          <b>
            <Layers3 size={16} />
            {lens}视角
          </b>
          <p>{cue}</p>
          <b>还可以怎样理解</b>
          <p>{other}</p>
        </section>
      )}
      {done && (
        <section>
          <b>
            <Quote size={15} />
            留给你的问题
          </b>
          <p>{questions[s.tag]}</p>
        </section>
      )}
      {visible
        .filter((v) => v.tag === s.tag && v !== s && v.end <= limit)
        .slice(0, 4)
        .map((v) => (
          <button
            className="linkrow"
            key={v.id}
            onClick={() => jump(v.events[0].id, 2, { tag: v.tag, study: 'topics' })}
          >
            {night(v.night)} · {v.title}
            <ArrowUpRight size={16} />
          </button>
        ))}
    </div>
  )
}
export function Feed({
  items,
  jump,
  e,
  opts,
}: {
  items: EventRow[]
  jump: Props['jump']
  e: EventRow
  opts: Partial<Position>
}) {
  return (
    <div className="feed">
      {items.map((x) => (
        <button
          className={x === e ? 'selected' : ''}
          key={x.id}
          onClick={() => jump(x.id, undefined, opts)}
        >
          <span className="feedpage">
            {night(locate.get(x.id)!.night)}
            <small>P. {x.page}</small>
          </span>
          <span>
            <b>
              <Arrow e={x} />
            </b>
            <small>{x.text}</small>
          </span>
          <ChevronRight size={15} />
        </button>
      ))}
    </div>
  )
}
export function RecordList({ p, e, go, list: availableList, base, jump, s, limit }: Props) {
  const available = (c: string) =>
    interviews[ids.indexOf(c)] <= base || availableList.some((x) => tokens(x).includes(c))
  const candidates = [...ids].filter(available)
  const a = candidates.includes(p.a) ? p.a : candidates[0],
    b = candidates.includes(p.b) && a !== p.b ? p.b : ''
  const i = ids.indexOf(a)
  const [filter, setFilter] = useState('')
  const [scope, setScope] = useState(-1)
  const group = availableList.filter((x) => locate.get(x.id)!.night > 0)
  const intake = availableList.filter((x) => locate.get(x.id)!.night === 0)
  const scopeKey = p.scope ?? (s.night ? 'group' : 'intake')
  const list = scopeKey === 'group' ? group : scopeKey === 'intake' ? intake : availableList
  useEffect(() => {
    setScope(-1)
    setFilter('')
  }, [a, b, scopeKey])
  const own = list.filter((x) => tokens(x).includes(a))
  const pair = (c: string) =>
    own.filter(
      (x) => (x.who.includes(a) && x.to.includes(c)) || (x.who.includes(c) && x.to.includes(a)),
    )
  const counts = candidates
    .filter((c) => c !== a)
    .map((c) => ({ c, n: pair(c).length }))
    .sort((x, y) => y.n - x.n)
  const intro = i === 8 ? scenes[0] : scenes[i + 1]
  const direct = b ? pair(b) : own
  const known = list.filter(
    (x) =>
      (x.mentions.includes(a) && (!b || tokens(x).includes(b))) ||
      (b && x.mentions.includes(b) && tokens(x).includes(a)),
  )
  const filtered = (filter === 'mentions' ? known : direct).filter((x) => {
    if (!filter || filter === 'mentions') return true
    if (filter === 'reply') return !!x.reply
    if (filter === 'send') return x.who.includes(a)
    if (filter === 'receive') return x.to.includes(a)
    const t = locate.get(x.id)!
    return filter === x.kind || (t.end <= (t === s ? limit : base) && t.tag === filter)
  })
  const timeline = byNight.map((_, idx) => filtered.filter((x) => locate.get(x.id)?.night === idx))
  const ceiling = Math.max(1, ...timeline.map((arr) => arr.length))
  const rows = scope === -1 ? filtered : timeline[scope]
  const info = own.filter(
    (x) =>
      locate.get(x.id)?.night &&
      x.who === a &&
      x.kind === '>' &&
      /回忆|说起|希望|谈起|讲起|分享|愿望|自述|自己的|个人|想要|来意/.test(x.text),
  )
  const together = b
    ? byNight.flatMap((_, n) =>
        n && list.some((x) => locate.get(x.id)?.night === n && isHere(n, a, x) && isHere(n, b, x))
          ? [night(n)]
          : [],
      )
    : []
  const choose = (c: string) => {
    go({ a: c, b: '' }, true)
    setScope(-1)
    setFilter('')
  }
  return (
    <div className="explore scroll detailRecords">
      <div className="picker">
        {candidates.map((c) => (
          <button className={a === c ? 'on' : ''} key={c} onClick={() => choose(c)}>
            <Face id={c} size={42} />
            {names[c]}
          </button>
        ))}
      </div>
      <div className="bio">
        <Face id={a} size={60} />
        <div>
          <b>{names[a]}</b>
          <span> · {base >= interviews[i] ? roles[i] : '成员'}</span>
          <p>
            {i === 8
              ? '邀请成员表达此刻的体验，关注规则与关系的变化。'
              : base >= intro.end
                ? '私下访谈 · ' + intro.summary
                : '入组背景随你的阅读进度展开。'}
          </p>
        </div>
        <button onClick={() => go({ a, b: '', relation: 'path' }, true)}>
          看画像
          <ArrowUpRight size={15} />
        </button>
        {base >= intro.page && (
          <button onClick={() => jump(intro.events[0].id, 0)}>
            <span>访谈</span>
            <ArrowUpRight size={15} />
          </button>
        )}
      </div>
      {b && (
        <button
          className="textbtn processJump"
          onClick={() => go({ a, b, relation: 'dyad' }, true)}
        >
          看{names[a]}与{names[b]}的关系演变
          <ArrowRight size={14} />
        </button>
      )}
      <div className="scopeStrip" role="group" aria-label="统计范围">
        {(
          [
            ['group', '仅现场', group],
            ['intake', '仅访谈', intake],
            ['all', '合计', availableList],
          ] as const
        ).map(([value, label, items]) => {
          const count = items.filter((x) =>
            b
              ? (x.who.includes(a) && x.to.includes(b)) || (x.who.includes(b) && x.to.includes(a))
              : tokens(x).includes(a),
          ).length
          return (
            <button
              key={value}
              disabled={!items.length}
              aria-pressed={value === scopeKey}
              onClick={() => go({ scope: value }, true)}
            >
              {label}
              <b>{count}</b>
            </button>
          )
        })}
      </div>
      {info.length > 0 && (
        <details className="reveals" key={a}>
          <summary>在团体中说起的自己 · {info.length} 条线索</summary>
          <Feed items={info} jump={jump} e={e} opts={{ a, b: '', fine: true }} />
        </details>
      )}
      <div className="subhead">
        与谁有直接互动{' '}
        <small>
          按动作计数 ·{' '}
          {scopeKey === 'all' ? '访谈及现场' : scopeKey === 'group' ? '仅团体现场' : '仅私下访谈'}
        </small>
      </div>
      <div className="chips">
        <button className={!b ? 'on' : ''} onClick={() => go({ b: '' })}>
          全部
        </button>
        {counts.map(({ c, n }) => (
          <button
            key={c}
            className={b === c ? 'on' : ''}
            onClick={() => {
              go({ b: b === c ? '' : c }, true)
              setScope(-1)
              setFilter('')
            }}
          >
            {names[c]} <strong>{n}</strong>
          </button>
        ))}
      </div>
      <div className="subhead">
        <span>
          {b ? names[a] + ' 与 ' + names[b] : '参与记录'} · {rows.length}
        </span>
        <div className="selectors">
          <select aria-label="动作类别" value={filter} onChange={(v) => setFilter(v.target.value)}>
            <option value="">所有动作</option>
            <option value="send">由{names[a]}发出</option>
            <option value="receive">指向{names[a]}</option>
            <option value="reply">直接接话</option>
            {Object.entries(kind).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
            {['支持', '冲突', '修复'].map((k) => (
              <option key={k} value={k}>
                {k}场景
              </option>
            ))}
            <option value="mentions">文字中提及</option>
          </select>
          <button
            className={scope >= 0 ? 'on' : ''}
            onClick={() => setScope(scope >= 0 ? -1 : s.night)}
          >
            {scope >= 0 ? '显示全部' : '仅当前轮'}
          </button>
        </div>
      </div>
      <div className="nightBars">
        {timeline.map((arr, idx) => {
          const visible = list.some((x) => locate.get(x.id)?.night === idx)
          const excluded =
            (scopeKey === 'group' && idx === 0) || (scopeKey === 'intake' && idx !== 0)
          return (
            <button
              key={idx}
              className={scope === idx ? 'chosen' : ''}
              disabled={!visible}
              onClick={() => setScope(idx === scope ? -1 : idx)}
              aria-label={
                night(idx) +
                (visible ? ' · ' + arr.length + ' 条' : excluded ? ' · 未计入' : ' · 未读')
              }
              title={
                night(idx) +
                (visible ? ' · ' + arr.length + ' 条' : excluded ? ' · 未计入' : ' · 未读')
              }
            >
              <span>{visible ? arr.length : '·'}</span>
              <i style={{ height: Math.round((26 * arr.length) / ceiling) + 2 + 'px' }} />
              <span>{idx || '访'}</span>
            </button>
          )
        })}
      </div>
      <p className="hint">
        {scope < 0 ? '点选任一夜，单独查看这一轮。' : night(scope) + ' · 再点一次可取消筛选。'}
        {filter === 'reply'
          ? '仅统计连续、方向互换的两句直接发言。'
          : filter === 'mentions'
            ? '按记录中明确出现的名字筛选。'
            : '次数不代表关系亲疏。'}
      </p>
      {rows.length ? (
        <Feed items={rows} jump={jump} e={e} opts={{ a, b, fine: true }} />
      ) : (
        <p className="muted">
          在此范围内没有匹配记录。
          {b && together.length > 0 ? '两人在' + together.join('、') + '有共同在场的时间。' : ''}
          共同在场或被别人提到均不计入直接互动。
        </p>
      )}
    </div>
  )
}
export function Dynamics({ p, visible, s, e, limit, go, jump }: Props) {
  const tag = p.tag || s.tag
  const focus = (v: Scene) =>
    v.events.find((x) =>
      tag === '目光' ? x.kind === ':' : tag === '沉默' ? x.kind === '-' : false,
    )
  const choices = visible.filter((v) => (v.tag === tag || focus(v)) && v.end <= limit)
  const [compare, setCompare] = useState('')
  const pin = choices.find((x) => x.id === compare)
  const other = choices.find((x) => x !== pin && x === s) ?? choices.find((x) => x !== pin)
  const anchor = (v: Scene) =>
    v === s && (!focus(v) || e.kind === focus(v)?.kind) ? e : focus(v) || v.events[0]
  const peek = (v: Scene) => {
    const item = anchor(v),
      idx = all.indexOf(item)
    return (
      <article key={v.id}>
        <small>
          {night(v.night)} · P. {range(v)}
        </small>
        <h4>{v.title}</h4>
        {[-1, 0, 1].map((d) => {
          const x = all[idx + d]
          return x &&
            locate.get(x.id)?.night === v.night &&
            visible.includes(locate.get(x.id)!) &&
            x.end <= limit ? (
            <button
              className={'moment ' + (d === 0 ? 'now' : '')}
              key={d}
              onClick={() => jump(x.id, 0, { fine: true })}
            >
              <strong>
                {d === 0 ? '当时' : d < 0 ? (item.sim ? '同时' : '之前') : x.sim ? '同时' : '随后'}
              </strong>{' '}
              {nick(x.who)} · {x.text}
            </button>
          ) : null
        })}
        <details>
          <summary>展开分析</summary>
          <p className="ins">{v.insight}</p>
          <p>{lenses[v.tag][2]}</p>
        </details>
        <button className="textbtn" onClick={() => jump(item.id, 0, { fine: true, panel: 1 })}>
          查看解读与依据 <ArrowUpRight size={14} />
        </button>
      </article>
    )
  }
  return (
    <div className="explore scroll">
      <div className="topicPick">
        {Object.entries(groups).map(([group, keys]) => (
          <div key={group}>
            <b>{group}</b>
            <div className="chips">
              {keys.map((k) => (
                <button
                  key={k}
                  className={k === tag ? 'on' : ''}
                  onClick={() => {
                    go({ tag: k }, true)
                    setCompare('')
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="ask">
        <Quote size={19} />
        {questions[tag]}
      </div>
      {pin && other && (
        <div className="compare">
          {peek(pin)}
          {peek(other)}
        </div>
      )}
      <div className="subhead">
        {tag} · {choices.length} 个场景{' '}
        <small>
          {pin
            ? '选择另一场景对照'
            : choices.length > 1
              ? '固定一个场景，比较前后变化'
              : '当前阅读范围'}
        </small>
      </div>
      {choices.length === 0 && <p className="muted">已读范围内还没有这一主题的完整场景。</p>}
      {choices.map((v) => (
        <div key={v.id} className={'sample ' + (s === v ? 'chosen' : '')}>
          <button
            className="sceneLink"
            onClick={() => {
              jump(anchor(v).id, 2, { tag })
              if (pin) document.querySelector('.compare')?.scrollIntoView({ block: 'nearest' })
            }}
          >
            <small>
              {night(v.night)} · P. {range(v)}
            </small>
            <b>{v.title}</b>
            <p>{focus(v) ? nick(focus(v)!.who) + ' · ' + focus(v)!.text : v.summary}</p>
          </button>
          {choices.length > 1 && (
            <button
              className="textbtn"
              onClick={() => {
                setCompare(pin === v ? '' : v.id)
                requestAnimationFrame(() =>
                  document.querySelector('.compare')?.scrollIntoView({ block: 'nearest' }),
                )
              }}
            >
              <Layers3 size={14} />
              {v === pin ? '取消' : '固定'}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
