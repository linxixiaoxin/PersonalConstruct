import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowLeftRight,
  ChevronRight,
  Compass,
  LockKeyhole,
  MessagesSquare,
  BookOpen,
  Drama,
  Footprints,
  Undo2,
} from 'lucide-react'
import { byNight, names, night, nick, ids, roles, titles, range, type Position } from '../model'
import { Face, Moon, Marker, type Props } from '../Views'
import { anchor, eventNight, keyFor, connects } from '../process/Evidence'
import { dyads } from '../process/dyads'
import { actors, moves, snapshot, type Lens } from './model'
import type { Person } from './schema'
import { bookScene, prompts } from './scenario'
import { replay, type Action, type Input } from './engine'
import { ReadingRoom } from './ReadingRoom'
import './people.css'

const tabs = [
  ['mind', '心理轨迹', Footprints],
  ['pair', '彼此眼中', MessagesSquare],
  ['trial', '双人试演', Drama],
  ['library', '选材与读法', BookOpen],
] as const
type Select = (desk: Position['desk'], who?: Person, other?: Person) => void
type Context = {
  a: Person
  b: Person
  lens: Lens
  n: number
  props: Props
  pick: Select
  seek: (i: number) => void
}
function Proof({ proof, props, full = false }: { proof: string[]; props: Props; full?: boolean }) {
  const rows = proof.map(anchor)
  return (
    <div className={'pm-proof' + (full ? ' pm-long' : '')}>
      {rows.map((x, i) => {
        const label = nick(x.who) + (x.to ? ' → ' + nick(x.to) : '') + '　' + x.text
        return (
          <button
            key={x.id}
            title={label}
            aria-label={'回看第' + range(x) + '页 ' + label}
            onClick={() => props.jump(x.id, 0, { fine: true, panel: 0 })}
          >
            {full && <Marker k={x.kind} />}
            <small>
              P. {range(x)}
              {!full && rows.filter((y) => range(y) === range(x)).length > 1 ? ' · ' + (i + 1) : ''}
            </small>
            {full && (
              <>
                <span>{label}</span>
                <ChevronRight size={14} />
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}
const nothing = '到这里还缺少足够的依据。'
function Mind({ a, b, lens, n, props, pick, seek }: Context) {
  const actor = actors[a],
    intake = actor.intake,
    ready = lens.knows(intake.proof)
  const current = lens.at(a),
    past = actor.nights.filter((state, i) => i + 1 < n && lens.knows(state.proof)).at(-1)
  return (
    <>
      <div className="pm-columns">
        <section className="pm-profile">
          <div className="pm-person">
            <Face id={a} size={64} />
            <div>
              <h2>{names[a]}</h2>
              <small>{ready ? roles[ids.indexOf(a)] : '入组访谈'}</small>
            </div>
          </div>
          <div className="pm-label">
            {a === 'T' ? '带领任务与工作假设' : '从入组访谈提出的假设'}
          </div>
          {ready ? (
            <>
              <dl>
                {[
                  ['需要', intake.need],
                  ['留意', intake.attention],
                  ['担心', intake.threat],
                  ['习惯', intake.habit],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <Proof {...{ props, proof: intake.proof }} />
              <div className="pm-check">
                <b>下一次怎么验证</b>
                <p>{intake.check}</p>
              </div>
            </>
          ) : (
            <p>{nothing}读完这段访谈再看。</p>
          )}
        </section>
        <section className="pm-now">
          <div className="pm-row">
            <div className="pm-label">
              {night(n)}
              {n > 0 ? ' · ' + titles[n] : ''}
            </div>
            {current && <span className="pm-chip">{moves[current.move]}</span>}
          </div>
          {current ? (
            <>
              <h2>{current.title}</h2>
              <p className="pm-idea">{current.thought}</p>
              {past && (
                <button className="pm-before" onClick={() => seek(lens.when(past))}>
                  回看{night(lens.when(past))} <span>{past.title}</span>
                  <ChevronRight size={13} />
                </button>
              )}
              <div className="pm-label">现场依据 · 点开回看</div>
              <Proof proof={current.proof} props={props} full />
              <div className="pm-links">
                <button onClick={() => pick('pair', a, b)}>
                  {names[a]}和{names[b]}怎样看彼此 <ArrowRight size={15} />
                </button>
                <button onClick={() => pick('trial')}>
                  邀请两人试演 <Drama size={15} />
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>{n ? '这夜的观察还没读全' : '先听这个人为什么来'}</h2>
              <p>
                {n
                  ? '逐夜解读会等到相关动作都已读过才显示。可以先回看已有的现场记录。'
                  : '单独访谈帮助读者理解人物。其他成员能知道什么，要看之后在团体里实际透露了什么。'}
              </p>
              <Proof
                props={props}
                proof={props.list
                  .filter((x) => eventNight(x) === n && (x.who + x.to).includes(a))
                  .slice(-4)
                  .map((x) => x.id)}
                full
              />
            </>
          )}
        </section>
      </div>
      <div className="pm-row pm-title">
        <h3>十二夜里的变化</h3>
        <button onClick={() => props.jump(props.e.id, 3, { a, b: '' })}>
          看阶段解读 <ArrowRight size={14} />
        </button>
      </div>
      <div className="pm-arc">
        {actor.nights.map((v, i) => {
          const known = lens.knows(v.proof)
          return (
            <button key={i} aria-current={n === i + 1} onClick={() => seek(i + 1)}>
              <em>{String(i + 1).padStart(2, '0')}</em>
              <span>{known ? v.title : '等待读到这一夜'}</span>
              {known ? <ChevronRight size={14} /> : <LockKeyhole size={13} />}
            </button>
          )
        })}
      </div>
      <p className="pm-note">
        访谈是读者掌握的个人背景。逐夜标题和心理解释是可修正的读法。把同一段话放在另一段关系里，试试能否找到不同解释。
      </p>
    </>
  )
}
function Direction({ a, b, n, lens, props }: Context) {
  const records = lens.history(a, b),
    last = records.at(-1)
  return (
    <section className="pm-direction">
      <div className="pm-person">
        <Face id={a} size={44} />
        <h3>
          {names[a]}眼中的{names[b]}
        </h3>
      </div>
      {last && lens.when(last) < n && (
        <p className="pm-muted">本夜没有新的判断，最近一次在{night(lens.when(last))}。</p>
      )}
      {!last && <p className="pm-empty">{nothing}不把对方的看法倒过来当成这个人的想法。</p>}
      {[...records].reverse().map((v, i) => (
        <div key={v.proof.join()} className="pm-impression">
          <div className="pm-row">
            <b>{night(lens.when(v))}</b>
            <span className={'pm-chip ' + v.kind}>
              {v.kind === 'said' ? '本人表达 · 转述' : '互动推测'}
            </span>
          </div>
          <p>{v.thought}</p>
          <Proof proof={v.proof} props={props} full={i === 0} />
        </div>
      ))}
    </section>
  )
}
function Pair(ctx: Context) {
  const { a, b, n, lens, props, pick, seek } = ctx
  const [incoming, flip] = useState(false)
  const pair = dyads[keyFor(a, b)]
  const rows = props.list.filter((x) => eventNight(x) > 0 && connects(x, a, b))
  const here = rows.filter((x) => eventNight(x) === n)
  return (
    <>
      <div className="pm-row pm-sub">
        <span>另一位成员</span>
        <button onClick={() => pick('pair', b, a)}>
          <ArrowLeftRight size={14} />
          交换视角
        </button>
      </div>
      <div className="pm-others">
        {lens.people
          .filter((k) => k !== a)
          .map((k) => (
            <button key={k} aria-pressed={b === k} onClick={() => pick('pair', a, k)}>
              <Face id={k} size={27} />
              {names[k]}
            </button>
          ))}
      </div>
      <div className="pm-pair">
        <Direction {...ctx} />
        <Direction {...ctx} a={b} b={a} />
      </div>
      <div className="pm-section">
        <div className="pm-row">
          <h3>两人直接互动</h3>
          <button onClick={() => pick('trial')}>
            用这一夜试演 <Drama size={16} />
          </button>
        </div>
        <div className="pm-counts">
          {byNight.slice(1).map((ss, i) => {
            const total = rows.filter((x) => eventNight(x) === i + 1).length
            const known = props.list.includes(ss[0].events[0]) || total > 0
            return (
              <button
                aria-current={i + 1 === n}
                onClick={() => seek(i + 1)}
                key={i}
                title={night(i + 1)}
              >
                <small>{i + 1} 夜</small>
                <b>{known ? total : '–'}</b>
              </button>
            )
          })}
        </div>
        <small>
          只数已读、明确指向对方的言语、目光和动作。全组互评也可能透露看法，不计作单独对话。次数不代表关系远近。
        </small>
        {here.length ? (
          <details key={a + b + n}>
            <summary>
              看{night(n)}的 {here.length} 次直接互动
            </summary>
            <Proof props={props} proof={here.map((v) => v.id)} full />
          </details>
        ) : (
          <p className="pm-muted">这一段没有读到两人的直接互动。</p>
        )}
        {pair && lens.available(pair) && (
          <div className="pm-check">
            <h3>{pair.title}</h3>
            <p>{pair.body}</p>
            <b>{pair.ask}</b>
            <Proof proof={pair.proof} props={props} />
          </div>
        )}
      </div>
      <div className="pm-row pm-title">
        <h3>{incoming ? '大家怎样看' + names[a] : names[a] + '怎样看大家'}</h3>
        <button onClick={() => flip(!incoming)}>
          <ArrowLeftRight size={14} />
          {incoming ? '看' + names[a] + '的判断' : '看大家的判断'}
        </button>
      </div>
      <div className="pm-map">
        {lens.people
          .filter((k) => k !== a)
          .map((k) => {
            const view = lens.history(incoming ? k : a, incoming ? a : k).at(-1)
            return (
              <button key={k} onClick={() => pick('pair', a, k)}>
                <b>
                  <Face id={k} size={30} />
                  {names[k]}
                  {view && (
                    <small>
                      {night(lens.when(view))} · {view.kind === 'said' ? '转述' : '推测'}
                    </small>
                  )}
                </b>
                <span>{view?.thought || nothing}</span>
              </button>
            )
          })}
      </div>
    </>
  )
}
function Trial({ a, b, lens, n, props, pick }: Context) {
  const scene = bookScene(lens, n)
  const [log, setLog] = useState<Input[]>([])
  const turns = replay(scene, log),
    player = scene.players[turns.length % scene.players.length]
  const primary = scene.seats.get(a)
  return (
    <div className="pm-trial">
      <section>
        <div className="pm-label">同屏轮流 · 第 {turns.length + 1} 轮</div>
        <h2>
          轮到{player}对{names[a]}说
        </h2>
        <p>你和伙伴各加一把椅子，试着在{night(n)}结束后接一句。先猜对方会怎么听，再选一种说法。</p>
        {primary ? (
          <div className="pm-actions">
            {(Object.keys(prompts) as Action[]).map((k) => (
              <button key={k} onClick={() => setLog([...log, { to: a, other: b, action: k }])}>
                <b>{prompts[k][0]}</b>
                <span>{prompts[k][1]}</span>
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        ) : (
          <p className="pm-empty">需要先读完这个人当夜的观察。可以切换夜次或选择已读的人。</p>
        )}
        <div className="pm-row">
          <span>旁听席</span>
          <select
            aria-label="旁听席"
            value={b}
            onChange={(e) => pick('trial', a, e.target.value as Person)}
          >
            {lens.people
              .filter((k) => k !== a)
              .map((k) => (
                <option key={k} value={k}>
                  {names[k]}
                </option>
              ))}
          </select>
          <button onClick={() => pick('trial', b, a)}>
            <ArrowLeftRight size={14} />
            改问{names[b]}
          </button>
        </div>
        <p className="pm-note">
          旁听者有本夜记录和对说话人的看法时才会接话。上方切换人物可改问其他人。换夜、改进度或离开试演会清空分支。
        </p>
        <div className="pm-links">
          <button disabled={!log.length} onClick={() => setLog(log.slice(0, -1))}>
            <Undo2 size={15} />
            撤回上轮
          </button>
          <button disabled={!log.length} onClick={() => setLog([])}>
            重新试演
          </button>
        </div>
      </section>
      <section aria-live="polite">
        <div className="pm-label">想象的回应 · 新的在上</div>
        {!turns.length && (
          <>
            <h3>同一句话，谁会先听见压力？</h3>
            <p>试一次催促，再由伙伴给同一个人留白。撤回后换一种说法，对照两条分支。</p>
          </>
        )}
        {[...turns].reverse().map((turn, i) => (
          <div className="pm-turn" key={turns.length - i}>
            <b>
              {turns.length - i}　{turn.player} → {names[turn.to]}
            </b>
            <p>{prompts[turn.action][1]}</p>
            {turn.replies.map((r) => (
              <div className="pm-speech" key={r.by}>
                <Face id={r.by} size={36} />
                <div>
                  <b>{names[r.by]}</b>
                  <p>{r.line}</p>
                  <details>
                    <summary>为什么这样推演</summary>
                    <p>{r.why}</p>
                    <Proof proof={r.source} props={props} />
                  </details>
                </div>
              </div>
            ))}
            {turn.replies.length === 1 && (
              <small>缺少当夜状态或看法依据，暂不推演{names[turn.other]}的回应。</small>
            )}
          </div>
        ))}
        <p className="pm-note">
          这些台词为练习创作，按人物、本夜做法、已有看法和前一次选择组合。没有接入
          AI，不预测真人。试演台词和选择不会写回原书，也不会发送到读书会。
        </p>
      </section>
    </div>
  )
}
export function People({ props, expand }: { props: Props; expand?: (v: Position) => void }) {
  const { s, p, base, list, go } = props
  const n = s.night,
    desk = p.desk || 'mind',
    lens = snapshot(list, n)
  const a =
    lens.people.find((k) => k === p.a) ??
    lens.people.find((k) => k === 'X') ??
    lens.people[0] ??
    'T'
  const b = lens.people.find((k) => k === p.b && k !== a) ?? lens.people.find((k) => k !== a) ?? a
  const pick: Select = (next, who = a, other = b) =>
    go({ desk: next, a: who, b: who === other ? a : other }, true)
  const seek = (i: number) => {
    const target = list.filter((x) => eventNight(x) === i).at(-1) ?? byNight[i][0].events[0]
    go({ id: target.id, a, b, tag: byNight[i][0].tag })
  }
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [desk, a, b, n, base])
  const ctx = { props, a, b, lens, n, pick, seek }
  return (
    <div className="pm scroll" ref={scroll}>
      <div className="pm-wrap">
        <div className="pm-toolbar">
          <nav aria-label="人物模型工具">
            {tabs.map(([k, label, Icon]) => (
              <button key={k} aria-pressed={k === desk} onClick={() => pick(k)}>
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>
          {desk !== 'library' &&
            (expand ? (
              <button
                className="pm-expand"
                onClick={() => expand({ ...p, a, b, id: byNight[12].at(-1)!.events.at(-1)!.id })}
              >
                <Compass size={15} />
                展开完整十二夜 <small>保留第 {base} 页进度</small>
              </button>
            ) : (
              <small>当前视角截至{night(n)}</small>
            ))}
        </div>
        {desk === 'library' ? (
          <ReadingRoom />
        ) : (
          <div className="pm-body">
            <nav className="pm-roster" aria-label="选择人物">
              {lens.people.map((k) => (
                <button key={k} aria-pressed={a === k} onClick={() => pick(desk, k)}>
                  <Face id={k} size={38} />
                  {names[k]}
                </button>
              ))}
            </nav>
            <div className="pm-content">
              <nav className="pm-time" aria-label="选择夜次">
                {byNight.map((ss, i) => {
                  const open = ss.some((x) => list.includes(x.events[0]))
                  return (
                    <button
                      key={i}
                      aria-current={i === n}
                      title={night(i)}
                      aria-label={night(i)}
                      onClick={() => seek(i)}
                    >
                      {!open ? (
                        <LockKeyhole size={13} />
                      ) : i ? (
                        <Moon n={i} size={16} />
                      ) : (
                        <BookOpen size={15} />
                      )}
                      <span>{i || '访谈'}</span>
                    </button>
                  )
                })}
              </nav>
              {desk === 'mind' ? (
                <Mind {...ctx} />
              ) : a === b || !n ? (
                <p className="pm-empty">
                  访谈是分开进行的。选择第一夜或之后的夜次，再看两个人怎样相遇。
                </p>
              ) : desk === 'pair' ? (
                <Pair {...ctx} />
              ) : (
                <Trial key={n + '/' + base + '/' + list.length} {...ctx} />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
