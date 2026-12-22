import { useState, useEffect } from 'react'
import { api, Effect } from './shared'
import { stateOf, factors, type World, type Role, type Beat } from './engine'

type Entry = { code: string; topic: string; nick: string; host: boolean }
export function CircleList({ join }: { join?: (code: string) => void }) {
  const [rooms, set] = useState<Entry[]>([]),
    [error, issue] = useState('')
  useEffect(() => {
    api('circle', { action: 'list' })
      .then((r) => set((r as unknown as { rooms: Entry[] }).rooms))
      .catch(() => issue('无法读取房间列表，请刷新重试。'))
  }, [])
  if (error) return <p>{error}</p>
  if (!rooms.length) return null
  return (
    <section className="cwPane crList">
      <h2>我的围坐</h2>
      {rooms.map((x) => (
        <a
          key={x.code}
          href={'#world=circle&resume=' + x.code}
          onClick={(e) => {
            if (join) {
              e.preventDefault()
              join(x.code)
            }
          }}
        >
          <span>
            {x.topic}
            <small>
              {x.nick} · {x.host ? '房主' : '成员'} · {x.code}
            </small>
          </span>
          <b>回到座位 →</b>
        </a>
      ))}
    </section>
  )
}

export function CircleHistory({
  room,
}: {
  room: { people: Role[]; opening: string; log: Beat[]; me: string; code: string }
}) {
  const [position, seek] = useState(-1),
    [focus, choose] = useState(room.me)
  const at = position < 0 ? room.log.length : Math.min(position, room.log.length)
  const w: World = {
    id: room.code,
    context: room.opening,
    people: room.people,
    ties: [],
    log: room.log,
    title: '围坐',
    source: '',
    updated: 0,
  }
  const state = stateOf(w, at),
    event = room.log[at - 1]
  const name = (id: string) => room.people.find((x) => x.id === id)?.name || '全组'
  const nodes = room.people.map((p, i) => {
    const a = (2 * Math.PI * i) / room.people.length - Math.PI / 2
    return { ...p, x: 180 + 134 * Math.cos(a), y: 150 + 118 * Math.sin(a) }
  })
  const links = nodes.flatMap((a) =>
    nodes
      .filter((b) => a !== b && state.get(a.id, b.id).last)
      .map((b) => ({ a, b, ...state.get(a.id, b.id) })),
  )
  return (
    <div className="crHistory">
      <div>
        <h3>
          第 {state.meeting} 次聚会 · {at} / {room.log.length}
        </h3>
        <p>{state.context}</p>
        <input
          type="range"
          aria-label="回到某条记录"
          min={0}
          max={room.log.length}
          value={at}
          onChange={(e) => seek(+e.target.value)}
        />
        <div className="cwRow">
          <button disabled={!at} onClick={() => seek(at - 1)}>
            上一条
          </button>
          <button disabled={at === room.log.length} onClick={() => seek(at + 1)}>
            下一条
          </button>
          <button onClick={() => seek(-1)}>最新</button>
        </div>
        {event && (
          <article>
            <small>
              {event.after ? '散场后 · ' : ''}
              {event.kind === 'meet'
                ? '聚会开始'
                : name(event.who) +
                  ' → ' +
                  (event.recipients?.map(name).join('、') || name(event.to))}{' '}
              · {new Date(event.time!).toLocaleString()}
            </small>
            <div>{event.body}</div>
            {event.impact && <Effect change={event.impact} />}
          </article>
        )}
        <h3>聚会与转折</h3>
        <div className="crMilestones">
          {room.log.map((e, i) =>
            i === 0 || e.kind === 'meet' || e.impact || e.after ? (
              <button
                key={e.id}
                aria-pressed={at === i + 1}
                onClick={() => {
                  seek(i + 1)
                  choose(e.impact?.from || (e.who === '*' && room.me) || e.who)
                }}
              >
                {i + 1} · {e.after ? '散场私语' : e.kind === 'meet' ? '新聚会' : name(e.who)}　
                {e.body.slice(0, 28)}
              </button>
            ) : null,
          )}
        </div>
      </div>
      <div>
        <h3>关系网络</h3>
        <p>点成员查看双向印象。绿线表示信任较强，橙线表示紧张较强。</p>
        <svg viewBox="0 0 360 300" aria-label="关系网络">
          {links.map(({ a, b, scores }) => (
            <line
              key={a.id + b.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={scores[2] > scores[0] ? '#c37538' : '#257764'}
              strokeWidth={1 + scores[1] / 18}
              opacity={a.id === focus || b.id === focus ? 0.85 : 0.2}
            />
          ))}
          {nodes.map((p) => (
            <g
              key={p.id}
              role="button"
              tabIndex={0}
              aria-label={'查看' + p.name + '的关系'}
              onKeyDown={(e) => {
                if (e.key === 'Enter') choose(p.id)
              }}
              onClick={() => choose(p.id)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={p.x - 40}
                y={p.y - 15}
                rx={15}
                width={80}
                height={30}
                fill={focus === p.id ? '#195448' : p.player ? '#f0dbb6' : '#e2eee6'}
              />
              <text
                x={p.x}
                y={p.y + 5}
                fontSize={12}
                textAnchor="middle"
                fill={focus === p.id ? 'white' : '#174d40'}
              >
                {p.name.slice(0, 6)}
              </text>
            </g>
          ))}
        </svg>
        {!links.some((l) => l.a.id === focus || l.b.id === focus) && (
          <p>{name(focus)} 暂无变化记录。点击其他成员查看。</p>
        )}
        {links
          .filter((l) => l.a.id === focus || l.b.id === focus)
          .map(({ a, b, scores, view, last }) => (
            <button
              key={a.id + b.id}
              className="crTie"
              onClick={() => seek(room.log.indexOf(last!) + 1)}
            >
              <b>
                {a.name} → {b.name}
              </b>
              <small>{factors.map((f, i) => f + ' ' + scores[i]).join(' · ')}</small>
              {view}
            </button>
          ))}
      </div>
    </div>
  )
}
