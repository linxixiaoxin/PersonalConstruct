import { useState, useRef, useEffect } from 'react'
import { Network } from './Network'
import {
  ArrowLeftRight,
  GitBranch,
  MessageCircle,
  Pause,
  Play,
  ChevronRight,
  History,
} from 'lucide-react'
import { addressedTo, between, changesOf, diaryOf, stateOf, factors, baseScores } from './engine'
import { nameOf, Pair, Portrait, Roster, Proof, Effect, signed, api } from './shared'
import type { World, Beat, Scores, SaveInfo } from './engine'
import type { Action, Seat } from './shared'

type P = { w: World; act: Action; goLive: () => void; busy: boolean }
function Feel({ event }: { event?: Beat }) {
  return event?.note ? (
    <div className="cwThought">
      <small>{event.sample ? '示例视角' : '模拟视角'} · 此刻</small>
      <h2>“{event.note}”</h2>
      <p>我注意到　{event.notice}</p>
      <p>我希望　{event.wish}</p>
    </div>
  ) : null
}
function Trace({
  w,
  from,
  to,
  replay,
}: {
  w: World
  from: string
  to: string
  replay: (n: number) => void
}) {
  const values = stateOf(w, 0).get(from, to).scores
  const all = [{ at: 0, scores: values }]
  const memories: Beat[] = []
  w.log.forEach((e, i) => {
    const impact = between(e, from, to)
    if (impact) {
      const before = all.at(-1)!.scores
      all.push({ at: i + 1, scores: before.map((v, k) => v + impact.delta[k]) as Scores })
    }
    if (e.kind !== 'rating' && (e.who === from || addressedTo(e).includes(from))) memories.push(e)
  })
  const colors = ['#22694d', '#b18334', '#b95a38', '#4d739f']
  const divisor = Math.max(1, w.log.length)
  const x = (i: number) => 10 + (380 * i) / divisor
  return (
    <>
      <div className="cwTrace">
        <h3>
          <Pair w={w} from={from} to={to} />
          　关系轨迹
        </h3>
        <div className="cwKeys">
          {factors.map((f, i) => (
            <span key={f} style={{ color: colors[i] }}>
              ━ {f}
            </span>
          ))}
        </div>
        <svg viewBox="0 0 400 113" role="img" aria-label="四项关系数值随经历的变化">
          {[0, 25, 50, 75, 100].map((k) => (
            <path key={k} d={'M10 ' + (105 - k) + 'H390'} stroke="#e6e7db" strokeWidth="1" />
          ))}
          {factors.map((f, i) => (
            <g key={f} stroke={colors[i]} fill="none" strokeWidth="2">
              <path
                d={
                  'M10 ' +
                  (105 - values[i]) +
                  all
                    .slice(1)
                    .map((v) => 'H' + x(v.at) + 'V' + (105 - v.scores[i]))
                    .join('') +
                  'H390'
                }
              />
              {all.map((v) => (
                <circle key={v.at} cx={x(v.at)} cy={105 - v.scores[i]} r="2.4" fill={colors[i]}>
                  <title>{'第 ' + v.at + ' 条 · ' + f + ' ' + v.scores[i]}</title>
                </circle>
              ))}
            </g>
          ))}
        </svg>
        <div className="cwRow">
          <small>初始印象</small>
          <small>
            {all.length - 1} 次变化 · 至第 {w.log.length} 条
          </small>
        </div>
      </div>
      <h3>{nameOf(w, from)} 最近参与的互动</h3>
      {memories.length ? (
        memories
          .slice(-4)
          .reverse()
          .map((e) => (
            <button className="cwHistory" key={e.id} onClick={() => replay(w.log.indexOf(e) + 1)}>
              <small>
                <Pair w={w} from={e.who} to={e.to} recipients={e.recipients}/>
              </small>
              <span>{e.body}</span>
            </button>
          ))
      ) : (
        <p>还没有说话或被别人直接回应。</p>
      )}
    </>
  )
}
function Gauge({ scores, base }: { scores: Scores; base?: Scores }) {
  return (
    <div className="cwGauge">
      {scores.map((v, i) => (
        <div key={i}>
          <small>{factors[i]}</small>
          <span>
            <i style={{ width: v + '%' }} />
            {base && <em style={{ left: base[i] + '%' }} />}
          </span>
          <b>{v}</b>
          {base && <small>{signed(v - base[i])}</small>}
        </div>
      ))}
    </div>
  )
}
function Rate({ to, act, busy }: { to: string; act: Action; busy: boolean }) {
  const [delta, rate] = useState([0, 0, 0, 0]),
    [why, set] = useState(''),
    [major, mark] = useState(false)
  const limit = major ? 15 : 5
  return (
    <details className="cwRate">
      <summary>记录我对这个人的感觉</summary>
      <p>只影响自己的印象，不会作为发言发给其他成员。同屏玩家可以在回放中看到。</p>
      {delta.map((v, i) => (
        <label key={i}>
          {factors[i]}{' '}
          <input
            aria-label={factors[i]}
            type="range"
            min={-limit}
            max={limit}
            value={v}
            onChange={(e) => rate(delta.map((d, j) => (i === j ? +e.target.value : d)))}
          />
          {signed(v)}
        </label>
      ))}
      <label>
        <input
          type="checkbox"
          checked={major}
          onChange={(e) => {
            mark(e.target.checked)
            rate([0, 0, 0, 0])
          }}
        />
        重大转折
      </label>
      <input
        placeholder="哪件事改变了你的感觉？"
        maxLength={120}
        value={why}
        onChange={(e) => set(e.target.value)}
      />
      <button
        className="cwPrimary"
        disabled={busy || !why.trim() || !delta.some(Boolean)}
        onClick={async () => {
          if (await act('rating', { to, body: why, delta, major })) {
            set('')
            rate([0, 0, 0, 0])
          }
        }}
      >
        记下变化
      </button>
    </details>
  )
}
export function Inspect({
  w,
  seat,
  act,
  busy,
  start,
  goLive,
  replay,
}: { seat: Seat; start: string[]; replay: (at: number) => void } & P) {
  const [a, from] = useState(w.people.some((p) => p.id === start[0]) ? start[0] : w.people[0].id)
  const [b, to] = useState(
    w.people.some((p) => p.id === start[1] && p.id !== a)
      ? start[1]
      : w.people.find((p) => p.id !== a)!.id,
  )
  const [metric, set] = useState(0)
  const s = stateOf(w),
    person = w.people.find((p) => p.id === a)!,
    tie = s.get(a, b)
  const first = w.ties.find((x) => x.from === a && x.to === b)

  const said = w.log.filter((e) => e.who === a && e.kind !== 'rating')
  const diary = person.player ? [] : diaryOf(w, a, b)
  const relevant = w.log.filter((e) => between(e, a, b)).reverse()
  function select(x: string, y: string) {
    from(x)
    to(x !== y ? y : a)
  }
  return (
    <div className="cwPage">
      <div className="cwHeading">
        <div>
          <small>人物世界　/　已暂停</small>
          <h1>换个座位看现场</h1>
        </div>
        <button className="cwPill" onClick={goLive}>
          <MessageCircle size={16} />
          回到现场
        </button>
      </div>
      <Network w={w} replay={replay} key={w.id + ':' + w.log.length}/>
      <div className="cwTwo">
        <section className="cwPane">
          <div className="cwRow">
            <h2>谁怎么看谁</h2>
            <select aria-label="关系维度" value={metric} onChange={(e) => set(+e.target.value)}>
              {factors.map((n, i) => (
                <option value={i} key={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <p>从左侧的人看上方的人。颜色越深，{factors[metric]}越高。</p>
          <div className="cwScroll">
            <div
              className="cwGrid"
              style={{
                gridTemplateColumns: '74px repeat(' + w.people.length + ', minmax(37px,1fr))',
              }}
            >
              <span />
              <>
                {w.people.map((p) => (
                  <button
                    key={p.id}
                    title={p.name}
                    className={p.id === b ? 'chosen' : ''}
                    onClick={() => p.id !== a && to(p.id)}
                  >
                    <Portrait person={p} size={30} />
                  </button>
                ))}
              </>
              {w.people.map((p) => (
                <div key={p.id} style={{ display: 'contents' }}>
                  <button className={p.id === a ? 'chosen' : ''} onClick={() => select(p.id, b)}>
                    {p.name}
                  </button>
                  {w.people.map((q) => {
                    const value = s.get(p.id, q.id).scores[metric]
                    const changed = s.get(p.id, q.id).last
                    return p === q ? (
                      <span key={q.id}>·</span>
                    ) : (
                      <button
                        className={'cwCell ' + (a === p.id && b === q.id ? 'selected' : '')}
                        key={q.id}
                        onClick={() => select(p.id, q.id)}
                        title={p.name + ' → ' + q.name + ' ' + factors[metric] + value}
                        style={{
                          backgroundColor:
                            'rgba(' +
                            (metric === 2 ? '171,75,45' : '25,112,92') +
                            ',' +
                            (value / 115 + 0.06) +
                            ')',
                          color: value > 58 ? 'white' : '#183e34',
                        }}
                      >
                        {value}
                        {changed && <i />}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <p>
            角标表示已有变化记录。四项分数是 0 到 100 的游戏刻度，初始默认
            50、35、20、40。每次最多变化 5 分，重大转折最多 15 分。
          </p>
          <Trace w={w} from={a} to={b} replay={replay} />
        </section>
        <section className="cwPane">
          <div className="cwRow">
            <div className="cwRow">
              <Portrait person={person} size={48} />
              <Roster label="切换视角" w={w} value={a} onChange={(id) => select(id, b)} />
            </div>
            <button aria-label="交换两人视角" onClick={() => select(b, a)}>
              <ArrowLeftRight size={18} />
            </button>
            <Roster w={w} label="观察谁" exclude={a} value={b} onChange={to} />
          </div>
          <p>
            {person.role}　{person.player ? '真人座位，由玩家自己表达感受。' : person.persona}
          </p>
          {!person.player && (
            <>
              <p>需要　{person.need}</p>
              <p>顾虑　{person.guard}</p>
              <Proof ids={person.source} />
              <Feel event={said.at(-1)} />
              <details className="cwDiary" key={a}>
                <summary>{person.name}的记忆 · {diary.length} 条</summary>
                <p>优先想起和{nameOf(w,b)}有关的事、初次交谈与重要转折。点一句回到当时。</p>
                {diary.map((d) => (
                  <button key={d.id} className="cwHistory" onClick={() => replay(d.at)}>
                    <small>第 {d.meeting} 次聚会 · 第 {d.at} 条 {d.first && ' · 初次交谈'}</small>
                    <span>{nameOf(w, d.from)}　{d.words}</span>
                    {d.feeling && <small>当时的我　{d.feeling}</small>}
                    {d.wish && d.wish !== d.feeling && <small>还想做的事　{d.wish}</small>}
                  </button>
                ))}
                {!diary.length && <p>还没有留下记忆。</p>}
              </details>
            </>
          )}
          <h3>
            <Pair w={w} from={a} to={b} />
          </h3>
          <p>{tie.view || '还没有明确的印象。'}</p>
          <small>竖线为初始值，右侧为累计变化。</small>
          <Gauge scores={tie.scores} base={first?.scores || baseScores()} />
          {a === seat && <Rate key={b} to={b} act={act} busy={busy} />}
          <h3>印象是怎样形成的</h3>
          {relevant.map((e) => (
            <button className="cwHistory" key={e.id} onClick={() => replay(w.log.indexOf(e) + 1)}>
              <small>
                第 {w.log.indexOf(e) + 1} 条　
                {e.sample ? '示例' : e.kind === 'rating' ? '玩家记录' : '模拟变化'}
              </small>
              <span>
                {between(e,a,b)!.why} <ChevronRight size={13} />
              </span>
              <Effect change={between(e,a,b)!} />
            </button>
          ))}
          {first ? (
            <>
              <p>初始印象　{first.view}</p>
              <Proof ids={first.source} />
            </>
          ) : (
            !relevant.length && <p>两人之间还没有留下变化。</p>
          )}
        </section>
      </div>
    </div>
  )
}
export function Replay({
  w,
  at,
  seek,
  act,
  busy,
  saves,
  goLive,
  issue,
}: { at: number; seek: (n: number) => void; saves: SaveInfo[]; issue: (m: string) => void } & P) {
  const [other, set] = useState<World>(),
    [title, edit] = useState(''),
    [show, fork] = useState(false)
  const s = stateOf(w, at),
    event = w.log[at - 1]
  const [playing, play] = useState(false)
  useEffect(() => {
    if (!playing) return
    if (at >= w.log.length) {
      play(false)
      return
    }
    const timer = setTimeout(() => seek(at + 1), 2600)
    return () => clearTimeout(timer)
  }, [at, playing, w.log.length, seek])
  const timeline = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = timeline.current,
      node = box?.querySelector<HTMLElement>('.on')
    if (box && node)
      box.scrollTop +=
        node.getBoundingClientRect().top -
        box.getBoundingClientRect().top -
        box.clientHeight / 2 +
        node.offsetHeight / 2
  }, [at])
  const options = saves.filter(
    (x) =>
      x.id !== w.id &&
      (w.origin?.id === x.id ||
        x.origin?.id === w.id ||
        (w.origin && w.origin.id === x.origin?.id)),
  )
  const origin = w.log.findIndex((e) => e.id === (event?.reply || event?.recall))
  const pick = (n: number) => {
    play(false)
    seek(Math.max(0, Math.min(n, w.log.length)))
  }
  return (
    <div className="cwPage">
      <div className="cwHeading">
        <div>
          <small>经历回放　/　第 {s.meeting} 次聚会</small>
          <h1>{w.title}</h1>
        </div>
        <button className="cwPill" onClick={goLive}>
          <Play size={14} />
          回到现场
        </button>
      </div>
      <div className="cwBar">
        <button
          className="cwPill"
          disabled={!w.log.length}
          onClick={() => {
            if (!playing && at === w.log.length) seek(0)
            play(!playing)
          }}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {playing ? '暂停' : '播放'}
        </button>
        <button disabled={!at} onClick={() => pick(at - 1)}>
          上一条
        </button>
        <input
          type="range"
          aria-label="回放进度"
          min="0"
          max={w.log.length}
          value={at}
          onChange={(e) => pick(+e.target.value)}
        />
        <b>
          {at} / {w.log.length}
        </b>
        <button disabled={at === w.log.length} onClick={() => pick(at + 1)}>
          下一条
        </button>
      </div>
      <div className="cwTwo replay">
        <section className="cwPane">
          <small>此刻的话题</small>
          <p>{s.context}</p>
          {event ? (
            <>
              <h2>
                <Pair w={w} from={event.who} to={event.to} recipients={event.recipients}/>　
                <small>
                  {event.sample
                    ? '示例'
                    : event.kind === 'rating'
                      ? '玩家记录'
                      : event.kind === 'meet'
                        ? '重新聚会'
                        : w.people.find((p) => p.id === event.who)?.player
                          ? '玩家'
                          : '模拟成员'}
                </small>
              </h2>
              <blockquote>{event.body}</blockquote>
              {origin >= 0 && (
                <button className="cwHistory" onClick={() => pick(origin + 1)}>
                  <small>回应第 {origin + 1} 条</small>
                  <span>
                    {nameOf(w, w.log[origin].who)}　{w.log[origin].body}
                  </span>
                </button>
              )}
              <Feel event={event} />
              {changesOf(event).map((c) => (
                <div key={c.from+c.to}>
                  <h3>
                    <Pair w={w} from={c.from} to={c.to} />
                  </h3>
                  <p>{c.why}</p>
                  <Gauge
                    scores={s.get(c.from, c.to).scores}
                    base={stateOf(w, at - 1).get(c.from, c.to).scores}
                  />
                </div>
              ))}
            </>
          ) : (
            <h2>开场前 · 还没有人说话</h2>
          )}
          <div className="cwRow">
            <button
              className="cwPrimary"
              onClick={() => {
                play(false)
                fork(!show)
              }}
            >
              <GitBranch size={16} />
              从这里分支
            </button>
            {options.length > 0 && (
              <select
                aria-label="对比分支"
                value={other?.id || ''}
                onChange={async (e) => {
                  const id = e.target.value
                  try {
                    set(id ? (await api('get', { id })).world : undefined)
                  } catch (e) {
                    issue(String(e))
                  }
                }}
              >
                <option value="">对比分支</option>
                {options.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            )}
          </div>
          {show && (
            <div className="cwThought">
              <p>保留前 {at} 条，原存档仍可继续。</p>
              <input
                aria-label="分支名称"
                placeholder="给另一种走向起名"
                maxLength={45}
                value={title}
                onChange={(e) => edit(e.target.value)}
              />
              <button
                className="cwPrimary"
                disabled={busy}
                onClick={async () => {
                  if (
                    await act('fork', {
                      at,
                      title: title.trim() || w.title.slice(0, 30) + ' · 分支 ' + at,
                    })
                  )
                    goLive()
                }}
              >
                进入分支
              </button>
            </div>
          )}
          {other && <Comparison w={w} other={other} />}
        </section>
        <section className="cwPane">
          <h2>
            <History size={18} /> 时间线
          </h2>
          <div className="cwTimeline" ref={timeline}>
            <button className={!at ? 'on' : ''} onClick={() => pick(0)}>
              00　开场前
            </button>
            {w.log.map((e, i) => (
              <button key={e.id} className={i + 1 === at ? 'on' : ''} onClick={() => pick(i + 1)}>
                <small>{String(i + 1).padStart(2, '0')}</small>
                <div>
                  <b>{e.kind === 'meet' ? '下一次聚会' : nameOf(w, e.who)}</b>　{e.body}
                  {changesOf(e).map((c) => <Effect key={c.from+c.to} change={c} />)}
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
function Comparison({ w, other }: { w: World; other: World }) {
  let same = 0
  while (same < w.log.length && w.log[same].id === other.log[same]?.id) same++
  const l = stateOf(w),
    r = stateOf(other)
  const rows = w.people.flatMap((x) =>
    w.people.flatMap((y) => {
      const a = l.get(x.id, y.id).scores,
        b = r.get(x.id, y.id).scores
      return a.some((v, i) => v !== b[i]) ? [{ x, y, a, b }] : []
    }),
  )
  return (
    <div className="cwComparison">
      <h3>共同经历 {same} 条 · 比较最新状态</h3>
      {[w, other].map((v) => (
        <div key={v.id}>
          <small>{v.title} · 分开后的第一条</small>
          <p>{v.log[same]?.body || '尚未继续'}</p>
        </div>
      ))}
      {rows.length ? (
        rows.map(({ x, y, a, b }) => (
          <p key={x.id + y.id}>
            {x.name} → {y.name}　
            {a.map(
              (v, i) =>
                v !== b[i] && (
                  <span key={i}>
                    {factors[i]} {v} → {b[i]}　
                  </span>
                ),
            )}
          </p>
        ))
      ) : (
        <p>两条路径的关系数值还相同。</p>
      )}
    </div>
  )
}
