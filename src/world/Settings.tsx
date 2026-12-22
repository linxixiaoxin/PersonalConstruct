import { online } from './shared'
import { useState, useEffect } from 'react'
import { ArrowUpRight, Check, LogOut, Plus, UsersRound } from 'lucide-react'
import { baseScores, factors } from './engine'
import type { Role, Scores, Setup, Tie, World, SaveInfo } from './engine'
import { Roster, Proof } from './shared'
import type { Account, Action, Both, Choice, Seat } from './shared'
import { setup, office } from './seed'
import { night } from '../model'

type Draft = { stage: number; s: Setup; omit: string[]; a: string; b: string; dual: boolean }
function savedDraft(): Draft | undefined {
  if (online) return undefined
  try {
    return JSON.parse(sessionStorage.getItem('circle-draft') || 'null') || undefined
  } catch {
    return undefined
  }
}
type Props = {
  w: World
  seat: Seat
  act: Action
  busy: boolean
  goLive: () => void
  saves: SaveInfo[]
  accounts: Account[]
  ids: Both
  models: Choice[]
  model: string
  setModel: (v: string) => void
  assign: (s: Seat, v: string) => void
  login: (s: Seat, id?: string) => void
  logout: (id: string) => void
  switchSeat: (s: Seat) => void
  refresh: () => void
}
export function Settings({
  w,
  act,
  busy,
  goLive,
  saves,
  accounts,
  ids,
  models,
  model,
  setModel,
  login,
  logout,
  assign,
  seat,
  switchSeat,
  refresh,
}: Props) {
  const provider = models.find((x) => x.id === model)?.provider
  const [context, set] = useState(''),
    [dual, two] = useState(() => savedDraft()?.dual ?? w.people.some((p) => p.id === 'pal'))
  return (
    <div className="cwPage">
      <div className="cwHeading">
        <div>
          <small>世界设定　/　{online ? '账号保存' : '本机保存'}</small>
          <h1>谁会坐进这个圈子</h1>
        </div>
        <button className="cwPill" onClick={goLive}>
          回到现场
        </button>
      </div>
      <div className="cwTwo">
        <div>
          {online ? (
            <section className="cwPane">
              <h2>成员回应</h2>
              {models.length ? (
                <>
                  <label>
                    模型服务商
                    <select
                      aria-label="模型服务商"
                      value={provider}
                      onChange={(e) =>
                        setModel(models.find((m) => m.provider === e.target.value)!.id)
                      }
                    >
                      {[...new Set(models.map((m) => m.provider))].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    模型型号
                    <select
                      aria-label="模型型号"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                    >
                      {models
                        .filter((m) => m.provider === provider)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                    </select>
                  </label>
                  <p>
                    从下一次接话起，角色设定、相关记忆和发言将发送给{provider}
                    。切换型号保留当前进度，选择会记在这台设备上。
                  </p>
                </>
              ) : (
                <p>暂未启用模型，可以先体验十二夜剧情。</p>
              )}
              <a href="#world=mine">我的 · 查看历史存档</a>
            </section>
          ) : (
            <section className="cwPane" id="connect">
              <h2>连接 ChatGPT</h2>
              <p>
                每次生成会把话题、近期对话、相关记忆和当前角色设定发给 OpenAI，使用当前玩家的
                ChatGPT 套餐额度。请使用虚构信息。双人同屏需要各自授权，交接座位时会暂停。
              </p>
              {(['me', 'pal'] as Seat[])
                .filter(
                  (k) => k === 'me' || dual || w.people.some((p) => p.id === 'pal') || ids.pal,
                )
                .map((k) => {
                  const user = accounts.find((x) => x.id === ids[k])
                  const active = k === seat
                  return (
                    <div className="cwAccount" key={k}>
                      <div className="cwRow">
                        <h3>
                          {k === 'me' ? '我的座位' : '伙伴的座位'}　
                          {active && <small>当前使用</small>}
                        </h3>
                        {!active && w.people.some((x) => x.id === k) && (
                          <button onClick={() => switchSeat(k)}>换到此座位</button>
                        )}
                      </div>
                      {accounts.length > 0 && (
                        <select
                          aria-label={k === 'me' ? '我的账号' : '伙伴账号'}
                          value={user?.id || ''}
                          onChange={(e) => assign(k, e.target.value)}
                        >
                          <option value="">选择账号</option>
                          {accounts.map((a) => (
                            <option
                              value={a.id}
                              key={a.id}
                              disabled={ids[k === 'pal' ? 'me' : 'pal'] === a.id}
                            >
                              {a.label}
                              {!a.signed ? ' · 已退出' : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      {user?.enabled ? (
                        <>
                          <p>
                            <Check size={14} /> 套餐已授权 · 本机累计完成 {user.uses} 次请求
                          </p>
                          {active && (
                            <div className="cwRow">
                              <select
                                aria-label="当前模型"
                                value={model}
                                onChange={(e) => setModel(e.target.value)}
                              >
                                {!models.length && <option value="">暂无可用模型</option>}
                                {models.map((m) => (
                                  <option value={m.id} key={m.id}>
                                    {m.label}
                                  </option>
                                ))}
                              </select>
                              <button onClick={refresh}>刷新模型</button>
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          {user?.signed && (
                            <p>此账号未授权套餐使用。可以重新授权，或选择其他账号。</p>
                          )}
                          <button
                            disabled={busy}
                            className="cwLogin"
                            onClick={() => login(k, user?.id)}
                          >
                            Continue with ChatGPT
                          </button>
                        </>
                      )}
                      <div className="cwRow">
                        {user && (
                          <button disabled={busy} onClick={() => login(k)}>
                            使用其他账号
                          </button>
                        )}
                        {user?.signed && (
                          <button disabled={busy} onClick={() => logout(user.id)}>
                            <LogOut size={14} />
                            退出并撤销授权
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              <p>
                <a href="https://chatgpt.com/#settings/Usage" target="_blank" rel="noreferrer">
                  管理 ChatGPT 用量 <ArrowUpRight size={13} />
                </a>
                　仅使用账号可用的模型，额度不足会暂停。
              </p>
            </section>
          )}
          <section className="cwPane">
            <h2>同一群人，再聚一次</h2>
            <p>{w.title} · 保留关系和经历，下一次聚会可以换个话题。</p>
            <textarea
              maxLength={1200}
              placeholder="下一次见面，在什么情境？"
              value={context}
              onChange={(e) => set(e.target.value)}
            />
            <button
              className="cwPill"
              disabled={!context.trim() || busy}
              onClick={async () => {
                if (await act('meet', { context })) goLive()
              }}
            >
              开始下一次聚会
            </button>
          </section>
          <section className="cwPane">
            <h2>我的存档</h2>
            <p>
              {online
                ? '自动保存到玩家账号，登录后可继续。'
                : '自动保存在本机。请用同一浏览器和地址访问，清除站点数据会失去访问凭据。'}
            </p>
            {saves.map((x) => (
              <button
                key={x.id}
                className="cwHistory"
                disabled={busy || x.id === w.id}
                onClick={async () => {
                  if (await act('get', { id: x.id })) goLive()
                }}
              >
                <b>
                  {x.title}
                  {x.id === w.id && ' · 当前'}
                </b>
                <small>
                  {x.meetings} 次聚会 · {x.count} 条记录　
                  {new Date(x.updated).toLocaleString('zh-CN')}
                  {x.origin && ' · 分支自第 ' + x.origin.at + ' 条'}
                </small>
              </button>
            ))}
          </section>
        </div>
        <section className="cwPane">
          <h2>
            <Plus size={19} />
            建立新世界
          </h2>
          <p>原存档保留。可以从陌生人开始，或带着原书某一夜结束时的印象入场。</p>
          <NewWorld act={act} goLive={goLive} busy={busy} dual={dual} two={two} />
        </section>
      </div>
    </div>
  )
}
function NewWorld({
  dual,
  two,
  act,
  busy,
  goLive,
}: {
  dual: boolean
  two: (b: boolean) => void
  act: Action
  busy: boolean
  goLive: () => void
}) {
  const [draft] = useState(savedDraft)
  const [stage, choose] = useState(draft?.stage ?? 0),
    [s, set] = useState(() => draft?.s || setup(0, dual)),
    [omit, skip] = useState<string[]>(draft?.omit || [])
  const [a, from] = useState(draft?.a || s.people[0].id),
    [b, to] = useState(draft?.b || 'me')
  useEffect(() => {
    try {
      if (!online)
        sessionStorage.setItem('circle-draft', JSON.stringify({ stage, s, omit, a, b, dual }))
    } catch {}
  }, [stage, s, omit, a, b, dual])
  const person = s.people.find((x) => x.id === a)!
  const others = s.people.filter((x) => !omit.includes(x.id))
  const old = s.ties.find((t) => t.from === a && t.to === b)
  const tie = old || { from: a, to: b, scores: baseScores(), view: '' }
  const patch = (d: Partial<Setup>) => set({ ...s, ...d })
  const update = (d: Partial<Role>) =>
    patch({ people: s.people.map((x) => (x === person ? { ...x, ...d, source: undefined } : x)) })
  const edit = (d: Partial<Tie>) =>
    patch({ ties: [...s.ties.filter((x) => x !== old), { ...tie, ...d, source: undefined }] })
  const reset = (n: number) => {
    const next = n < 0 ? office(dual) : setup(n, dual)
    choose(n)
    skip([])
    set(next)
    from(next.people[0].id)
    to('me')
  }
  function toggle() {
    const people = dual
      ? s.people.filter((p) => p.id !== 'pal')
      : [...s.people, setup(0, true).people.at(-1)!]
    patch({ people, ties: s.ties.filter((t) => t.from !== 'pal' && t.to !== 'pal') })
    if (a === 'pal' || b === 'pal') {
      from(people[0].id)
      to('me')
    }
    two(!dual)
  }
  return (
    <div className="cwSetup">
      <label>
        起点 · 切换会重置下方草稿
        <select aria-label="世界起点" value={stage} onChange={(e) => reset(+e.target.value)}>
          <option value={0}>忘忧十二夜 · 彼此初识</option>
          <option value={-1}>原创 · 高管经营会议</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option value={i + 1} key={i}>
              {night(i + 1)}之后 · 含此前剧透
            </option>
          ))}
        </select>
      </label>
      <label>
        世界名称
        <input value={s.title} maxLength={45} onChange={(e) => patch({ title: e.target.value })} />
      </label>
      <label>
        情境与话题
        <textarea
          value={s.context}
          maxLength={1200}
          onChange={(e) => patch({ context: e.target.value })}
        />
      </label>
      <label className="cwCheck">
        <input type="checkbox" checked={dual} onChange={toggle} />
        双人同屏 · 加入伙伴
      </label>
      <h3>
        <UsersRound size={16} /> 成员　<small>至少两位模拟成员</small>
      </h3>
      <div className="cwCast">
        {s.people
          .filter((x) => !x.player)
          .map((p) => (
            <button
              className={omit.includes(p.id) ? '' : 'on'}
              key={p.id}
              onClick={() =>
                skip(omit.includes(p.id) ? omit.filter((x) => x !== p.id) : [...omit, p.id])
              }
            >
              {!omit.includes(p.id) && <Check size={13} />}
              {p.name || '未命名'}
            </button>
          ))}
      </div>
      <details>
        <summary>人物设定 · 名字、性格、需要与顾虑</summary>
        <Roster
          label="编辑人物"
          w={s}
          value={a}
          onChange={(id) => {
            from(id)
            if (id === b) to(a)
          }}
        />
        <label>
          名字
          <input
            maxLength={18}
            value={person.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <label>
          公开身份
          <input
            maxLength={120}
            value={person.role}
            onChange={(e) => update({ role: e.target.value })}
          />
        </label>
        {!person.player &&
          (
            [
              ['persona', '性格、经历与说话习惯'],
              ['need', '需要'],
              ['guard', '顾虑'],
              ['secret', '仅传给该角色的隐藏背景'],
            ] as const
          ).map(([field, title]) => (
            <label key={field}>
              {title}
              <textarea
                maxLength={600}
                value={person[field]}
                onChange={(e) => update({ [field]: e.target.value })}
              />
            </label>
          ))}
        <Proof ids={person.source} />
      </details>
      <details>
        <summary>{person.name} 对别人的初始印象</summary>
        <Roster label="印象对象" w={s} exclude={a} value={b} onChange={to} />
        <textarea
          placeholder="他们之间发生过什么？"
          value={tie.view}
          maxLength={600}
          onChange={(e) => edit({ view: e.target.value })}
        />
        <Proof ids={old?.source} />
        {factors.map((x, i) => (
          <label key={i} className="cwCheck">
            {x}
            <input
              type="range"
              min={0}
              max={100}
              value={tie.scores[i]}
              onChange={(e) =>
                edit({
                  scores: tie.scores.map((v, j) => (i === j ? +e.target.value : v)) as Scores,
                })
              }
            />
            {tie.scores[i]}
          </label>
        ))}
      </details>
      <button
        className="cwPrimary"
        disabled={busy || others.filter((x) => !x.player).length < 2}
        onClick={async () => {
          if (
            await act('create', {
              setup: {
                ...s,
                people: others,
                ties: s.ties.filter((t) => !omit.includes(t.from) && !omit.includes(t.to)),
              },
            })
          ) {
            try {
              sessionStorage.removeItem('circle-draft')
            } catch {}
            goLive()
          }
        }}
      >
        新建并入座 · {others.length} 人
      </button>
    </div>
  )
}
