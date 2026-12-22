import { useState } from 'react'
import { Face } from '../Views'
import { names } from '../model'
import { afterHours, threads, manner } from './afterHours'
import { reply } from './chapters'

export function Whispers({ path }: { path: string }) {
  const { known, logs } = afterHours(path)
  const [topic, select] = useState(() => logs.at(-1)?.topic ?? 0)
  if (!logs.length) return null
  return (
    <details className="tnWhispers">
      <summary>散场后的私语 · {logs.length} 条记录</summary>
      <p>旁观视角 · 这里的对话只有当事人听过。</p>
      <div className="tnTabs">
        {threads.map(
          ({ title, start }, i) =>
            start <= path.length && (
              <button key={title} aria-pressed={topic === i} onClick={() => select(i)}>
                {title}
              </button>
            ),
        )}
      </div>
      <ol>
        {logs
          .filter((l) => l.topic === topic)
          .map((l) => (
            <li key={l.night}>
              <div>
                <Face id={l.from} size={34} />
                <div>
                  <small>
                    第 {l.night} 夜　{l.reason}
                  </small>
                  <strong>
                    {names[l.from]}
                    {l.to ? ' → ' + names[l.to] : ''}
                  </strong>
                </div>
                {l.to && <Face id={l.to} size={34} />}
              </div>
              <p>{l.to ? '“' + l.line + '”' : l.line}</p>
            </li>
          ))}
      </ol>
      <small>知道这件事的人　{[...known[topic]].map((k) => names[k]).join('、')}</small>
    </details>
  )
}

export function Observation({ path, id, speaker }: { path: string; id: string; speaker: string }) {
  const { known, logs } = afterHours(path)
  const heard = threads.filter((_, i) => known[i].has(id))
  const last = logs.filter((l) => l.from === id || l.to === id).at(-1)
  const turns = Array.from(path, (_, i) => i).filter((i) => reply(path, i)[1] === id)
  const recent = turns.at(-1)
  const mood =
    last?.from === id && !last.to ? 2 : recent !== undefined && recent >= path.length - 2 ? 0 : 1
  return (
    <div className="tnObserve" aria-live="polite">
      <div>
        <Face id={id} size={40} />
        <div>
          <strong>
            {names[id]}　·　{id === speaker ? '正在说话' : '看向' + names[speaker]}
          </strong>
          <p>{manner[id][mood]}</p>
        </div>
      </div>
      {recent !== undefined && (
        <p>
          第 {recent + 1} 夜说过「{reply(path, recent)[2]}」
        </p>
      )}
      {heard.length > 0 && <small>私下知道　{heard.map((t) => t.title).join('、')}</small>}
    </div>
  )
}
