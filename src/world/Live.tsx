import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  AudioLines,
  ChevronRight,
  Eye,
  Hand,
  History,
  MessageCircle,
  MoreHorizontal,
  NotebookPen,
  Pause,
  Play,
  Reply,
  Send,
  SkipForward,
  X,
} from 'lucide-react'
import { stateOf, speaker } from './engine'
import type { Beat, World } from './engine'
import { Effect, Portrait, Roster, nameOf, Pair } from './shared'
import type { Action, Seat } from './shared'

type LiveProps = {
  w: World
  seat: Seat
  thinking: boolean
  busy: boolean
  act: Action
  stop: () => void
  remaining: number
  auto: () => void
  next: () => void
  inspect: (a: string, b?: string) => void
  replay: (at: number) => void
  observe: () => void
  settings: () => void
  ready: boolean
  model: string
  account?: string
  draft: string
  write: (v: string) => void
}
export function Table({
  w,
  event,
  seat,
  select,
  to,
  thinking,
  inspect,
}: {
  w: World
  event?: Beat
  seat: string
  select: (v: string) => void
  to: string
  thinking: boolean
  inspect: LiveProps['inspect']
}) {
  const members = w.people.slice().sort((a, b) => Number(b.id === seat) - Number(a.id === seat))
  const n = members.length
  const points = members.map((p, i) => {
    const angle = (i * 2 * Math.PI) / n
    return { p, x: 50 - 39 * Math.sin(angle), y: 50 + 38 * Math.cos(angle) }
  })
  const e = event
  const pending = thinking ? speaker(w).id : undefined
  const start = points.find((x) => x.p.id === e?.who)
  function arc(id?: string, gaze = false) {
    const end = points.find((x) => x.p.id === id)
    if (!start || !end || end === start) return null
    const x = (start.x + end.x) / 2,
      y = (start.y + end.y) / 2
    const distance = Math.hypot(start.x - end.x, start.y - end.y)
    const cx = distance < 46 ? x * 0.57 + 50 * 0.43 : x + (end.y - start.y) * 0.24
    const cy = distance < 46 ? y * 0.57 + 50 * 0.43 : y - (end.x - start.x) * 0.24
    const path = 'M' + start.x + ',' + start.y + ' Q' + cx + ',' + cy + ' ' + end.x + ',' + end.y
    return (
      <g className={gaze ? 'look' : 'voice'}>
        <path d={path} vectorEffect="non-scaling-stroke" />
        <circle cx={cx * 0.5 + x * 0.5} cy={cy * 0.5 + y * 0.5} r=".52" />
      </g>
    )
  }
  return (
    <section className="cwStage" aria-label="围坐关系图">
      <div className="cwMap">
        <div className="cwRound" />
        <div className="cwInner" />
        <svg
          className="cwPaths"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {arc(e?.to)}
          {e?.gaze !== e?.to && arc(e?.gaze, true)}
        </svg>
        {points.map(({ p, x, y }) => {
          const active = p.id === e?.who,
            listening = p.id === e?.to || p.id === e?.gaze
          return (
            <button
              key={p.id}
              style={{ left: x + '%', top: y + '%' }}
              className={[
                'cwSeat',
                active ? 'active' : '',
                listening ? 'listening' : '',
                pending === p.id ? 'pending' : '',
                to === p.id ? 'target' : '',
              ].join(' ')}
              title={p.role + ' · ' + (p.id === seat ? '查看视角' : '对他说')}
              aria-label={p.id === seat ? '查看我的视角' : '对' + p.name + '说'}
              onClick={() => (p.id === seat ? inspect(p.id) : select(to === p.id ? '*' : p.id))}
            >
              <span className="cwPhoto">
                <Portrait person={p} size={76} />
                {(active || pending === p.id) && (
                  <i>
                    {pending === p.id ? <MoreHorizontal size={15} /> : <AudioLines size={14} />}
                  </i>
                )}
              </span>
              <b>
                {p.name}
                {p.id === seat && p.name !== '我' ? ' · 你' : ''}
              </b>
            </button>
          )
        })}
        <div className="cwCenter" key={e?.id}>
          {e && e.kind !== 'meet' ? (
            <>
              <button className="cwFocus" onClick={() => inspect(e.who, e.to)}>
                <Pair w={w} from={e.who} to={e.to} />
                <ChevronRight size={14} />
              </button>
              <p className={e.body.length > 62 ? 'long' : ''}>{e.body}</p>
              <button className="cwGaze" onClick={() => inspect(e.who, e.gaze)}>
                <Eye size={14} />
                {e.gaze ? '看向' + nameOf(w, e.gaze) : '走进人物视角'}
              </button>
            </>
          ) : (
            <>
              <small>此刻的话题</small>
              <p className={w.context.length > 62 ? 'long' : ''}>{stateOf(w).context}</p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
export function Live({
  w,
  act,
  seat,
  thinking,
  busy,
  stop,
  remaining,
  auto,
  next,
  inspect,
  replay,
  settings,
  ready,
  observe,
  model,
  account,
  draft,
  write,
}: LiveProps) {
  const [to, target] = useState('*'),
    [reply, quote] = useState<Beat>(),
    [gesture, move] = useState(false)
  const feed = useRef<HTMLDivElement>(null),
    box = useRef<HTMLTextAreaElement>(null)
  const s = stateOf(w),
    events = w.log.filter((e) => e.kind !== 'rating'),
    e = events.at(-1)
  const sample = e?.sample,
    run = thinking || remaining > 0
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [w.log.length, thinking])
  function aim(id: string, event?: Beat) {
    target(id)
    quote(event)
    if (run) stop()
    box.current?.focus({ preventScroll: true })
    if (innerWidth <= 760) box.current?.scrollIntoView({ block: 'center' })
  }
  async function say(silent = false) {
    stop()
    if (
      await act('say', {
        to,
        body: draft,
        reply: reply?.id,
        kind: silent ? 'silent' : gesture ? 'gesture' : 'speech',
      })
    ) {
      quote(undefined)
      write('')
      move(false)
      target('*')
    }
  }
  return (
    <div className="cwLive">
      <section className="cwRoom">
        <div className="cwTop">
          <div>
            <small>
              {sample && <span className="cwMobileDemo">示例 · </span>}
              {w.source}　/　第 {s.meeting} 次聚会
            </small>
            <h1>{w.title}</h1>
          </div>
          <div className="cwTools">
            {sample && <span className="cwTag">示例片段</span>}
            <button className="cwPill" disabled={busy} onClick={run ? stop : auto}>
              {run ? <Pause size={15} /> : <Play size={15} />}
              {run ? '暂停' + (remaining ? ' · 余 ' + remaining : '') : '自动接话'}
            </button>
            <button
              className="cwPrimary"
              title="让下一位成员回应一次"
              disabled={busy || run}
              onClick={next}
            >
              <SkipForward size={15} />
              接一句
            </button>
          </div>
        </div>
        <details className="cwContext">
          <summary>本次话题　{s.context}</summary>
          <p>{s.context}</p>
        </details>
        <Table
          w={w}
          seat={seat}
          event={e}
          select={aim}
          to={to}
          thinking={thinking}
          inspect={inspect}
        />
        <div className="cwBottom">
          <span>
            <i />
            {e?.kind === 'gesture' ? '正在行动' : e?.kind === 'silent' ? '保持沉默' : '正在说话'}　
            <i />
            正在听
          </span>
          <button className="observeBtn" onClick={observe}>
            <NotebookPen size={14} />
            观察手记
          </button>
          <button onClick={() => inspect(e?.who === '*' || !e ? w.people[0].id : e.who, e?.to)}>
            <Eye size={14} />
            切换视角
          </button>
        </div>
      </section>
      <aside className="cwChat">
        <div className="cwChatHead">
          <h2>
            <MessageCircle size={18} />
            现场对话
          </h2>
          <button onClick={() => replay(w.log.length)}>
            <History size={15} />
            回放
          </button>
        </div>
        <div className="cwStream" ref={feed} aria-live="polite">
          {events.length === 0 && (
            <div className="cwEmpty">圆圈里还有一段安静。你可以先说话，也可以等别人开口。</div>
          )}
          {events.slice(-60).map((event, i, arr) => {
            const { who, kind, body, to, id, impact } = event
            const remembered = w.log.find((x) => x.id === (event.reply || event.recall))
            if (kind === 'meet')
              return (
                <div key={id} className="cwDivider">
                  新的聚会 · {body}
                </div>
              )
            return (
              <div key={id}>
                {event.sample && !arr[i - 1]?.sample && (
                  <div className="cwDivider">示例 · 原创对白，非原书摘录</div>
                )}
                {!event.sample && arr[i - 1]?.sample && (
                  <div className="cwDivider">从这里开始你的故事</div>
                )}
                <article className={'cwLine ' + (who === seat ? 'mine' : '')}>
                  <button
                    aria-label={'查看' + nameOf(w, who) + '视角'}
                    onClick={() => inspect(who, to)}
                  >
                    <Portrait person={w.people.find((p) => p.id === who)} />
                  </button>
                  <div>
                    <div className="cwWho">
                      <button onClick={() => inspect(who, to)}>
                        <Pair w={w} from={who} to={to} />
                      </button>
                      <button
                        title="回复这句话"
                        aria-label={'回复' + nameOf(w, who)}
                        onClick={() => aim(who === seat ? '*' : who, event)}
                      >
                        <Reply size={15} />
                      </button>
                    </div>
                    {remembered && event.reply && (
                      <small className="cwRef">
                        {nameOf(w, remembered.who)}　{remembered.body}
                      </small>
                    )}
                    <p className={kind !== 'speech' ? 'aside' : ''}>{body}</p>
                    {impact && (
                      <button
                        className="cwImpact"
                        title={impact.why}
                        onClick={() => inspect(impact.from, impact.to)}
                      >
                        {to !== impact.to && <small>对{nameOf(w, impact.to)}</small>}
                        <Effect change={impact} />
                        <ChevronRight size={13} />
                      </button>
                    )}
                  </div>
                </article>
              </div>
            )
          })}
          {thinking && <small>{speaker(w).name} 正在回应…</small>}
        </div>
        <div className="cwCompose">
          {reply && (
            <button className="cwRef" onClick={() => quote(undefined)}>
              <X size={12} />
              {nameOf(w, reply.who)}　{reply.body.slice(0, 24)}
            </button>
          )}
          <div className="cwBox">
            <div className="cwSendTo">
              <b>{nameOf(w, seat)}</b>
              <ArrowRight size={13} />
              <Roster
                w={w}
                label="对话对象"
                value={to}
                exclude={seat}
                all
                onChange={(id) => aim(id)}
              />
              <button onClick={() => move(!gesture)} className={gesture ? 'on' : ''}>
                <Hand size={14} />
                {gesture ? '改为说话' : '做个动作'}
              </button>
            </div>
            <textarea
              ref={box}
              value={draft}
              onChange={(e) => {
                if (run) stop()
                write(e.target.value)
              }}
              rows={2}
              maxLength={600}
              placeholder={gesture ? '描述一个大家看得到的动作…' : '此刻，你想说什么？'}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing) {
                  ev.preventDefault()
                  if (draft.trim() && !busy) void say()
                }
              }}
            />
            <div className="cwSend">
              {run ? (
                <button
                  onClick={() => {
                    stop()
                    box.current?.focus()
                  }}
                >
                  打断
                </button>
              ) : (
                <button disabled={busy} onClick={() => say(true)}>
                  <MoreHorizontal size={16} />
                  暂时沉默
                </button>
              )}
              <button className="cwPrimary" disabled={!draft.trim() || busy} onClick={() => say()}>
                <Send size={15} />
                {gesture ? '做动作' : '发言'}
              </button>
            </div>
          </div>
          <button className="cwStatus" onClick={settings}>
            {ready ? (
              <>
                <i />
                {account} · {model}
              </>
            ) : (
              <>
                连接 ChatGPT，让成员回应 <ArrowRight size={14} />
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  )
}
