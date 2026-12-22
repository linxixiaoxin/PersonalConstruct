import { api, online } from './shared'
import type { Story } from './Player'
import { useState } from 'react'
import { ArrowRight, BookOpen, Moon, GitBranch } from 'lucide-react'
import { Face } from '../Views'
import { names } from '../model'
import { nights, reply, ending, scene, quietTurns } from './chapters'
import { Ambience, WindowScene } from './Ambience'
import { Armchair, Smile, Meh, Frown } from 'lucide-react'
import { ForkMap } from './ForkMap'
import { ReplayEnding } from './ReplayEnding'
import { cast, afterHours } from './afterHours'
import { Observation, Whispers } from './Whispers'

const key = 'circle-twelve-v1'
function load(): Story {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    const valid = (s: unknown) => typeof s === 'string' && /^[012]{0,12}$/.test(s)
    if (
      valid(data.path) &&
      Array.isArray(data.routes) &&
      data.routes.every(valid) &&
      Number.isInteger(data.at) &&
      data.at >= 0 &&
      data.at <= data.path.length
    )
      return data
  } catch {}
  return { path: '', routes: [], at: 0 }
}
const count = (path: string, id: string) =>
  Array.from(path, (_, i) => reply(path, i)[1]).filter((x) => x === id).length
export function Nights({ cloud, sync }: { cloud?: Story; sync: (s: Story) => void }) {
  const [pending, lock] = useState(false)
  const [watch, observe] = useState('')
  const [story, set] = useState(() => cloud || load()),
    [journal, open] = useState(false),
    [warn, error] = useState(false)
  const { path, routes, at } = story
  const past = path.slice(0, at),
    done = at === 12
  const [title, focus, line, cue, choices] = scene(path, Math.min(at, 11))
  const current = path[at] ? reply(path, at) : null
  const memory = at ? reply(path, at - 1) : null
  const speaker = current?.[1] || focus
  const [end, after] = ending(path)
  const seen = path.slice(0, at + 1)
  const seats = cast.slice()
  if (past[2] === '0') [seats[0], seats[3]] = [seats[3], seats[0]]
  if (past[2] === '1') seats.unshift(seats.pop()!)
  const absent = at === 6 && current ? 'H' : at === 7 && !current && past[6] === '1' ? 'H' : ''
  const memoryLog = afterHours(past).logs
  async function save(next: Story) {
    if (pending) return
    if (cloud) {
      lock(true)
      try {
        await api('story', { ...next, rev: cloud.rev })
        next = { ...next, rev: (cloud.rev || 0) + 1 }
        sync(next)
        error(false)
      } catch {
        error(true)
        return
      } finally {
        lock(false)
      }
    }
    set(next)
    observe('')
    try {
      if (!cloud) localStorage.setItem(key, JSON.stringify(next))
      error(false)
    } catch {
      error(true)
    }
    open(false)
    window.scrollTo(0, 0)
  }
  function choose(i: number) {
    const next = past + i
    const saved = path.startsWith(next) ? path : next
    keep(saved,at)
  }
  function keep(saved:string,position:number) {
    const all = [...new Set([...routes, path, saved])].filter(Boolean)
    save({
      path: saved,
      at:position,
      routes: all.filter((a) => !all.some((b) => b !== a && b.startsWith(a))),
    })
  }
  const earlier = Array.from(past, (_, i) => i)
    .reverse()
    .find((i) => reply(path, i)[1] === focus && i < at - 1)
  return (
    <main className="cw tn">
      <header>
        <a href="#world=live">← 团体现场</a>
        <strong>
          <Moon size={17} /> 忘忧十二夜
        </strong>
        <button onClick={() => open(!journal)}>
          <BookOpen size={16} />
          {journal ? '返回故事' : '我的手记'}
        </button>
      </header>
      <div className="tnWrap" inert={pending}>
        {cloud && <a href="#world=mine">{pending ? '同步中…' : '我的 · 查看进度'}</a>}
        {warn && (
          <p role="alert">
            {cloud ? '未能同步，请刷新后再试。' : '浏览器无法保存，离开后本次进度可能丢失。'}
          </p>
        )}
        <div className="tnRail">
          {nights.map((_, i) => (
            <button
              key={i}
              disabled={i > path.length}
              aria-label={
                '第' + (i + 1) + '夜' + (i <= path.length ? ' ' + scene(path, i)[0] : ' 未开启')
              }
              aria-current={at === i ? 'step' : undefined}
              className={path[i] ? 'read' : ''}
              onClick={() => save({ ...story, at: i })}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="tnExtras">
          {!__CIRCLE_BUILD__ && <a href="/">忘忧十二夜首页</a>}
          {online && !cloud && <a href="#world=mine">登录查看账号存档</a>}
          <a href="#world=studio">剧本工坊</a>
          <a href={cloud ? '#world=ensemble' : '?online#world=ensemble'}>
            多人围坐 · 2–6 人{cloud ? '' : '（需账号）'}
          </a>
        </div>
        {journal ? (
          <section className="tnPaper">
            <small>观察日记　/　当前路线 · {seen.length} 夜</small>
            <h1>谁接住了我的话？</h1>
            <Whispers key={seen} path={seen} />
            <ForkMap routes={routes} path={path} />
            <div className="tnCast">
              {cast.map((id) => (
                <div key={id}>
                  <Face id={id} size={42} />
                  {names[id]}
                  <b>{count(seen, id)} 次</b>
                </div>
              ))}
            </div>
            <p>
              你选择了 {quietTurns(seen).length}{' '}
              次暂缓或留白。点击下方任一夜，换一种回应即可保留原路并分支。
            </p>
            {quietTurns(seen).length > 0 && (
              <details>
                <summary>查看这些选择</summary>
                {quietTurns(seen).map((i) => (
                  <p key={i}>
                    第 {i + 1} 夜　{reply(seen, i)[0]}
                  </p>
                ))}
              </details>
            )}
            {Array.from(seen, (_, i) => (
              <button className="tnEntry" key={i} onClick={() => save({ ...story, at: i })}>
                <small>
                  第 {i + 1} 夜 · {scene(path, i)[0]}
                </small>
                <strong>
                  {reply(path, i)[0]} → {names[reply(path, i)[1]]}
                </strong>
                {reply(path, i)[3]}
              </button>
            ))}
            <h2>
              <GitBranch size={18} /> 平行路线
            </h2>
            {!routes.length && <p>第一次选择后会自动记录路线。</p>}
            {routes.map((p, j) => {
              const diff = Array.from(p).findIndex((c, i) => path[i] !== c)
              return (
                <button
                  className="tnEntry"
                  key={p}
                  onClick={() =>
                    save({
                      ...story,
                      path: p,
                      at: p.length === 12 ? 12 : p.length - 1,
                    })
                  }
                >
                  <strong>
                    路线 {j + 1}　
                    {p === path
                      ? '当前路线'
                      : diff < 0
                        ? '共同经历'
                        : '第 ' + (diff + 1) + ' 夜起不同'}
                    　·　{p.length === 12 ? ending(p)[0] : p.length + ' 夜'}
                  </strong>
                  <span className="tnDots">
                    {Array.from(p, (c, i) => (
                      <i key={i} className={c === path[i] ? '' : 'alt'}>
                        {'一二三'[Number(c)]}
                      </i>
                    ))}
                  </span>
                  {diff >= 0 && (
                    <span>
                      {reply(p, diff)[0]} → {names[reply(p, diff)[1]]}「{reply(p, diff)[2]}」
                    </span>
                  )}
                </button>
              )
            })}
          </section>
        ) : done ? (
          <section className="tnPaper tnEnd">
            <Moon size={36} />
            <small>终章　/　十二夜之后</small>
            <h1>{end}</h1>
            <p>{after}</p>
            <p>{memory?.[4]}</p>
            <div className="tnObserve">
              <small>留给自己的问题</small>
              <p>第一晚，你选择了「{reply(path, 0)[0]}」。如果再坐回那把椅子，你还会这样回应吗？</p>
              <p>
                十二夜里，{new Set(Array.from(path, (_, i) => reply(path, i)[1])).size}{' '}
                位成员接过你的话。
              </p>
            </div>
            <ReplayEnding key={path} path={path} adopt={next=>keep(next,next.length)} />
            <button className="tnNext" onClick={() => open(true)}>
              翻阅十二夜手记 <ArrowRight size={17} />
            </button>
            <button onClick={() => save({ ...story, at: 0 })}>回到第一夜，保留原路线</button>
          </section>
        ) : (
          <>
            <div className="tnHeading">
              <WindowScene night={at} />
              <small>第 {at + 1} 夜　/　原创故事 · 无需连接 GPT</small>
              <h1>{title}</h1>
              <Ambience night={at} turn={current?.[0] || ''} />
            </div>
            <div className="tnScene">
              <section className="tnStage">
                <div className="tnOrbit">
                  <svg
                    className="tnGaze"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    {seats.map((id, i) => {
                      if (id === speaker || id === absent) return null
                      const angle = (i * Math.PI) / 5
                      const x = 50 + 43 * Math.sin(angle),
                        y = 50 + 42 * Math.cos(angle)
                      const target = (seats.indexOf(speaker) * Math.PI) / 5
                      const dx = 50 + 43 * Math.sin(target) - x,
                        dy = 50 + 42 * Math.cos(target) - y
                      const d = Math.hypot(dx, dy)
                      return (
                        <path
                          key={id + speaker}
                          d={
                            'M' +
                            (x + (dx * 7) / d) +
                            ' ' +
                            (y + (dy * 7) / d) +
                            'l' +
                            (dx * 4) / d +
                            ' ' +
                            (dy * 4) / d
                          }
                        />
                      )
                    })}
                  </svg>
                  {seats.map((id, i) => {
                    const angle = (Math.PI * 2 * i) / 10
                    const privateMove = memoryLog.find((l) => l.night === at && l.from === id)
                    const Expression =
                      privateMove && !privateMove.to ? Frown : memory?.[1] === id ? Smile : Meh
                    return (
                      <button
                        key={id}
                        aria-label={'观察' + names[id]}
                        aria-pressed={watch === id}
                        onClick={() => observe(watch === id ? '' : id)}
                        className={
                          'tnSeat ' + (speaker === id ? 'talk' : focus === id ? 'listen' : '')
                        }
                        style={{
                          left: 50 + 43 * Math.sin(angle) + '%',
                          top: 50 + 42 * Math.cos(angle) + '%',
                        }}
                      >
                        {absent === id ? (
                          <>
                            <Armchair size={28} />
                            暂离
                          </>
                        ) : (
                          <>
                            <Face id={id} size={48} />
                            {(privateMove || memory?.[1] === id) && (
                              <Expression className="tnMood" size={18} aria-hidden="true" />
                            )}
                            {names[id]}
                          </>
                        )}
                      </button>
                    )
                  })}
                  <div className="tnSeat tnMe" style={{ left: '24.7%', top: '84%' }}>
                    我
                  </div>
                  <div className="tnQuote" aria-live="polite" key={at + ':' + current?.[0]}>
                    <small>
                      {names[speaker]} · {current ? '回应' : '开口'}
                    </small>
                    <blockquote>“{current?.[2] || line}”</blockquote>
                    <p>{current?.[3] || cue}</p>
                  </div>
                </div>
                {watch && watch === absent ? (
                  <p className="tnLook">
                    韩教育已离席。{seen[6] === '0' ? '围巾还搭在椅背上。' : '门边的椅子空了。'}
                  </p>
                ) : watch ? (
                  <Observation path={past} id={watch} speaker={speaker} />
                ) : (
                  <p className="tnLook">点选头像，观察神态与过往经历</p>
                )}
              </section>
              <section className="tnPaper">
                {memory && (
                  <aside>
                    <small>上次散场后 · {names[memory[1]]} 悄悄说</small>
                    <p>“{memory[4]}”</p>
                  </aside>
                )}
                {earlier !== undefined && (
                  <p className="tnRecall">
                    第 {earlier + 1} 夜，{names[focus]}也曾回应你「
                    {reply(path, earlier)[2]}」
                  </p>
                )}
                {current && (
                  <p>
                    {names[focus]}问过「{line}」
                  </p>
                )}
                <h2>{current ? '换一句，看看另一条路' : '你会怎么回应？'}</h2>
                {!at && !current && <p>每晚选一次。留意谁先接话，下一晚再听散场后的私语。</p>}
                {choices.map(([label], i) => (
                  <button
                    className="tnChoice"
                    key={label}
                    aria-pressed={path[at] === String(i)}
                    onClick={() => choose(i)}
                  >
                    <small>0{i + 1}</small>
                    {label}
                    {path[at] === String(i) && ' ✓'}
                  </button>
                ))}
                {current && (
                  <button className="tnNext" onClick={() => save({ ...story, at: at + 1 })}>
                    {at === 11 ? '走向结局' : '进入下一夜'}
                    <ArrowRight size={17} />
                  </button>
                )}
                {current && afterHours(seen).logs.some((l) => l.night === seen.length) && (
                  <button
                    className="tnSecret"
                    onClick={() => {
                      open(true)
                      window.scrollTo(0, 0)
                    }}
                  >
                    散场后有新动静　查看手记 ›
                  </button>
                )}
                <small className="tnHint">
                  {warn ? '仅本次有效' : cloud ? '自动保存到账号' : '自动保存在此浏览器'}
                  　·　可回到任一已读夜晚
                </small>
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
