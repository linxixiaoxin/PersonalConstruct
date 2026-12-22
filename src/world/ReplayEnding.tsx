import { useState } from 'react'
import { ArrowRight, GitBranch } from 'lucide-react'
import { names, night } from '../model'
import { afterHours, threads } from './afterHours'
import { scene, reply, ending } from './chapters'

// Keep the actual responses, not just button indices. Some choices only exist
// after a previous intervention, so stop at the first unavailable response.
function simulate(original: string, at: number, pick: number) {
  let path = original.slice(0, at) + pick
  for (let i = at + 1; i < 12; i++) {
    const label = reply(original, i)[0]
    const index = scene(path, i)[4].findIndex((o) => o[0] === label)
    if (index < 0) break
    path += index
  }
  return path
}
function changeOfNews(original: string, alt: string) {
  const a = afterHours(original).logs,
    b = afterHours(alt).logs
  for (const [i, t] of threads.entries()) {
    const before = a.filter((e) => e.topic === i),
      after = b.filter((e) => e.topic === i)
    const describe = (e: (typeof before)[number]) =>
      e.to ? names[e.from] + '告诉了' + names[e.to] : names[e.from] + '没有转述'
    for (let j = 0; j < Math.max(before.length, after.length); j++) {
      const old = before[j],
        now = after[j]
      if (old && now && describe(old) === describe(now)) continue
      return (
        '「' +
        t.title +
        '」在' +
        night((old || now).night) +
        '有了变化。原来' +
        (old ? describe(old) : '没有动静') +
        '，现在' +
        (now ? describe(now) : '没有动静') +
        '。'
      )
    }
  }
  return ''
}

export function ReplayEnding({ path, adopt }: { path: string; adopt: (next: string) => void }) {
  const [at, setAt] = useState(3)
  const [pick, setPick] = useState<number>()
  const options = scene(path, at)[4]
  const alternative = pick ?? (Number(path[at]) + 1) % 3
  const next = simulate(path, at, alternative)
  const whole = next.length === 12
  const old = reply(path, at),
    other = reply(next, at)
  const message = whole ? changeOfNews(path, next) : ''
  return (
    <details className="tnTry">
      <summary>
        <GitBranch size={16} />
        如果只改一晚呢？
      </summary>
      <p>先试演，不会改动存档。后面的回应尽量保持原样。</p>
      <select
        aria-label="试演夜次"
        value={at}
        onChange={(e) => {
          setAt(Number(e.target.value))
          setPick(undefined)
        }}
      >
        {Array.from(path, (_, i) => (
          <option key={i} value={i}>
            {night(i + 1)} · {scene(path, i)[0]}
          </option>
        ))}
      </select>
      <p>{scene(path, at)[2]}</p>
      <div className="tnInstead">
        {options.map(([label], i) =>
          i === Number(path[at]) ? null : (
            <button key={i} aria-pressed={i === alternative} onClick={() => setPick(i)}>
              {label}
            </button>
          ),
        )}
      </div>
      <div className="tnChanges">
        {[old, other].map((o, i) => (
          <div key={i}>
            <small>
              {i ? '试演' : '原路线'} · {o[0]}
            </small>
            <p>
              {names[o[1]]}说，“{o[2]}”
            </p>
            <small>散场后</small>
            <p>{o[4]}</p>
          </div>
        ))}
      </div>
      {whole ? (
        <>
          <strong>
            {ending(path)[0] === ending(next)[0]
              ? '结局仍是「' + ending(path)[0] + '」'
              : '结局从「' + ending(path)[0] + '」变为「' + ending(next)[0] + '」'}
          </strong>
          {message && <p>{message}</p>}
        </>
      ) : (
        <p>
          {night(next.length + 1)}的「{reply(path, next.length)[0]}」已无法选择。你可以从那里接着走。
        </p>
      )}
      <button className="tnAdopt" onClick={() => adopt(next)}>
        {whole ? '另存这条路线' : '另存分支，继续选择'}
        <ArrowRight size={16} />
      </button>
    </details>
  )
}
