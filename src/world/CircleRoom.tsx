import { useEffect, useRef, useState } from 'react'
import { UsersRound, Copy, ArrowLeft, Send } from 'lucide-react'
import { setup } from './seed'
import { api, Portrait, Effect } from './shared'
import type { Role, Beat } from './engine'
import { useListening, useVoice } from './Listening'
import { CircleList, CircleHistory } from './CircleHistory'
type Room = {
  code: string
  me: string
  people: Role[]
  context: string
  log: Beat[]
  thinking: boolean
  opening: string
  resting: boolean
  meeting: number
  active: string[]
  typing: string[]
  speaking?: string
  epoch: number
  automatic?: { owner: string; left: number; delay: number }
  size: number
}
const seed = setup()
const bots = seed.people.filter((p) => !p.player)
export function CircleRoom({
  user,
  invite,
  model,
}: {
  user: string
  invite: string
  model: string
}) {
  const key = 'circle-room-' + user
  const [historyOpen, toggleHistory] = useState(false),
    [nextTopic, setTopic] = useState(''),
    [generating, think] = useState(false)
  const pulse = useRef(0)
  const [code, input] = useState(invite || localStorage.getItem(key) || ''),
    [nick, rename] = useState(''),
    [topic, change] = useState('今天，你愿意让大家怎样认识你？'),
    [cast, select] = useState(['L', 'X', 'Z'])
  const [room, set] = useState<Room>(),
    [body, write] = useState(''),
    [to, target] = useState<string[]>([]),
    [busy, lock] = useState(false),
    [error, issue] = useState(''),
    [copied, copy] = useState(false)
  const seq = useRef(0),
    feed = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const voice = useVoice(
    body,
    write,
    () => listening.stop(),
    () => box.current?.focus(),
  )
  const listening = useListening(room ?? { people: [], log: [] }, 'room-' + user, voice.active)
  const url =
    location.origin + location.pathname + location.search + '#world=circle&invite=' + room?.code
  async function send(action: string, override?: string, auto = false) {
    const ticket = ++seq.current
    think(action === 'next')
    if (action !== 'read') {
      lock(true)
      issue('')
    }
    try {
      const data = (await api('circle', {
        action,
        code: override || room?.code || code.trim().toLowerCase(),
        incremental: action === 'read',
        typing: action === 'read' && Date.now() - pulse.current < 5500,
        auto,
        epoch: room?.epoch,
        topic: action === 'resume' ? nextTopic : undefined,
        nick,
        model,
        ...(action === 'say'
          ? { body, to: to[0] || '*', recipients: to.length > 1 ? to : undefined }
          : {}),
        rev: room?.log.length,
        setup:
          action === 'create'
            ? {
                ...seed,
                context: topic,
                people: seed.people.filter((x) => x.player || cast.includes(x.id)),
              }
            : undefined,
      })) as unknown as Room
      if (ticket !== seq.current) return
      if (action === 'close') {
        write('')
        target([])
        toggleHistory(false)
        copy(false)
        localStorage.removeItem(key)
        set(undefined)
        input('')
        history.replaceState({}, '', '#world=circle')
        return
      }
      if (action === 'read' && room)
        data.log = data.log.length ? [...room.log, ...data.log] : room.log
      set(data)
      if (action === 'resume') setTopic('')
      if (action === 'say' || action === 'close') {
        write('')
        target([])
      }
      if (action === 'read') issue((prev) => (prev.startsWith('同步失败') ? '' : prev))
      if (action === 'create' || action === 'join') {
        input(data.code)
        localStorage.setItem(key, data.code)
        history.replaceState({}, '', '#world=circle&invite=' + data.code)
      }
    } catch (e) {
      if (ticket === seq.current && auto)
        set((prev) => (prev ? { ...prev, automatic: undefined } : prev))
      if (ticket === seq.current)
        issue((action === 'read' ? '同步失败 · ' : '') + (e as Error).message)
    } finally {
      if (ticket === seq.current && action !== 'read') {
        lock(false)
        think(false)
      }
    }
  }
  useEffect(() => {
    const resume = new URLSearchParams(location.hash.slice(1)).get('resume')
    if (resume) void send('join', resume)
  }, [])
  useEffect(() => {
    if (!room) return
    const code = room.code
    const away = () => {
      void api('circle', { action: 'away', code }).catch(() => {})
    }
    window.addEventListener('pagehide', away)
    return () => {
      window.removeEventListener('pagehide', away)
      away()
    }
  }, [room?.code])
  useEffect(() => {
    if (!room || busy) return
    const automatic = room.automatic?.owner === room.me && !room.thinking && !!model
    const due = automatic ? room.automatic!.delay + 180 : Infinity
    const timer = setTimeout(
      () => {
        if (!document.hidden) {
          if (automatic && due <= 2000)
            void send(body.trim() || voice.active ? 'interrupt' : 'next', undefined, true)
          else void send('read')
        }
      },
      Math.min(due, 2000),
    )
    const resume = () => {
      if (!document.hidden) void send('read')
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [room, busy, error, model])
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [room?.log.length, room?.thinking])
  const name = (id: string) => room?.people.find((p) => p.id === id)?.name || '全组'
  return (
    <main className="cw circleRoom">
      <div className="crWrap">
        <div className="cwRow">
          <a href="#world=live">
            <ArrowLeft size={16} />
            团体现场
          </a>
          <a href="#world=ensemble">十二夜 · 多人投票 →</a>
        </div>
        <h1>
          多人围坐 <small>真人 + AI</small>
        </h1>
        {error && (
          <p role="alert">
            {error}{' '}
            {room && (
              <button onClick={() => send('read')} disabled={busy}>
                刷新
              </button>
            )}
          </p>
        )}
        {!room ? (
          <>
            <p>
              最多 6 位真人，搭配 2–6 位
              AI。房间长期保留，后来加入的人也能看到之前的发言。接话时会将相关对话发送给所选模型，请使用虚构信息。
            </p>
            <CircleList join={(id) => void send('join', id)} />
            <label>
              房间昵称
              <input
                placeholder="其他人看到的名字"
                maxLength={16}
                value={nick}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <div className="crGrid">
              <section className="cwPane">
                <h2>
                  <UsersRound size={20} />
                  加入伙伴
                </h2>
                <label>
                  房间码
                  <input
                    value={code}
                    placeholder="输入 16 位房间码"
                    onChange={(e) => input(e.target.value)}
                  />
                </label>
                <button
                  className="cwPrimary"
                  disabled={busy || !code.trim()}
                  onClick={() => send('join')}
                >
                  加入房间
                </button>
                <p>同一账号输入原房间码可以回到原座位，无需重填昵称。</p>
              </section>
              <section className="cwPane">
                <h2>发起一场围坐</h2>
                <label>
                  开场话题
                  <textarea
                    value={topic}
                    maxLength={400}
                    onChange={(e) => change(e.target.value)}
                  />
                </label>
                <p>邀请 AI 成员 · 已选 {cast.length} 位</p>
                <div className="crCast">
                  {bots.map((p) => (
                    <button
                      key={p.id}
                      aria-pressed={cast.includes(p.id)}
                      disabled={!cast.includes(p.id) && cast.length >= 6}
                      onClick={() =>
                        select(
                          cast.includes(p.id) ? cast.filter((x) => x !== p.id) : [...cast, p.id],
                        )
                      }
                    >
                      <Portrait person={p} size={25} />
                      {p.name}
                    </button>
                  ))}
                </div>
                <button
                  className="cwPrimary"
                  disabled={busy || !topic.trim() || cast.length < 2}
                  onClick={() => (nick.trim() ? send('create') : issue('请先填写房间昵称。'))}
                >
                  创建房间
                </button>
              </section>
            </div>
          </>
        ) : (
          <>
            <section className="cwPane">
              <div className="cwRow">
                <b>
                  房间码　<code>{room.code}</code>
                </b>
                <button
                  className="cwPill"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url)
                      copy(true)
                    } catch {
                      window.prompt('复制邀请链接', url)
                    }
                  }}
                >
                  <Copy size={15} />
                  {copied ? '已复制' : '复制邀请链接'}
                </button>
              </div>
              <p>
                第 {room.meeting} 次聚会 · {room.active.length}/{room.size} 位真人在线 · 长期保存
              </p>
              <div className="cwRow crTabs">
                <button aria-pressed={!historyOpen} onClick={() => toggleHistory(false)}>
                  现场对话
                </button>
                <button aria-pressed={historyOpen} onClick={() => toggleHistory(true)}>
                  发展时间线与关系网络
                </button>
              </div>
              {historyOpen ? (
                <CircleHistory room={room} />
              ) : (
                <>
                  <div className="crCast">
                    {room.people.map((p) => (
                      <button
                        key={p.id}
                        disabled={p.id === room.me}
                        aria-pressed={to.includes(p.id)}
                        onClick={() =>
                          target((prev) =>
                            prev.includes(p.id)
                              ? prev.filter((id) => id !== p.id)
                              : [...prev, p.id],
                          )
                        }
                      >
                        <Portrait person={p} size={25} />
                        {p.name} · {p.id === room.me ? '我' : p.player ? '真人' : 'AI'}
                        {p.player && (
                          <i
                            aria-label={room.active.includes(p.id) ? '在线' : '暂离'}
                            className={room.active.includes(p.id) ? 'crOnline' : 'crOffline'}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                  <h3>{room.context}</h3>
                  <div inert={voice.active}>{listening.settings}</div>
                  <div className="crFeed" ref={feed} aria-live="polite">
                    {!room.log.length && <p>邀请伙伴，或先向 AI 成员打个招呼。</p>}
                    {room.log.map((e) => (
                      <article key={e.id} className={e.who === room.me ? 'crSelf' : ''}>
                        <small>
                          {name(e.who)} → {e.recipients?.map(name).join('、') || name(e.to)}　
                          {e.kind === 'meet'
                            ? '新聚会'
                            : e.after
                              ? '散场私语 · 模拟'
                              : e.model || '真人'}
                          　{new Date(e.time!).toLocaleTimeString()}
                          {!voice.active && listening.readButton(e)}
                        </small>
                        <div>{e.body}</div>
                        {listening.thoughts && e.note && (
                          <p className="cwInnerNote">心声　{e.note}</p>
                        )}
                        {listening.thoughts && e.impact?.why && (
                          <p className="tnWhy">{e.impact.why}</p>
                        )}
                        {listening.scores && e.impact && (
                          <small>
                            {name(e.impact.from)} → {name(e.impact.to)} <Effect change={e.impact} />
                          </small>
                        )}
                      </article>
                    ))}
                  </div>
                  <div aria-live="polite">
                    {room.typing
                      .filter((x) => x !== room.me)
                      .map((x) => (
                        <p key={x}>{name(x)} 正在输入…</p>
                      ))}
                    {(generating || room.thinking) && (
                      <p>{room.speaking ? name(room.speaking) : 'AI'} 正在接话…</p>
                    )}
                  </div>
                  {room.resting ? (
                    <div className="crRest">
                      <h3>本次聚会已散场</h3>
                      <p>散场私语已记入参与成员的记忆。下次仍是原班人马。</p>
                      {room.me === 'human0' ? (
                        <>
                          <label>
                            下次聚会的话题
                            <input
                              value={nextTopic}
                              onChange={(e) => setTopic(e.target.value)}
                              maxLength={400}
                              placeholder="上次散场后，有什么话一直留在心里？"
                            />
                          </label>
                          <button
                            className="cwPrimary"
                            disabled={busy || !nextTopic.trim()}
                            onClick={() => send('resume')}
                          >
                            开始下一次聚会
                          </button>
                        </>
                      ) : (
                        <p>等待房主开启下次聚会。</p>
                      )}
                    </div>
                  ) : (
                    <>
                      {!!to.length && <button onClick={() => target([])}>恢复全组</button>}
                      <label>
                        对 {to.map(name).join('、') || '全组'} 发言 · 头像可多选，全组可见
                        <textarea
                          ref={box}
                          readOnly={(busy && !generating) || voice.active}
                          value={body}
                          onChange={(e) => {
                            pulse.current = e.target.value ? Date.now() : 0
                            write(e.target.value)
                            if (
                              (room.automatic || generating || room.thinking) &&
                              (!busy || generating)
                            )
                              void send('interrupt')
                          }}
                          maxLength={600}
                          placeholder="说说你现在的想法…"
                        />
                      </label>
                      {voice.controls}
                      <div className="cwRow">
                        {!busy && voice.button}
                        {room.automatic || room.thinking || generating ? (
                          <button
                            className="cwPill"
                            disabled={busy && !generating}
                            onClick={() => send('interrupt')}
                          >
                            打断接话{room.automatic ? ' · 余 ' + room.automatic.left + ' 次' : ''}
                          </button>
                        ) : (
                          <>
                            <button
                              className="cwPill"
                              disabled={busy || room.thinking || !model || voice.active}
                              onClick={() => send('next')}
                            >
                              请 AI 接话
                            </button>
                            <button
                              className="cwPill"
                              disabled={busy || !model || voice.active || !!body.trim()}
                              onClick={() => send('auto')}
                            >
                              自动接话 × 3
                            </button>
                          </>
                        )}
                        <button
                          className="cwPrimary"
                          disabled={(busy && !generating) || !body.trim() || voice.active}
                          onClick={() => send('say')}
                        >
                          <Send size={15} />
                          发言
                        </button>
                      </div>
                      <p>
                        {busy ? '正在同步…' : model || '模型未连接'} ·
                        接话会将相关发言发送给模型服务商，消耗点击者的额度。自动接话最多三次，输入即可打断，已发出的请求仍计次。
                      </p>
                      {room.me === 'human0' && (
                        <button
                          className="cwPill"
                          disabled={
                            busy ||
                            voice.active ||
                            !room.log.length ||
                            room.log.at(-1)?.kind === 'meet'
                          }
                          onClick={() => {
                            if (confirm('散场后生成成员间的私语，保留房间和全部记录。现在散场？'))
                              void send('rest')
                          }}
                        >
                          本次散场 · 保留房间
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
              <div className="cwRow">
                <a href="#world=live">暂离并保留座位</a>
                {room.me === 'human0' && (
                  <button
                    disabled={busy || voice.active}
                    onClick={() => {
                      if (confirm('结束房间并清除全组聊天记录？')) void send('close')
                    }}
                  >
                    结束房间
                  </button>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
