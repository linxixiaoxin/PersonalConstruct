import { useState } from 'react'
import { Orbit, ArrowRight, Moon, LogOut } from 'lucide-react'
import { api, Effect, nameOf, audienceName, type Action } from './shared'
import { changesOf, type World, type SaveInfo } from './engine'
import { nights, scene, reply } from './chapters'
import './player.css'
import {CircleList} from './CircleHistory'
export type Story = { path: string; routes: string[]; at: number; rev?: number; updated?: number }
export type Player = { name: string; created: number; story: Story }
const date = (n: number) =>
  new Date(n).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
export function Entrance({circle,invited}:{circle:boolean;invited:boolean}) {
  const [create, toggle] = useState(false),
    [error, set] = useState(''),
    [busy, lock] = useState(false)
  return (
    <main className="cw pgGate">
      <div>
        <Orbit size={38} />
        <p>团体观察室　 /　忘忧十二夜</p>
        {!__CIRCLE_BUILD__ && <a href="/">← 忘忧十二夜首页</a>}
        {circle ? <>
          <h1>多人围坐<br/>真人 + AI</h1>
          <p>{invited?'已收到房间邀请。登录后填写昵称即可加入，房间码会自动填好。':'登录后可创建房间、复制邀请链接，或输入伙伴的房间码加入。'}</p>
          <p>最多 6 位真人和 6 位 AI 同场对话。</p>
          <a href="#world=live">← 返回单人游戏</a>
        </> : <>
        <h1>
          围坐一圈，
          <br />
          从一句话开始。
        </h1>
        <p>
          走过十二个夜晚，听见不同的回应。
          <br />
          登录后可免费持续静听，也可选「API 静听」。
          <br />
          随时可以插话，看看谁会改变对你的印象。
        </p>
        <a href="#world=circle" className="pgMultiplayer">多人围坐 · 真人 + AI <ArrowRight size={18}/></a>
        </>}
      </div>
      <form
        className="cwPane"
        onSubmit={async (e) => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          lock(true)
          set('')
          try {
            await api(create ? 'register' : 'signin', data)
            location.reload()
          } catch (err) {
            set((err as Error).message)
            lock(false)
          }
        }}
      >
        <h2>{create ? '创建玩家账号' : circle ? (invited?'登录后加入房间':'登录进入多人围坐') : '登录游戏'}</h2>
        <label>
          用户名
          <input
            name="name"
            required
            autoComplete="username"
            minLength={2}
            maxLength={20}
            placeholder="2–20 个字符"
          />
        </label>
        <label>
          密码
          <input
            type="password"
            name="password"
            required
            autoComplete={create ? 'new-password' : 'current-password'}
            minLength={10}
            maxLength={128}
            placeholder="至少 10 位"
          />
        </label>
        <small>
          剧情选择和对话会保存在账号中。让成员接话时，角色设定和相关对话会发送给
          你选择的模型服务商。请只使用虚构信息。
        </small>
        {error && <p role="alert">{error}</p>}
        <button className="cwPrimary" disabled={busy}>
          {busy ? '请稍候…' : create ? '注册并开始' : '登录'} <ArrowRight size={16} />
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            toggle(!create)
            set('')
          }}
        >
          {create ? '已有账号？登录' : '第一次来？注册账号'}
        </button>
      </form>
    </main>
  )
}
export function Profile({
  player,
  w,
  saves,
  act,
  replay,
  go,
  busy,
}: {
  player: Player
  w: World
  saves: SaveInfo[]
  act: Action
  replay: (n: number) => void
  go: (s: string) => void
  busy: boolean
}) {
  const { story } = player
  const [err, set] = useState('')
  let meeting = 1
  return (
    <main className="cwPage pgProfile">
      <div className="cwHeading">
        <div>
          <small>我的　/　{new Date(player.created).toLocaleDateString()} 加入</small>
          <h1>{player.name}</h1>
        </div>
        <button
          className="cwPill"
          onClick={async () => {
            try {
              await api('signout')
              sessionStorage.removeItem('circle-draft')
              history.replaceState({}, '', location.pathname + location.search)
              location.reload()
            } catch (e) {
              set((e as Error).message)
            }
          }}
        >
          <LogOut size={15} />
          退出登录
        </button>
      </div>
      {err && <p role="alert">{err}</p>}
      <CircleList/>
      <div className="pgGrid">
        <div>
          <section className="cwPane">
            <h2>
              <Moon size={18} />
              忘忧十二夜
            </h2>
            <p>
              已选择 {story.path.length} / 12 夜 · {story.routes.length} 条路线
            </p>
            <div className="pgDots">
              {nights.map(([t], i) => (
                <i key={t} className={story.path[i] ? 'filled' : ''} />
              ))}
            </div>
            <button className="cwPrimary" onClick={() => go('story')}>
              {story.path ? '继续故事' : '开始第一夜'}
              <ArrowRight size={15} />
            </button>
            {story.path && (
              <details>
                <summary>查看我的选择</summary>
                {Array.from(story.path, (_, i) => (
                  <p key={i}>
                    第 {i + 1} 夜 · {scene(story.path, i)[0]}
                    <br />
                    {reply(story.path, i)[0]}
                  </p>
                ))}
              </details>
            )}
          </section>
          <section className="cwPane">
            <h2>历史存档 · {saves.length}</h2>
            {saves.map((x) => (
              <button
                className="pgSave"
                key={x.id}
                disabled={busy}
                aria-pressed={w.id === x.id}
                onClick={() => void act('get', { id: x.id })}
              >
                <b>
                  {x.id === w.id ? '● ' : ''}
                  {x.title}
                </b>
                <small>
                  {date(x.updated)} · {x.meetings} 次聚会 · {x.count} 条记录
                  {x.origin ? ' · 分支' : ''}
                </small>
              </button>
            ))}
            <button className="cwPill" onClick={() => go('settings')}>
              创建新世界
            </button>
          </section>
        </div>
        <section className="cwPane">
          <div className="cwRow">
            <h2>发展时间线</h2>
            <button className="cwPrimary" onClick={() => go('live')}>
              继续游戏
            </button>
          </div>
          <p>{w.title} · 点击记录回到当时的现场</p>
          {!w.log.length && <p>第一场聚会即将开始。发言后，这里会记录每一次变化。</p>}
          {w.log.map((e, i) => {
            if (e.kind === 'meet') meeting++
            return (
              <button key={e.id} className="pgBeat" onClick={() => replay(i + 1)}>
                <small>
                  第 {meeting} 次聚会　{e.sample ? '示例' : e.time ? date(e.time) : ''}　·　
                  {e.model && e.model + ' · '}
                  {e.kind === 'meet' ? '新话题' : nameOf(w, e.who) + ' → ' + audienceName(w,e.to,e.recipients)}
                </small>
                <span>{e.body}</span>
                {changesOf(e).map((c) => (
                  <span key={c.from+c.to}>
                    <Effect change={c} />
                    <small>
                      {nameOf(w,c.from)} 对 {nameOf(w,c.to)} 的印象 · {c.why}
                    </small>
                  </span>
                ))}
              </button>
            )
          })}
        </section>
      </div>
    </main>
  )
}
