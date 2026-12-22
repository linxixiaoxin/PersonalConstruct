import { useState } from 'react'
import { addressedTo, between, changesOf, stateOf, factors, type World } from './engine'
import { nameOf, Portrait, signed } from './shared'
export function Network({ w, replay }: { w: World; replay: (at: number) => void }) {
  const [at, seek] = useState(w.log.length),
    [metric, set] = useState(0)
  const data = stateOf(w, at),
    base = stateOf(w, 0)
  const latest = w.log
    .slice(0, at)
    .reverse()
    .flatMap(changesOf)[0]
  const [selected, pick] = useState<string[]>([])
  const a = selected[0] || latest?.from || w.people[0].id,
    b = selected[1] || latest?.to || w.people[1].id
  const points = w.people.map((person, i) => {
    const angle = (i * 2 * Math.PI) / w.people.length
    return {
      person,
      x: 50 + 41 * Math.sin(angle),
      y: 50 - 41 * Math.cos(angle),
    }
  })
  const edges = points
    .flatMap((p) =>
      points
        .filter((q) => q !== p)
        .map((q) => {
          const x = p.person.id,
            y = q.person.id
          const delta = data.get(x, y).scores[metric] - base.get(x, y).scores[metric]
          return { p, q, x, y, delta, active: x === a && y === b }
        }),
    )
    .filter((e) => e.delta || e.active)
    .sort((x, y) => Number(x.active) - Number(y.active))
  const proof = w.log
    .slice(0, at)
    .map((e, i) => ({ e, i }))
    .reverse()
    .filter(({ e }) => between(e,a,b))
  const idle = points.filter(
    ({ person }) =>
      !w.log
        .slice(0, at)
        .some(
          (e) =>
            e.kind !== 'rating' &&
            e.kind !== 'meet' &&
            (e.who === person.id || addressedTo(e).includes(person.id)),
        ),
  )
  const interactions = w.log.slice(0, at).filter((e) => e.kind === 'speech' || e.kind === 'gesture')
  const links = new Map(w.people.map((p) => [p.id, new Set<string>()]))
  const inbound = new Map(w.people.map((p) => [p.id, new Set<string>()]))
  for (const e of interactions) {
    for (const id of addressedTo(e)) {
      if (e.who === id || !links.has(e.who) || !links.has(id)) continue
      links.get(e.who)!.add(id)
      links.get(id)!.add(e.who)
      inbound.get(id)!.add(e.who)
    }
  }
  const top = Math.max(...Array.from(inbound.values(), (s) => s.size))
  const clusters: string[] = []
  for (const [x, neighbors] of links)
    for (const y of neighbors)
      if (y > x)
        for (const z of neighbors)
          if (z > y && links.get(y)?.has(z))
            clusters.push([x, y, z].map((id) => nameOf(w, id)).join('、'))
  return (
    <details className="tnNetwork">
      <summary>关系地图　·　沿时间轴查看变化</summary>
      <div className="tnNetworkGrid">
        <div className="tnGraph">
          <svg viewBox="0 0 100 100" aria-label="单向关系较初始值的变化">
            {edges.map(({ p, q, x, y, delta, active }) => {
              const dx = q.x - p.x,
                dy = q.y - p.y,
                d = Math.hypot(dx, dy)
              const color = !delta
                ? '#938361'
                : (metric === 2 ? delta < 0 : delta > 0)
                  ? '#1b775c'
                  : '#ba5438'
              const len = d - 8
              return (
                <g
                  key={x + y}
                  onClick={() => pick([x, y])}
                  opacity={active ? 1 : 0.58}
                  transform={
                    'translate(' +
                    p.x +
                    ' ' +
                    p.y +
                    ') rotate(' +
                    (Math.atan2(dy, dx) * 180) / Math.PI +
                    ') translate(0 -1.6)'
                  }
                >
                  <title>
                    {nameOf(w, x)} → {nameOf(w, y)} {signed(delta)}
                  </title>
                  <path
                    d={'M7 0 H' + len}
                    stroke={color}
                    strokeWidth={0.35 + Math.min(1.4, Math.abs(delta) / 10) + (active ? 0.5 : 0)}
                    strokeDasharray={delta ? '' : '2 1'}
                  />
                  <path d={'M' + len + ' 0 l-3 -1.6 v3.2 Z'} fill={color} />
                  <path d={'M7 0 H' + len} stroke="transparent" strokeWidth="3" />
                </g>
              )
            })}
          </svg>
          {points.map(({ person, x, y }) => (
            <button
              key={person.id}
              aria-pressed={person.id === a}
              style={{ left: x + '%', top: y + '%' }}
              onClick={() => pick([person.id, person.id === b ? a : b])}
            >
              <Portrait person={person} size={40} />
              {person.name}
            </button>
          ))}
        </div>
        <div>
          <div className="cwRow">
            <strong>
              第 {data.meeting} 次聚会 · {at} / {w.log.length}
            </strong>
            <select aria-label="地图维度" value={metric} onChange={(e) => set(+e.target.value)}>
              {factors.map((f, i) => (
                <option key={f} value={i}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <input
            aria-label="关系时间轴"
            type="range"
            min="0"
            max={w.log.length}
            value={at}
            onChange={(e) => {
              seek(+e.target.value)
            }}
          />
          <p>
            箭头从观察者指向对象。绿色表示
            {metric === 2 ? '紧张减轻' : factors[metric] + '增加'}
            ，红色相反。变化越大，线越粗。虚线表示无净变化。
          </p>
          <div className="cwRow">
            <select
              aria-label="地图观察者"
              value={a}
              onChange={(e) => pick([e.target.value, e.target.value === b ? a : b])}
            >
              {w.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            →
            <select aria-label="地图对象" value={b} onChange={(e) => pick([a, e.target.value])}>
              {w.people
                .filter((p) => p.id !== a)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>
          <h3>
            {factors[metric]}　{base.get(a, b).scores[metric]} → {data.get(a, b).scores[metric]}
          </h3>
          {proof.slice(0, 3).map(({ e, i }) => (
            <button className="cwHistory" key={e.id} onClick={() => replay(i + 1)}>
              <small>
                第 {i + 1} 条 · {signed(between(e,a,b)!.delta[metric])}　回放 ›
              </small>
              {e.body}
              <span>{between(e,a,b)!.why}</span>
            </button>
          ))}
          {!proof.length && <p>此时还没有这对人物的关系记录。</p>}
          {top >= 2 && (
            <p>
              收到最多不同成员直接回应的人　
              {w.people
                .filter((p) => inbound.get(p.id)?.size === top)
                .map((p) => p.name)
                .join('、')}
              （{top} 人）
            </p>
          )}
          {!!clusters.length && (
            <details>
              <summary>彼此都有直接往来的三人组 · {clusters.length}</summary>
              {clusters.map((c, i) => (
                <p key={i}>{c}</p>
              ))}
            </details>
          )}
          {idle.length > 0 && (
            <p>
              尚未发言或被直接点名的人　
              {idle.map((p) => p.person.name).join('、')}
            </p>
          )}
        </div>
      </div>
    </details>
  )
}
