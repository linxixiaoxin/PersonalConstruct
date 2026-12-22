import { Lantern } from './Lantern'
import { online } from './shared'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  AudioLines,
  ChevronRight,
  Eye,
  Ear,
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
import { addressedTo, changesOf, stateOf, speaker } from './engine'
import { useListening, useVoice } from './Listening'
import './listening.css'
import type { Beat, World } from './engine'
import { Effect, Portrait, nameOf, Pair, audienceName } from './shared'
import type { Action } from './shared'
import { GroupLife } from './GroupLife'
import { minds } from './minds'
import { dynamics } from './interior'

type LiveProps = {
  w: World
  seat: string
  role: string
  play: (id: string) => void
  thinking: boolean
  busy: boolean
  act: Action
  stop: () => void
  remaining: number
  auto: () => void
  listeningNow: boolean
  interjecting: boolean
  apiSession: { calls: number; limit: number } | null
  openApi: () => void
  finishedLimit: number
  interrupt: () => void
  narrate: (speaking: boolean) => void
  listen: () => void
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
  to: string[]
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
  const audience = e ? addressedTo(e) : []
  const feelings = minds(w).by
  const room = dynamics(w)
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
      <g key={id} className={gaze ? 'look' : 'voice'}>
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
          {audience.map((id) => arc(id))}
          {e?.gaze && !audience.includes(e.gaze) && arc(e.gaze, true)}
        </svg>
        {points.map(({ p, x, y }) => {
          const active = p.id === e?.who,
            listening = audience.includes(p.id) || p.id === e?.gaze
          return (
            <button
              key={p.id}
              data-feeling={feelings[p.id]?.mood}
              data-away={room.intents.some((t) => t.id === p.id && !t.present)}

              style={{ left: x + '%', top: y + '%' }}
              className={[
                'cwSeat',
                active ? 'active' : '',
                listening ? 'listening' : '',
                pending === p.id ? 'pending' : '',
                to.includes(p.id) ? 'target' : '',
              ].join(' ')}
              title={
                p.role + ' · ' + (room.by[p.id]?.act || (p.id === seat ? '查看视角' : '对他说'))
              }
              aria-label={p.id === seat ? '查看我的视角' : '对' + p.name + '说'}
              aria-pressed={p.id === seat ? undefined : to.includes(p.id)}
              onClick={() => (p.id === seat ? inspect(p.id) : select(p.id))}
            >
              <span
                className={
                  'cwPhoto ' +
                  (active || listening
                    ? (points.find((z) => z.p.id === (active ? e?.gaze || e?.to : e?.who))?.x ??
                        x) < x
                      ? 'faceLeft'
                      : 'faceRight'
                    : '')
                }
              >
                <Portrait person={p} size={76} />
                {feelings[p.id] && (
                  <span className="glMood">
                    {['请假', '迟到'].includes(room.by[p.id]?.act)
                      ? room.by[p.id].act
                      : feelings[p.id].mood}
                  </span>
                )}
                {!active && room.by[p.id]?.ready >= 52 && (
                  <span className="vMoodBubble" title={room.by[p.id].act} />
                )}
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
                <Pair w={w} from={e.who} to={e.to} recipients={e.recipients} />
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
  role,
  play,
  act,
  seat,
  thinking,
  busy,
  stop,
  remaining,
  auto,
  listeningNow,
  interjecting,
  apiSession,
  openApi,
  finishedLimit,
  interrupt,
  narrate,
  listen,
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
  const [immersed, immerse] = useState(false)
  const [to, target] = useState<string[]>([]),
    [choosing, expand] = useState(false),
    [reply, quote] = useState<Beat>(),
    [gesture, move] = useState(false)
  const feed = useRef<HTMLDivElement>(null),
    box = useRef<HTMLTextAreaElement>(null)
  const s = stateOf(w),
    events = w.log.filter((e) => e.kind !== 'rating'),
    e = events.at(-1)
  const sample = e?.sample,
    run = thinking || remaining > 0 || listeningNow
  const voice = useVoice(draft, write, takeFloor, () => box.current?.focus())
  const listening = useListening(w, seat, voice.active || interjecting, immersed)
  function takeFloor() {
    if (run && !interjecting) interrupt()
    listening.stop()
  }
  function pause() {
    stop()
    listening.stop()
  }
  useEffect(() => {
    narrate(!!listening.playing)
    return () => narrate(false)
  }, [listening.playing, narrate])
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [w.log.length, thinking, listening.thoughts, listening.scores])
  function aim(id: string, event?: Beat) {
    if (busy) return
    target((prev) =>
      id === '*'
        ? []
        : event
          ? [id]
          : prev.includes(id)
            ? prev.filter((x) => x !== id)
            : [...prev, id],
    )
    if (event) quote(event)
    if (run) takeFloor()
    if (!choosing && innerWidth > 760) box.current?.focus({ preventScroll: true })
    if (event && innerWidth <= 760) box.current?.scrollIntoView({ block: 'center' })
  }
  async function say(silent = false, submitted = draft) {
    if (voice.active || busy) return
    takeFloor()
    if (
      await act('say', {
        to: to[0] || '*',
        recipients: to.length > 1 ? to : undefined,
        body: submitted,
        reply: reply?.id,
        kind: silent ? 'silent' : gesture ? 'gesture' : 'speech',
      })
    ) {
      quote(undefined)
      write('')
      move(false)
      target([])
      expand(false)
    }
  }
  return (
    <div className={'cwLive' + (immersed ? ' glQuiet' : '') + (role === 'watch' ? ' glWatch' : '')}>
      <section className="cwRoom">
        <div className="nightModes">
          {online && (
            <a className="circleEntry" href="#world=circle">
              多人围坐 · 真人 + AI
            </a>
          )}
          <a href="#world=story">{online ? '故事模式 · 十二夜' : '故事模式 · 免登录'}</a>
          <a href="#world=live" aria-current="page">
            自由世界
          </a>
          <a href="#world=observe">观察者模式</a>
          {!__CIRCLE_BUILD__ && (
            <>
              <a href="/">忘忧十二夜首页</a>
              <a href="/#life=home">人间模拟器</a>
              <a href="/#gates">世界观副本</a>
            </>
          )}
        </div>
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
            <button className="cwPill" disabled={busy || voice.active} onClick={run ? pause : auto}>
              {run ? <Pause size={15} /> : <Play size={15} />}
              {run ? '暂停' + (remaining ? ' · 余 ' + remaining : '') : '自动接话'}
            </button>
            <button
              className="cwPrimary"
              title="让下一位成员回应一次"
              disabled={busy || run || voice.active}
              onClick={next}
            >
              <SkipForward size={15} />
              接一句
            </button>
          </div>
        </div>
        <GroupLife
          ready={ready}
          model={model}
          w={w}
          role={role}
          play={play}
          act={act}
          busy={busy || voice.active}
          stop={pause}
          replay={replay}
          immersed={immersed}
          immerse={() => {
            listening.stop()
            immerse(!immersed)
          }}
          write={write}
        />
        <details className="cwContext">
          <summary>本次话题　{s.context}</summary>
          <p>{s.context}</p>
        </details>
        {immersed ? (
          <Lantern
            w={w}
            select={role === 'watch' ? inspect : aim}
            to={to}
            thinking={run && !interjecting}
          />
        ) : (
          <Table
            w={w}
            seat={seat}
            event={e}
            select={role === 'watch' ? inspect : aim}
            to={to}
            thinking={run && !interjecting}
            inspect={inspect}
          />
        )}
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
          {apiSession && (
            <small className="cwApiCount" title={model}>
              {account || 'API'} · 已请求 {apiSession.calls}
              {apiSession.limit ? '/' + apiSession.limit : ''} 次
            </small>
          )}
          <button onClick={() => replay(w.log.length)}>
            <History size={15} />
            回放
          </button>
        </div>
        <div className="cwListenModes">
          <button
            className={'cwListen' + (apiSession ? ' paid' : '')}
            aria-label={interjecting ? '继续静听' : listeningNow ? '暂停静听' : '持续静听'}
            disabled={busy || voice.active || (run && !listeningNow)}
            onClick={listeningNow && !interjecting ? pause : listen}
            title={
              listeningNow ? '随时可以插话，切换页面会暂停' : '使用原创对白持续交谈，不调用模型'
            }
          >
            {listeningNow && !interjecting ? <Pause size={16} /> : <Ear size={16} />}
            {interjecting ? '继续静听' : listeningNow ? '暂停静听' : '持续静听'}
            {!listeningNow && <small>免费</small>}
          </button>
          {!listeningNow ? (
            <button
              className="cwApiStart"
              disabled={run || busy || voice.active}
              onClick={openApi}
              aria-label="API 静听"
            >
              <AudioLines size={16} /> API 静听 <small>按次</small>
            </button>
          ) : (
            <span className="cwLiveNext" role="status">
              {interjecting
                ? '大家在等你开口'
                : speaker(w).name + (thinking ? ' 正在回应…' : ' 想开口')}
            </span>
          )}
        </div>
        <div className="cwListenHint">
          {interjecting
            ? '发言后自动继续，或点「继续静听」保留草稿'
            : listeningNow
              ? (apiSession ? 'API 静听中' : '免费静听中') + ' · 输入即可插话，发言后自动续聊'
              : run
                ? '模型接话中 · 输入即可打断'
                : finishedLimit
                  ? '本次已请求 ' + finishedLimit + ' 次，按设置暂停 · 可继续免费静听'
                  : '任选一种持续交谈 · 可以随时插话'}
        </div>
        <div inert={voice.active}>{listening.settings}</div>
        <div className="cwStream" ref={feed} aria-live="polite">
          {events.length === 0 && (
            <div className="cwEmpty">圆圈里还有一段安静。你可以先说话，也可以等别人开口。</div>
          )}
          {events.slice(-60).map((event, i, arr) => {
            const { who, kind, body, to, id } = event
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
                        <Pair w={w} from={who} to={to} recipients={event.recipients} />
                      </button>
                      {!voice.active && listening.readButton(event)}
                      <button
                        title="回复这句话"
                        aria-label={'回复' + nameOf(w, who)}
                        onClick={() => aim(who === seat ? '*' : who, event)}
                      >
                        <Reply size={15} />
                      </button>
                    </div>
                    {(event.autonomous || (listening.thoughts && event.initiative)) && (
                      <small className="cwMotive" title={event.model}>
                        {event.autonomous ? 'API' : ''}
                        {listening.thoughts && event.initiative
                          ? (event.autonomous ? ' · ' : '') + event.initiative
                          : ''}
                      </small>
                    )}
                    {remembered &&
                      (event.reply ||
                        (listening.thoughts &&
                          w.log.indexOf(remembered) + 1 < w.log.indexOf(event))) && (
                        <button
                          className="cwRef"
                          onClick={() => replay(w.log.indexOf(remembered) + 1)}
                        >
                          {event.reply ? '回复' : '想起'} · {nameOf(w, remembered.who)}　
                          {remembered.body.slice(0, 42)}
                        </button>
                      )}
                    <p className={kind !== 'speech' ? 'aside' : ''}>{body}</p>
                    {listening.thoughts && event.note && (
                      <div className="cwInnerNote">
                        <b>心声</b>
                        {event.note}
                      </div>
                    )}
                    {changesOf(event)
                      .filter(
                        (impact) =>
                          listening.scores ||
                          (listening.thoughts && (!event.scene || impact.from !== who)),
                      )
                      .map((impact) => (
                        <button
                          key={impact.from + impact.to}
                          className="cwImpact"
                          title={listening.thoughts ? impact.why : undefined}
                          onClick={() => inspect(impact.from, impact.to)}
                        >
                          <small>
                            {nameOf(w, impact.from)} → {nameOf(w, impact.to)}
                          </small>
                          {listening.thoughts && impact.why && (
                            <span className="tnWhy">{impact.why}</span>
                          )}
                          {listening.scores && <Effect change={impact} />}
                          <ChevronRight size={13} />
                        </button>
                      ))}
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
              <button
                type="button"
                className="cwAudience"
                aria-label="对话对象"
                aria-expanded={choosing}
                onClick={() => {
                  if (run) takeFloor()
                  expand(!choosing)
                }}
              >
                {to.length > 1 ? '已选 ' + to.length + ' 人' : nameOf(w, to[0] || '*')} · 多选
              </button>
              <button
                onClick={() => {
                  takeFloor()
                  move(!gesture)
                }}
                className={gesture ? 'on' : ''}
              >
                <Hand size={14} />
                {gesture ? '改为说话' : '做个动作'}
              </button>
            </div>
            {choosing && (
              <div
                className="cwPicker"
                role="group"
                aria-label="选择对话对象"
                onKeyDown={(ev) => {
                  if (ev.key === 'Escape') expand(false)
                }}
              >
                <div>
                  <button aria-pressed={!to.length} onClick={() => aim('*')}>
                    全组
                  </button>
                  {w.people
                    .filter((p) => p.id !== seat)
                    .map((p) => (
                      <button key={p.id} aria-pressed={to.includes(p.id)} onClick={() => aim(p.id)}>
                        {to.includes(p.id) ? '✓ ' : ''}
                        {p.name}
                      </button>
                    ))}
                </div>
                <footer>
                  点名后全组仍可听见
                  <button
                    onClick={() => {
                      expand(false)
                      box.current?.focus()
                    }}
                  >
                    完成
                  </button>
                </footer>
              </div>
            )}
            {to.length > 1 && (
              <div className="cwRecipients">
                {audienceName(w, '*', to)}
                <button onClick={() => aim('*')}>恢复全组</button>
              </div>
            )}
            <textarea
              ref={box}
              readOnly={voice.active || busy}
              onCompositionStart={takeFloor}
              value={draft}
              onChange={(e) => {
                if (run) takeFloor()
                write(e.target.value)
              }}
              rows={2}
              maxLength={600}
              placeholder={gesture ? '描述一个大家看得到的动作…' : '此刻，你想说什么？'}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing) {
                  ev.preventDefault()
                  const text = ev.currentTarget.value
                  if (text.trim() && !busy) void say(false, text)
                }
              }}
            />
            <div className="cwSend">
              {run && !interjecting ? (
                <button
                  onClick={() => {
                    takeFloor()
                    box.current?.focus()
                  }}
                >
                  {listeningNow ? '插话' : '打断'}
                </button>
              ) : (
                <button disabled={busy || voice.active} onClick={() => say(true)}>
                  <MoreHorizontal size={16} />
                  暂时沉默
                </button>
              )}
              {!busy && voice.button}
              <button
                className="cwPrimary"
                disabled={!draft.trim() || busy || voice.active}
                onClick={() => say()}
              >
                <Send size={15} />
                {gesture ? '做动作' : '发言'}
              </button>
            </div>
            {voice.controls}
          </div>
          <button className="cwStatus" onClick={settings}>
            {ready ? (
              <>
                <i />
                {account} · {model}
              </>
            ) : (
              <>
                {online ? '查看模型状态' : '连接 ChatGPT，让成员回应'} <ArrowRight size={14} />
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  )
}
