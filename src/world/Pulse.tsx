import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Activity, StepBack, StepForward, Pause, Play, X, ArrowRight } from 'lucide-react'
import { dynamics, facets } from './interior'
import type { World } from './engine'
import { nameOf, Portrait } from './shared'
import { minds } from './minds'
import './pulse.css'

export function Trend({ values }: { values: number[] }) {
  const pts = values
    .map((x, i) => [(100 * i) / Math.max(1, values.length - 1), 31 - 0.29 * x].join(','))
    .join(' ')
  return (
    <svg className="vTrend" viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={'0,34 ' + pts + ' 100,34'} fill="currentColor" opacity=".09" />
      <polyline
        points={pts}
        stroke="currentColor"
        fill="none"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
export function Orbit({
  w,
  at,
  selected,
  pick,
  metric = 8,
}: {
  w: World
  at: number
  selected: string
  pick: (id: string) => void
  metric?: number
}) {
  const d = useMemo(() => dynamics(w, at), [w, at])
  const nodes = w.people.map((p, i) => {
    const a = (2 * Math.PI * i) / w.people.length - Math.PI / 2
    const r = d.intents.find((x) => x.id === p.id)
    const rad = r && !r.present ? 43 : 37
    return { p, x: 50 + rad * Math.cos(a), y: 49 + rad * Math.sin(a), r }
  })
  const last = w.log[at - 1]
  return (
    <div className="vOrbit">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {[17, 28, 37, 43].map((r) => (
          <circle
            key={r}
            cx={50}
            cy={49}
            r={r}
            stroke="#fff7dc30"
            strokeWidth=".25"
            fill="none"
            strokeDasharray={r === 28 ? '1 2' : undefined}
          />
        ))}
        {d.edges.map((e) => {
          const a = nodes.find((n) => n.p.id === e.from),
            b = nodes.find((n) => n.p.id === e.to)
          if (!a || !b || (e.from !== selected && e.to !== selected && e.at !== at)) return null
          const recent = e.at === at,
            forward = e.from === selected
          const path =
            'M' +
            a.x +
            ' ' +
            a.y +
            ' Q' +
            ((a.x + b.x) / 2 + (a.y - b.y) * 0.24) +
            ' ' +
            ((a.y + b.y) / 2 + (b.x - a.x) * 0.24) +
            ' ' +
            b.x +
            ' ' +
            b.y
          const stroke = recent ? '#ffdf97' : forward ? '#84e3ce' : '#f69e84'
          return (
            <g key={e.from + e.to}>
              <path
                d={path}
                fill="none"
                stroke={stroke}
                opacity={recent ? 1 : 0.54}
                strokeWidth={0.18 + e.v[metric] / 98}
                strokeDasharray={forward || recent ? undefined : '1 1'}
              />
              <circle fill={stroke} r={recent ? 0.94 : 0.55}>
                <animateMotion dur={recent ? '1.7s' : '4s'} path={path} repeatCount="indefinite" />
              </circle>
            </g>
          )
        })}
      </svg>
      <div
        className="vCore"
        style={{ boxShadow: '0 0 ' + (15 + d.group.焦虑 * 0.5) + 'px #f0aa6552' }}
      >
        <small>第 {d.night} 夜</small>
        <b>{d.phase}</b>
        <span>{d.isolated ? nameOf(w, d.isolated) + ' 承压' : '安全感 ' + d.group.安全感}</span>
      </div>
      {nodes.map(({ p, x, y, r }) => (
        <button
          key={p.id}
          style={{ left: x + '%', top: y + '%', opacity: r && !r.present ? 0.52 : 1 }}
          disabled={p.player}
          onClick={() => pick(p.id)}
          data-active={last?.who === p.id}
          aria-pressed={selected === p.id}
          title={p.name + ' · ' + (r?.why || '玩家')}
        >
          <Portrait person={p} size={42} />
          <strong>{p.name}</strong>
          <small>{r?.act || '玩家'}</small>
        </button>
      ))}
    </div>
  )
}
function Bars({ items }: { items: [string, number][] }) {
  return (
    <div className="vBars">
      {items.map(([k, v]) => (
        <div key={k}>
          <b>{k}</b>
          <i>
            <em style={{ width: v + '%' }} />
          </i>
          {v}
        </div>
      ))}
    </div>
  )
}
export function Pulse({ w, close }: { w: World; close: () => void }) {
  const people = w.people.filter((p) => !p.player)
  const [id, pick] = useState(people[0].id),
    [peer, choose] = useState(people[1]?.id || 'me')
  const [at, seek] = useState(w.log.length),
    [run, play] = useState(false),
    [tab, open] = useState('团体'),
    [metric, setMetric] = useState(8)
  const snap = useMemo(() => ({ ...w, log: w.log.slice(0, at) }), [w, at])
  const d = dynamics(snap),
    s = d.by[id],
    mental = minds(snap),
    m = mental.by[id]
  const other = peer !== id ? peer : w.people.find((p) => p.id !== id)!.id
  const f = d.flow.by[id]
  const relation = d.edges.find((e) => e.from === id && e.to === other)
  const story = snap.log.filter((e) => e.night?.[id]).reverse()
  const jump = (n: number) => {
    play(false)
    seek(Math.max(0, Math.min(n, w.log.length)))
  }
  useEffect(() => {
    if (!run) return
    if (at >= w.log.length) {
      play(false)
      return
    }
    const t = setTimeout(() => seek(at + 1), 1250)
    return () => clearTimeout(t)
  }, [run, at, w.log.length])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])
  const last = snap.log.at(-1)
  return createPortal(
    <div
      className="vShade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="vPulse" role="dialog" aria-modal="true" aria-label="团体脉动">
        <div className="vSky">
          <div className="vRow">
            <strong>
              <Activity size={18} /> 团体脉动
            </strong>
            <span>
              V4.7　·　{at} / {w.log.length}
            </span>
            <button aria-label="关闭脉动" autoFocus onClick={close}>
              <X size={18} />
            </button>
          </div>
          <Orbit w={w} at={at} selected={id} pick={pick} metric={metric} />
          <div className="vLegend">
            <span>● 发出</span>
            <span>● 收到</span>
            <span>● 刚发生</span>
            <select
              aria-label="关系维度"
              value={metric}
              onChange={(e) => setMetric(+e.target.value)}
            >
              {facets.map((f, i) => (
                <option key={f} value={i}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div className="vTransport">
            <button aria-label="上一条" onClick={() => jump(at - 1)}>
              <StepBack />
            </button>
            <button
              aria-label={run ? '暂停演变' : '播放演变'}
              onClick={() => {
                if (at === w.log.length) seek(0)
                play(!run)
              }}
            >
              {run ? <Pause /> : <Play />}
            </button>
            <input
              type="range"
              aria-label="回看进度"
              value={at}
              min="0"
              max={w.log.length}
              onChange={(e) => jump(+e.target.value)}
            />
            <button aria-label="下一条" onClick={() => jump(at + 1)}>
              <StepForward />
            </button>
          </div>
          <div className="vQuote" key={at}>
            {last ? (
              <>
                <b>{last.kind === 'meet' ? '再聚' : nameOf(w, last.who)}</b>　{last.body}
              </>
            ) : (
              '入座之前'
            )}
          </div>
        </div>
        <div className="vPaper">
          <div className="vTabs">
            {['团体', '内心', '关系', '场外', '余波'].map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => open(t)}>
                {t}
              </button>
            ))}
          </div>
          <div className="vScroll">
            {tab !== '团体' && tab !== '余波' && (
              <div className="vRow">
                <select aria-label="观察人物" value={id} onChange={(e) => pick(e.target.value)}>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <b>
                  {m.mood} · {s.act}
                </b>
              </div>
            )}
            {tab === '团体' && (
              <>
                <h2>{d.phase}</h2>
                <p>
                  团体观察 · {d.flow.atmosphere}{' '}
                  {d.flow.center && ' · 关系中心 ' + nameOf(w, d.flow.center)}
                </p>
                {d.flow.guide && <blockquote>{d.flow.guide}</blockquote>}
                {d.flow.queue.slice(-4).map((q) => (
                  <button key={q.at} className="vEntry" onClick={() => jump(q.at)}>
                    {q.lost ? '未接住' : '还在等'} · {nameOf(w, q.owner)}　{q.words} ↗
                  </button>
                ))}
                {d.flow.events.slice(-4).map((x, i) => (
                  <button key={i} className="vEntry" onClick={() => jump(x.at)}>
                    {x.what} · 第 {x.at} 条 ↗
                  </button>
                ))}
                <div className="vPair">
                  {(['安全感', '焦虑'] as const).map((k, i) => (
                    <div key={k}>
                      {k} <b>{d.group[k]}</b>
                      <Trend values={d.activity.slice(-45).map((x) => (i ? x.stress : x.safety))} />
                    </div>
                  ))}
                </div>
                <Bars items={Object.entries(d.group).slice(2)} />
                <h3>此刻谁想开口</h3>
                {[...d.intents]
                  .sort((a, b) => b.ready - a.ready)
                  .map((p) => (
                    <button
                      className="vEntry"
                      key={p.id}
                      onClick={() => {
                        pick(p.id)
                        open('内心')
                      }}
                    >
                      <b>
                        {nameOf(w, p.id)}　{p.act}
                      </b>
                      <small>
                        {p.why} · 意愿 {p.ready}
                      </small>
                    </button>
                  ))}
              </>
            )}
            {tab === '内心' && (
              <>
                <h3>注意力 · {f.action}</h3>
                <Bars items={f.attention.map((x) => [x.text, x.share])} />
                <p>没说出口　{f.unspoken}</p>
                <h3>此刻的防御 · {f.mode}</h3>
                <p>对外　{f.surface}</p>
                <p>自己的解释　{f.reason}</p>
                <p>潜在动机　{f.motive}</p>
                <h3>
                  积压 {f.pressure} / 临界 {f.limit}
                </h3>
                <Bars
                  items={[
                    ['愤怒', f.anger],
                    ['羞耻', f.shame],
                    ['失望', f.disappointment],
                    ['疲劳', f.fatigue],
                    ['亏欠', f.debt],
                    ['被忽略', f.miss],
                    ['释然', f.relief],
                  ]}
                />
                <h3>对你的印象</h3>
                <p>
                  {f.image} {f.promise && '还等着你兑现「' + f.promise + '」'}
                </p>
                <p>
                  兑现 {f.kept} · 逾期 {f.broken} · {f.absence} 夜没有直接交流
                </p>
                <h3>六个侧面</h3>
                {[
                  ['别人看到的我', s.mask],
                  ['我以为', s.story],
                  ['隐愿', m.desire],
                  ['害怕', s.fear],
                  ['防御习惯', s.defense],
                  ['很少承认', s.buried],
                ].map(([k, v]) => (
                  <p key={k}>
                    <b>{k}</b>　{v}
                  </p>
                ))}
                <h3>
                  选择与退步 · {s.practice} 次积累 / {s.falls} 次退回
                </h3>
                {s.skills.map((x) => (
                  <button className="vEntry" key={x.at} onClick={() => jump(x.at)}>
                    第 {x.night} 夜 · {x.what} ↗
                  </button>
                ))}
                <h3>听到的话和自己的猜测</h3>
                {!s.beliefs.length && <p>还没有留下印象。</p>}
                {[...s.beliefs].reverse().map((x) => (
                  <div className="vEntry" key={x.at}>
                    <button onClick={() => jump(x.at)}>
                      第 {x.night} 夜 · {nameOf(w, x.from)}「{x.words}」↗
                    </button>
                    <p>
                      {x.read}　把握 {x.certainty}%
                    </p>
                    {x.revised && <button onClick={() => jump(x.cause!)}>{x.revised} ↗</button>}
                  </div>
                ))}
              </>
            )}
            {tab === '关系' && (
              <>
                <div className="vRow">
                  <b>
                    {nameOf(w, id)} <ArrowRight size={14} />
                  </b>
                  <select
                    aria-label="选择对方"
                    value={other}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {w.people
                      .filter((p) => p.id !== id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                  {d.by[other] && (
                    <button
                      onClick={() => {
                        pick(other)
                        choose(id)
                      }}
                    >
                      反过来看
                    </button>
                  )}
                </div>
                {relation ? (
                  <>
                    <Bars items={facets.map((k, i) => [k, relation.v[i]])} />
                    <button className="vEntry" onClick={() => jump(relation.at)}>
                      最近触动 · 第 {relation.at} 条 ↗
                    </button>
                  </>
                ) : (
                  <p>两人还没有直接或间接的互动。</p>
                )}
                <h3>圈内变化</h3>
                {mental.bonds.map((b) => (
                  <button key={b.a + b.b} className="vEntry" onClick={() => jump(b.at)}>
                    {nameOf(w, b.a)} · {nameOf(w, b.b)}　{b.state} ↗
                  </button>
                ))}
              </>
            )}
            {tab === '场外' && (
              <>
                <h3>离开房间后</h3>
                {!story.length && <p>散场后，这里会出现生活进展、消息和下次到场状态。</p>}
                {story.map((e, i) => {
                  const page = e.night![id],
                    a = page.outside
                  return (
                    <div key={e.id} className="vEntry">
                      <b>第 {story.length - i} 次散场</b>
                      <p>{page.life}</p>
                      {page.calendar?.map((c, i) => (
                        <p key={i}>
                          <small>
                            第 {c.day} 天 · {c.channel} · {c.state} ·{' '}
                            {w.people.find((x) => x.id === c.from)?.name || c.from}
                          </small>
                          <br />
                          {c.body}
                        </p>
                      ))}
                      {a && (
                        <>
                          <p>
                            {a.plot} · {a.progress}%
                          </p>
                          <Bars
                            items={[
                              ['压力', a.load],
                              ['预算余量', a.money],
                              ['精力恢复', a.health],
                            ]}
                          />
                          <p>
                            睡眠 {a.sleep} 小时 · {a.event}
                          </p>
                          <p>
                            来自{a.contact}的消息　{a.message}
                          </p>
                          {a.arrival > 0 && (
                            <p>
                              {a.reason} ·{' '}
                              {a.arrival > 10 ? '本夜请假' : '迟到 ' + a.arrival + ' 轮'}
                            </p>
                          )}
                          {a.meeting && <p>{a.meeting}</p>}
                          {a.news && (
                            <p>
                              被允许转告 · {nameOf(w, a.news.from)}　{a.news.body}
                            </p>
                          )}
                        </>
                      )}
                      {page.mail.map((x, j) => (
                        <p key={x.from + j}>
                          私聊 · {nameOf(w, x.from)}　{x.body}
                        </p>
                      ))}
                    </div>
                  )
                })}
              </>
            )}
            {tab === '余波' && (
              <>
                <h2>一句话之后</h2>
                <p>按玩家发言回看直接反应与后来可能受它影响的互动。这些关联只代表游戏推演。</p>
                {!d.echoes.length && <p>向一位成员发言后，再来这里回看。</p>}
                {d.echoes
                  .filter((x) => x.at === x.root)
                  .reverse()
                  .map(
                    (r, i, a) =>
                      a.findIndex((y) => y.root === r.root) === i && (
                        <div key={r.root} className="vEntry">
                          <b>你说「{w.log[r.root - 1].body}」</b>
                          {d.echoes
                            .filter((x) => x.root === r.root)
                            .map((x) => (
                              <button
                                className="vRipple"
                                key={x.at + x.to + x.from}
                                onClick={() => jump(x.at)}
                              >
                                第 {x.night} 夜　{nameOf(w, x.from)} → {nameOf(w, x.to)} · {x.why} ↗
                              </button>
                            ))}
                        </div>
                      ),
                  )}
              </>
            )}
            <small>以上为虚构人物的模拟与推测。点击记录回到当时。</small>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
