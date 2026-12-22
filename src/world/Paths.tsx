import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { type World } from './engine'
import { Pulse, Trend } from './Pulse'
import { nameOf } from './shared'
import { dynamics } from './interior'
import './paths.css'
type Branch = {
  label: string
  w: World
  image: string
  metrics: Record<string, number>
  trend: {
    night: number
    safety: number
    pressure: number
    trust: number
    spoken: number
    rupture: number
  }[]
}
export function Paths({ w, close, long = false }: { w: World; close: () => void; long?: boolean }) {
  const actors = w.people.filter((p) => !p.player && p.id !== 'T')
  const [at, mark] = useState(w.log.length),
    [target, pick] = useState(actors.find((p) => p.id === 'Z')?.id || actors[0]?.id),
    [nights, set] = useState(long ? 12 : 5)
  const [result, save] = useState<Branch[]>([]),
    [status, show] = useState(''),
    [active, open] = useState<World>(),
    [error, warn] = useState('')
  const job = useRef<Worker | null>(null)
  useEffect(() => () => job.current?.terminate(), [])
  const start = dynamics(w, at).night
  const count = long ? nights - 1 : nights === 12 ? Math.max(1, 12 - start) : nights
  function cancel() {
    job.current?.terminate()
    job.current = null
    show('')
  }
  function run() {
    cancel()
    warn('')
    save([])
    show('准备分支…')
    const worker = new Worker(new URL('./paths.worker.ts', import.meta.url), { type: 'module' })
    job.current = worker
    worker.onerror = () => {
      warn('推演意外中止')
      cancel()
    }
    worker.onmessage = ({ data }) => {
      if (data.status) return show(data.status)
      if (data.error) warn(data.error)
      if (data.branches) save(data.branches)
      cancel()
    }
    worker.postMessage({ base: w, at, target, limit: count, turns: long ? 4 : 6, compare: !long })
  }
  const e = w.log[at - 1]
  return createPortal(
    <div className="vShade">
      <div className="paPanel" role="dialog" aria-label={long ? '长期稳定性' : '平行人生'}>
        <div className="vRow">
          <b>{long ? '长期稳定性' : '平行人生'}　/　V4.7</b>
          <button onClick={close}>关闭</button>
        </div>
        <p>
          {long
            ? '每夜四轮，持续使用同一段历史，观察重复、冲突及人物状态的漂移。'
            : '从所选发言之后出发，比较六种选择。只在本机推演，原存档保持不变。'}
        </p>
        <fieldset disabled={!!status}>
          {!long && (
            <>
              <div>
                第 {start} 夜 · {at} / {w.log.length}　
                {e ? nameOf(w, e.who) + '　' + e.body : '入座之前'}
              </div>
              <input
                type="range"
                aria-label="分支起点"
                min="0"
                max={w.log.length}
                value={at}
                onChange={(e) => {
                  mark(+e.target.value)
                  save([])
                }}
              />
            </>
          )}
          <div className="paControls">
            <select
              aria-label="分支观察对象"
              value={target}
              onChange={(e) => {
                pick(e.target.value)
                save([])
              }}
            >
              {actors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="推演长度"
              value={nights}
              onChange={(e) => {
                set(+e.target.value)
                save([])
              }}
            >
              {(long ? [12, 30, 100] : [5, 8, 12]).map((n) => (
                <option key={n} value={n}>
                  {long ? n + ' 夜' : n === 12 ? '至第十二夜' : '再聚 ' + n + ' 夜'}
                </option>
              ))}
            </select>
            <button onClick={run} disabled={!target || (!long && nights === 12 && start >= 12)}>
              {long ? '开始长测' : '同时推演六条路径'}
            </button>
          </div>
        </fieldset>
        {status && (
          <p role="status">
            {status}　<button onClick={cancel}>停止</button>
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {result.length > 0 && (
          <p>
            曲线展示每夜的团体安全感与{nameOf(w, target)}的情绪积压。数值来自游戏推演。
            <button
              onClick={() => {
                const a = document.createElement('a')
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(result)], { type: 'application/json' }),
                )
                a.download = '平行推演.json'
                a.click()
                setTimeout(() => URL.revokeObjectURL(a.href), 5000)
              }}
            >
              导出完整记录
            </button>
          </p>
        )}
        <div className="paGrid">
          {result.map((b) => {
            const end = b.trend.at(-1)!
            return (
              <div key={b.label}>
                <b>
                  {b.label} · 第 {end.night} 夜
                </b>
                <div className="paTrends">
                  <div>
                    安全 {end.safety}
                    <Trend values={b.trend.map((x) => x.safety)} />
                  </div>
                  <div>
                    积压 {end.pressure}
                    <Trend values={b.trend.map((x) => x.pressure)} />
                  </div>
                </div>
                <p>
                  最后一夜发言 {end.spoken} 次　信任倾向 {end.trust}
                  <br />
                  重复句 {b.metrics.重复句}　分歧 {b.metrics.分歧}　修复 {b.metrics.修复}
                </p>
                <p>「{b.image}」</p>
                <button onClick={() => open(b.w)}>回看分支</button>
                <details>
                  <summary>逐句记录</summary>
                  {b.w.log.slice(at).map((x, i) => (
                    <p key={i}>
                      {nameOf(w, x.who)}　{x.body}
                    </p>
                  ))}
                </details>
              </div>
            )
          })}
        </div>
      </div>
      {active && <Pulse w={active} close={() => open(undefined)} />}
    </div>,
    document.body,
  )
}
