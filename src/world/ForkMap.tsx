import { useState } from 'react'
import { afterHours } from './afterHours'
import { names } from '../model'
import { Face } from '../Views'
import { scene, reply, ending } from './chapters'

export function ForkMap({ routes, path }: { routes: string[]; path: string }) {
  const [compare, pick] = useState(routes.find((r) => r !== path) || '')
  const [night, set] = useState<number>()
  if (!compare || !path) return null
  const fork = Array.from(compare).findIndex((c, i) => c !== path[i])
  const at = night ?? (fork < 0 ? 0 : fork)
  const last = Math.max(path.length, compare.length)
  return (
    <details className="tnFork">
      <summary>对照两条路线</summary>
      <label>
        当前路线和
        <select
          aria-label="对照路线"
          value={compare}
          onChange={(e) => {
            pick(e.target.value)
            set(undefined)
          }}
        >
          {routes.map(
            (r, i) =>
              r !== path && (
                <option key={r} value={r}>
                  路线 {i + 1} · {r.length === 12 ? ending(r)[0] : r.length + ' 夜'}
                </option>
              ),
          )}
        </select>
      </label>
      <div className="tnTree">
        {Array.from({ length: last }, (_, i) => {
          const split = i >= fork && fork >= 0
          return (
            <button
              key={i}
              aria-pressed={i === at}
              aria-label={'对照第 ' + (i + 1) + ' 夜'}
              onClick={() => set(i)}
            >
              <svg viewBox="0 0 30 64" preserveAspectRatio="none" aria-hidden="true">
                {[path, compare].map((p, k) => {
                  const y = split ? (k ? 48 : 16) : 32,
                    prev = i === fork ? 32 : y
                  return (
                    i < p.length && (
                      <g key={k} fill={k && split ? '#ac6837' : '#236653'}>
                        <path
                          fill="none"
                          stroke={k && split ? '#ac6837' : '#236653'}
                          strokeWidth="2"
                          d={'M0 ' + prev + ' L15 ' + y + ' H30'}
                        />
                        <circle cx="15" cy={y} r={at === i ? 5 : 3} />
                      </g>
                    )
                  )
                })}
              </svg>
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="tnCompare">
        {[path, compare].map((p, k) => {
          const r = p[at] ? reply(p, at) : null
          const moves = afterHours(p.slice(0, at + 1)).logs.filter((l) => l.night === at)
          return (
            <section key={k}>
              <small>
                {k ? '路线 ' + (routes.indexOf(p) + 1) : '当前路线'}　·　第 {at + 1} 夜
              </small>
              {r ? (
                <>
                  <h3>{scene(p, at)[0]}</h3>
                  <p>你选择了「{r[0]}」</p>
                  <div>
                    <Face id={r[1]} size={34} />
                    {names[r[1]]}
                  </div>
                  <p>“{r[2]}”</p>
                  <small>散场后</small>
                  <p>{r[4]}</p>
                  {moves.map((m) => (
                    <p key={m.topic}>
                      {names[m.from]}
                      {m.to ? ' → ' + names[m.to] : ' · ' + m.reason}
                    </p>
                  ))}
                </>
              ) : (
                <p>尚未经历</p>
              )}
            </section>
          )
        })}
      </div>
    </details>
  )
}
