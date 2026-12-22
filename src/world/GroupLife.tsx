import { useState } from 'react'
import { Paths } from './Paths'
import { Pulse } from './Pulse'
import { Activity, FlaskConical } from 'lucide-react'
import { minds } from './minds'
import { growth } from './growth'
import { nameOf, type Action } from './shared'
import type { World } from './engine'
import './group-life.css'

export function GroupLife({
  w,
  act,
  ready,
  model,
  busy,
  stop,
  replay,
  immerse,
  immersed,
  role,
  play,
  write,
}: {
  w: World
  act: Action
  ready: boolean
  model: string
  busy: boolean
  stop: () => void
  replay: (n: number) => void
  immerse: () => void
  immersed: boolean
  role: string
  play: (id: string) => void
  write: (s: string) => void
}) {
  const [panel, set] = useState(''),
    [focus, choose] = useState(''),
    [topic, edit] = useState(''),
    [page, turn] = useState(-1)
  const [days, span] = useState(7),
    [letter, send] = useState(''),
    [recipient, address] = useState('Z')
  const [paid, pay] = useState(false),
    [pending, wait] = useState(false),
    [failed, fail] = useState(false)
  const group = minds(w),
    people = w.people.filter((p) => !p.player)
  const person =
    people.find((p) => p.id === focus) || people.find((p) => p.id === role) || people[0]
  const m = group.by[person.id]
  const path = growth(w, person)
  const past = w.log.filter((e) => e.night)
  const entry = past[page < 0 ? past.length - 1 : page]
  const night = entry?.night?.[person.id]
  const impact = entry?.reactions?.find((c) => c.from === person.id)
  const open = (v: string) => {
    stop()
    pay(false)
    fail(false)
    set(v)
  }
  const lead = people.find((p) => p.name === '带领者')
  return (
    <>
      <div className="glBar">
        <select
          aria-label="现场身份"
          value={role}
          disabled={busy}
          onChange={(e) => play(e.target.value)}
        >
          <option value="">普通成员</option>
          <option value="watch">观察者</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name === '带领者' ? '团体带领者' : '扮演 ' + p.name}
            </option>
          ))}
        </select>
        {!immersed && (
          <button className="vLaunch" onClick={() => open('团体脉动')}>
            <Activity size={14} />
            团体脉动
          </button>
        )}
        {!immersed && <button onClick={() => open('人物心境')}>心境与关系</button>}
        {!immersed && <button onClick={() => open('平行人生')}>平行人生</button>}
        {!immersed && (
          <button
            onClick={() => {
              stop()
              window.open('#world=experiment', '_blank', 'noopener')
            }}
          >
            <FlaskConical size={13} />
            实验室
          </button>
        )}
        <button
          onClick={() => {
            turn(-1)
            open('散场手记')
          }}
        >
          散场
        </button>
        {!immersed && (
          <button
            onClick={() => {
              stop()
              window.open('#world=rounds', '_blank', 'noopener')
            }}
          >
            测试轮次
          </button>
        )}
        <button aria-pressed={immersed} onClick={immerse}>
          {immersed ? '退出沉浸' : '沉浸'}
        </button>
      </div>
      {role === lead?.id && (
        <div className="glBar">
          {[
            '我想听听还没开口的人。',
            '先停一下，刚才那句让谁有点难受？',
            '我们能不能让双方各自说完？',
          ].map((s, i) => (
            <button
              key={s}
              onClick={() => {
                stop()
                write(s)
              }}
            >
              {['邀请发言', '核对感受', '调解冲突'][i]}
            </button>
          ))}
        </div>
      )}
      {panel === '平行人生' ? (
        <Paths w={w} close={() => set('')} />
      ) : panel === '团体脉动' ? (
        <Pulse w={w} close={() => set('')} />
      ) : (
        panel && (
          <div
            className="cwBackdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) set('')
            }}
          >
            <section
              className="cwPane glSheet"
              role="dialog"
              aria-modal="true"
              aria-label={panel}
              onKeyDown={(e) => {
                if (e.key === 'Escape') set('')
              }}
            >
              <div className="cwRow">
                <h2>{panel}</h2>
                <button autoFocus onClick={() => set('')}>
                  关闭
                </button>
              </div>
              <div className="glTabs">
                {people.map((p) => (
                  <button key={p.id} aria-pressed={person.id === p.id} onClick={() => choose(p.id)}>
                    {p.name}
                    {panel === '散场手记' && !!entry?.night?.[p.id]?.mail.length ? ' · 私聊' : ''}
                  </button>
                ))}
              </div>
              {panel === '人物心境' ? (
                <>
                  <div className="glPage">
                    <b>
                      {person.name} · {m.mood}
                    </b>
                    <p>
                      精力 {m.energy}　表达意愿 {m.drive}　修复经历 {m.insight}
                    </p>
                    <small>没说出口的愿望</small>
                    <p>{m.desire}</p>
                  </div>
                  <h3>一路走来 · 第 {group.meeting} 夜</h3>
                  <p>
                    开口 {path.active} 夜 · 收到或给出支持 {path.learning} 夜 · 关系修复{' '}
                    {path.repairs} 次
                  </p>
                  <p>{path.attempt}</p>
                  {path.links
                    .filter((l) => l.nights || l.strain)
                    .slice(0, 4)
                    .map((l) => (
                      <button
                        className="glLink"
                        key={l.id}
                        onClick={() => {
                          const i = w.log.findIndex((e) => e.id === l.trace?.id)
                          if (i >= 0) replay(i + 1)
                        }}
                      >
                        {nameOf(w, l.id)} · {l.strain ? '还有分歧' : l.nights + ' 夜有过支持'}
                        {l.repairs ? ' · 修复 ' + l.repairs + ' 次' : ''} ↗
                      </button>
                    ))}
                  <h3>圈内关系</h3>
                  {group.bonds.length === 0 && <p>大家还在试探，没有形成稳定的关系。</p>}
                  {group.bonds.map((l) => (
                    <button className="glLink" key={l.a + l.b} onClick={() => replay(l.at)}>
                      <b>{l.state}</b> {nameOf(w, l.a)} 与 {nameOf(w, l.b)}{' '}
                      {l.state === '竞争' ? '都想接住' + nameOf(w, l.target) + '的话' : ''} · 第{' '}
                      {l.at} 条 ↗
                    </button>
                  ))}
                  <h3>我记住的事</h3>
                  {m.memory
                    .slice()
                    .reverse()
                    .map((x) => (
                      <button className="glLink" key={x.id} onClick={() => replay(x.at)}>
                        <small>
                          第 {x.meeting} 次聚会 · 第 {x.at} 条
                        </small>
                        <p>{x.words}</p>
                        <b>{x.meaning}</b>
                      </button>
                    ))}
                </>
              ) : (
                <>
                  {past.length > 0 && (
                    <select
                      aria-label="选择散场夜次"
                      value={page < 0 ? past.length - 1 : page}
                      onChange={(e) => turn(+e.target.value)}
                    >
                      {past.map((e, i) => (
                        <option key={e.id} value={i}>
                          第 {i + 1} 次散场
                        </option>
                      ))}
                    </select>
                  )}
                  {night ? (
                    <div className="glPage">
                      <b>{person.name}的日记</b>
                      <details>
                        <summary>场外日历 · {night.calendar?.length || 0} 条</summary>
                        {night.calendar?.map((c, i) => (
                          <p key={i}>
                            <small>
                              第 {c.day} 天 · {c.channel} · {c.state} ·{' '}
                              {w.people.find((p) => p.id === c.from)?.name || c.from}
                            </small>
                            <br />
                            {c.body}
                          </p>
                        ))}
                      </details>
                      <div>
                        <small>
                          {past[page < 0 ? past.length - 1 : page]?.model || '免费散场'}
                        </small>
                      </div>
                      {night.feeling && (
                        <p>
                          返场时{night.feeling} · 对{nameOf(w, night.peer!)}
                          {night.stance}
                        </p>
                      )}
                      {impact && (
                        <small>
                          {impact.delta
                            .map((v, i) =>
                              v ? ['信任', '亲近', '紧张', '理解'][i] + (v > 0 ? '+' : '') + v : '',
                            )
                            .filter(Boolean)
                            .join('　')}
                        </small>
                      )}
                      <p>{night.diary}</p>
                      <small>回家以后</small>
                      <p>{night.life}</p>
                      <small>下次见面</small>
                      <p>{night.wish}</p>
                      {night.mail.map((x) => (
                        <p key={x.from}>
                          <b>
                            私聊 · {nameOf(w, x.from)} → {nameOf(w, x.to)}
                          </b>
                          <br />
                          {x.body}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p>
                      结束本次聚会后，这里会留下每个人的日记、生活片段和私聊。只有私聊当事人会记得谈话内容。
                    </p>
                  )}
                  <label>
                    下次见面想谈什么？
                    <textarea
                      rows={2}
                      value={topic}
                      maxLength={1200}
                      onChange={(e) => edit(e.target.value)}
                      placeholder="再见面时，谁还记得上一次的沉默？"
                    />
                  </label>
                  <label>
                    再聚间隔
                    <select value={days} onChange={(e) => span(+e.target.value)}>
                      {[1, 7, 30].map((n) => (
                        <option value={n} key={n}>
                          {n} 天
                        </option>
                      ))}
                    </select>
                  </label>
                  <details>
                    <summary>散场后留一条私信</summary>
                    <select
                      aria-label="私信对象"
                      value={recipient}
                      onChange={(e) => address(e.target.value)}
                    >
                      <option value="">选择成员</option>
                      {people
                        .filter((p) => p.id !== role && p.id !== 'T')
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                    <textarea
                      aria-label="私信内容"
                      maxLength={180}
                      value={letter}
                      onChange={(e) => send(e.target.value)}
                      placeholder="只交给这位虚构成员，可能被拒绝。"
                    />
                  </details>
                  {letter.trim() && (
                    <p>
                      私信只写进收件人的角色记录。之后使用真实 API
                      时，该成员的模型可以读取它。请勿填写个人敏感信息。
                    </p>
                  )}
                  <div className="glTabs" aria-label="散场方式">
                    <button disabled={busy} aria-pressed={!paid} onClick={() => pay(false)}>
                      免费散场
                    </button>
                    <button disabled={busy || !ready} aria-pressed={paid} onClick={() => pay(true)}>
                      API 散场
                    </button>
                  </div>
                  <p style={{ fontSize: 13, lineHeight: 1.6 }}>
                    {paid
                      ? '将发送人物设定、状态和近期公开对话给 ' +
                        model +
                        '，一次请求生成全员日记、生活事件和双人私聊，按模型计费。'
                      : ready
                        ? '免费使用本地规则，也可以选择 API 散场。'
                        : '免费使用本地规则。请先在设置中启用模型以使用 API 散场。'}
                  </p>
                  {failed && (
                    <p role="alert">未确认散场成功。请关闭手记查看提示，刷新核对后再试。</p>
                  )}
                  <button
                    disabled={
                      busy ||
                      pending ||
                      (paid && !ready) ||
                      (!!letter.trim() &&
                        !people.some((p) => p.id === recipient && p.id !== role && p.id !== 'T'))
                    }
                    className="cwPrimary"
                    onClick={async () => {
                      wait(true)
                      fail(false)
                      if (
                        await act(paid ? 'night' : 'meet', {
                          days,
                          letter: letter.trim()
                            ? { id: recipient, body: letter.trim() }
                            : undefined,
                          context: topic.trim() || '又见面了。这段日子里，有什么事想带回来？',
                        })
                      ) {
                        edit('')
                        send('')
                        turn(-1)
                        pay(false)
                      } else fail(true)
                      wait(false)
                    }}
                  >
                    {pending
                      ? '正在整理散场手记…'
                      : paid
                        ? '调用 API 生成并进入下一夜（1 次）'
                        : '结束第 ' + group.meeting + ' 次聚会，进入下一夜'}
                  </button>
                </>
              )}
            </section>
          </div>
        )
      )}
    </>
  )
}
