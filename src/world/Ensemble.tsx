import { useState, useRef, useEffect } from 'react'
import { api } from './shared'
import { ending, reply, scene } from './chapters'
import { names } from '../model'
import { Face } from '../Views'
import { Whispers } from './Whispers'

type Table = {
  code: string
  seat: number
  size: number
  phase: 'waiting' | 'playing' | 'done'
  mine: number | null
  submitted: number
  path: string
  tallies: number[][]
}
const key = 'twelve-table'
export function Ensemble() {
  const [room, show] = useState<Table>(),
    [code, input] = useState(''),
    [busy, lock] = useState(false),
    [msg, issue] = useState(''),
    [confirm, ask] = useState(false)
  const seq = useRef(0)
  async function send(action: string, pick?: number, invite?: string) {
    const version = ++seq.current
    if (action !== 'read') lock(true)
    try {
      const data = (await api('ensemble', {
        action,
        code: invite || room?.code || code.trim().toLowerCase(),
        at: room?.path.length,
        pick,
      })) as unknown as Table
      if (seq.current !== version) return
      show(action === 'leave' ? undefined : data)
      issue('')
      ask(false)
      try {
        if (action === 'leave') sessionStorage.removeItem(key)
        else sessionStorage.setItem(key, data.code)
      } catch {}
    } catch (e) {
      if (version === seq.current) issue(e instanceof Error ? e.message : '连接失败')
    } finally {
      if (action !== 'read') lock(false)
    }
  }
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key)
      if (saved) void send('read', undefined, saved)
    } catch {}
  }, [])
  useEffect(() => {
    if (!room || room.phase === 'done' || busy || msg || confirm) return
    const timer = setTimeout(() => {
      if (!document.hidden) void send('read')
    }, 3500)
    const refresh = () => {
      if (!document.hidden) void send('read')
    }
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [room, busy, msg, confirm])
  const path = room?.path || '',
    at = path.length
  const [title, focus, line, cue, options] = scene(path, Math.min(at, 11))
  const last = at ? reply(path, at - 1) : null
  return (
    <main className="cw tn">
      <header>
        <a href="#world=story">← 单人故事</a>
        <strong>多人围坐</strong>
      </header>
      <div className="tnWrap tnTeam">
        {msg && (
          <div role="alert">
            {msg}
            <button
              onClick={() => {
                issue('')
                show(undefined)
                ask(false)
                try {
                  sessionStorage.removeItem(key)
                } catch {}
              }}
            >
              返回大厅
            </button>
            {room && <button onClick={() => send('read')}>重新连接</button>}
          </div>
        )}
        {!room ? (
          <section className="tnPaper">
            <small>十二夜　/　2–6 人</small>
            <h1>如果只能说一句</h1>
            <p>
              每人每夜投一票。全员选定后公布票数，多数决定回应。平票时从当夜轮值座位起顺次取第一张并列最高票。
            </p>
            <p>
              房间有效期 24 小时。仅显示座号和汇总票数，不影响单人进度。请仅将房间码交给想邀请的人。
            </p>
            <button className="tnNext" disabled={busy} onClick={() => send('create')}>
              创建房间
            </button>
            <label>
              加入朋友的房间
              <input
                value={code}
                onChange={(e) => input(e.target.value)}
                placeholder="输入 16 位房间码"
                maxLength={16}
              />
            </label>
            <button
              className="tnChoice"
              disabled={busy || code.trim().length !== 16}
              onClick={() => send('join')}
            >
              加入房间
            </button>
          </section>
        ) : (
          <section className="tnPaper">
            <div aria-live="polite">
              <small>
                我在 {room.seat + 1} 号座　·　{room.size} 人在座
              </small>
              <p>
                房间码　<code>{room.code}</code>
              </p>
              {room.phase === 'waiting' ? (
                <>
                  <h1>等大家入座</h1>
                  {room.seat === 0 ? (
                    <button
                      disabled={busy || room.size < 2}
                      className="tnNext"
                      onClick={() => send('start')}
                    >
                      开始围坐
                    </button>
                  ) : (
                    <p>等待房主开始</p>
                  )}
                </>
              ) : (
                <>
                  {last && (
                    <div className="tnObserve">
                      <small>
                        第 {at} 夜 · 已揭晓　{room.tallies[at - 1].join(' / ')} 票
                      </small>
                      <h2>{last[0]}</h2>
                      <p>
                        {names[last[1]]}「{last[2]}」
                      </p>
                      {last[3]}
                    </div>
                  )}
                  {room.phase === 'done' ? (
                    <>
                      <small>共同结局</small>
                      <h1>{ending(path)[0]}</h1>
                      <p>{ending(path)[1]}</p>
                      <Whispers path={path} />
                    </>
                  ) : (
                    <>
                      <small>
                        第 {at + 1} 夜　/　{(at % room.size) + 1} 号轮值
                      </small>
                      <h1>{title}</h1>
                      <div className="tnObserve">
                        <div>
                          <Face id={focus} size={46} />
                          <div>
                            {names[focus]}
                            <p>“{line}”</p>
                          </div>
                        </div>
                        {cue}
                      </div>
                      {options.map(([label], i) => (
                        <button
                          className="tnChoice"
                          key={label}
                          disabled={busy || room.mine !== null}
                          aria-pressed={room.mine === i}
                          onClick={() => send('vote', i)}
                        >
                          {i + 1}　{label}
                          {room.mine === i ? ' ✓' : ''}
                        </button>
                      ))}
                      <p>
                        {room.submitted} / {room.size} 人已投票
                      </p>
                    </>
                  )}
                  {at > 0 && (
                    <details>
                      <summary>共同走过的夜晚</summary>
                      {room.tallies.map((t, i) => (
                        <p key={i}>
                          第 {i + 1} 夜　{reply(path, i)[0]}　·　{t.join(' / ')} 票
                        </p>
                      ))}
                    </details>
                  )}
                </>
              )}
            </div>
            <hr />
            {confirm ? (
              <>
                <p>
                  {room.seat === 0
                    ? '关闭后所有人都无法继续。'
                    : '离开会撤回你本轮的投票，进行中无法重新加入。'}
                </p>
                <button onClick={() => ask(false)}>取消</button>
                <button className="tnChoice" disabled={busy} onClick={() => send('leave')}>
                  确定{room.seat === 0 ? '关闭' : '离开'}
                </button>
              </>
            ) : (
              <button className="tnChoice" disabled={busy} onClick={() => ask(true)}>
                {room.seat === 0 ? '关闭房间' : '离开房间'}
              </button>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
