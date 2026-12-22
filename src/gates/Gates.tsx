import { useEffect, useState } from 'react'
import {
  Orbit,
  Compass,
  Users,
  BookOpen,
  House,
  Waypoints,
  ArrowUpRight,
  Diamond,
  Sun,
  CarFront,
  Waves,
  RadioTower,
  Check,
} from 'lucide-react'
import { realms, paths } from './catalog'
import {
  fresh,
  options,
  cast,
  people,
  status,
  episode,
  secrets,
  ability,
  deed,
  type Game,
  type Person,
} from './engine'
import { Horizon } from './Horizon'
import './gates.css'
const key = 'gates.v1'
const tabs = ['世界之门', '序列途径', '同行者', '个人基地', '命运档案']
const icons = [Compass, Waypoints, Users, House, BookOpen]
function load() {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const s: Game = JSON.parse(raw)
      if (s.run) {
        const run = s.run
        if (typeof run.guest !== 'string')
          run.guest = (run.guest as Person).name
        if (!s.worlds[run.id].people.some((p) => p.name === run.guest))
          throw Error()
        const [first, second] = cast(s, run.id)
        run.partner ??= second.name
        run.request ??= first.story[4]
      }
      options(s, 0)
      if (
        s.worlds.length !== realms.length ||
        !s.worlds.every((w) => w.people.every((p) => p.mem && p.story)) ||
        !s.log
      )
        throw Error()
      return { s, error: '' }
    }
    return { s: fresh(), error: '' }
  } catch {
    return { s: fresh(), error: '无法读取记录，原存档已保留。本次仅临时游玩。' }
  }
}
export default function Gates() {
  const [boot] = useState(load),
    [s, set] = useState(boot.s),
    [error, warn] = useState(boot.error)
  const [tab, show] = useState(0),
    [world, choose] = useState(s.run?.id ?? 0),
    [path, pick] = useState(Math.max(0, s.path)),
    [focus, inspect] = useState(''),
    [name, rename] = useState(s.name)
  const i = s.run?.id ?? world,
    w = s.worlds[i],
    r = realms[i],
    e = episode(s, i),
    run = s.run,
    [a, b] = cast(s, i)
  const known = people(s).filter((p) => p.met),
    p = known.find((q) => q.name === focus) ?? known[0]
  const actions = options(s, i)
  const go = (t: number) => {
    show(t)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    document.title = '万界中枢 · 人间模拟器'
  }, [])
  function save(next: Game) {
    set(next)
    if (boot.error) return
    try {
      localStorage.setItem(key, JSON.stringify(next))
      warn('')
    } catch {
      warn('写入失败，离开页面将丢失本次进度。')
    }
  }
  function act(id: string) {
    const next = structuredClone(s),
      op = options(next, i).find((o) => o.id === id)
    if (!op || op.blocked) return
    if (id.startsWith('path')) next.name = name.trim() || '远行者'
    op.apply()
    save(next)
    if (
      id.startsWith('path') ||
      id === 'enter' ||
      id === 'retreat' ||
      (!next.run && run)
    )
      go(0)
  }
  function button(id: string, primary = false) {
    const op = actions.find((o) => o.id === id)
    return op ? (
      <button
        key={id}
        className={'gtAction ' + (primary ? 'gtGold' : '')}
        disabled={!!op.blocked}
        onClick={() => act(id)}
      >
        <b>{op.label}</b>
        <small>{op.blocked || op.hint}</small>
      </button>
    ) : null
  }
  function worlds() {
    return (
      <div className="gtRealms">
        {realms.map((item, j) => {
          const Icon = [Sun, Waves, RadioTower][j]
          return (
            <button key={j} aria-pressed={j === i} onClick={() => choose(j)}>
              <Icon />
              <span>
                {item.name}
                <small>
                  {s.worlds[j].chapter >= item.episodes.length
                    ? '后日谈'
                    : episode(s, j)[0]}
                </small>
              </span>
            </button>
          )
        })}
      </div>
    )
  }
  function card(q: Person) {
    return (
      <button
        className="gtFace"
        key={q.name}
        onClick={() => {
          inspect(q.name)
          go(2)
        }}
        aria-pressed={tab === 2 && p === q}
      >
        <strong>{q.name.slice(0, 1)}</strong>
        <span>
          {q.name}
          {s.party === q.name ? ' · 同行' : ''}
          <small>
            {!q.alive
              ? '已故'
              : q.rank === 10
                ? q.story[2]
                : paths[q.path][10 - q.rank]}
            　信任 {q.trust}
          </small>
        </span>
      </button>
    )
  }
  const local = (
    <div className="gtStats">
      <span>
        {r.supply} {w.stock}
      </span>
      <span>
        {r.risk} {w.condition}/{6 + w.upgrade * 2}
      </span>
      <span>改造 {w.upgrade}/2</span>
    </div>
  )
  return (
    <div className={'gt gt' + i}>
      <div className="gtWrap">
        <div className="gtTop">
          <b>
            <Orbit /> 万界中枢
          </b>
          <span>第 {s.day} 日</span>
          <a href="/">
            忘忧十二夜 <ArrowUpRight size={15} />
          </a>
        </div>
        <div className="gtNav">
          {tabs.map((t, j) => {
            const Icon = icons[j]
            return (
              <button key={t} aria-pressed={tab === j} onClick={() => go(j)}>
                <Icon size={18} />
                {j === 0 && run ? '当前副本' : t}
              </button>
            )
          })}
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="gtStats">
          <b>
            {s.name}　
            {s.path < 0
              ? '未觉醒'
              : paths[s.path][10 - s.rank] + ' · 序列 ' + s.rank}
          </b>
          <span>
            <Diamond size={14} /> {s.coins} 界币
          </span>
          <span>健康 {s.hp}/6</span>
          <span>食物 {s.food}</span>
          <span>饮水 {s.water}</span>
          <span>失控 {s.strain}/5</span>
          {s.party && <span>同行 · {s.party}</span>}
        </div>
        {tab === 0 && (
          <>
            {!run && s.log[0] && (
              <blockquote role="status">
                {s.log[0]}{' '}
                {actions.some((op) => op.id === 'rise' && !op.blocked) && (
                  <button className="gtLink" onClick={() => go(1)}>
                    前往晋升 ↗
                  </button>
                )}
              </blockquote>
            )}
            <div className="gtHero">
              <Horizon id={i} />
              <div>
                <em>
                  {r.code}　 /　当地第 {w.day} 日　 ×{r.rate}
                </em>
                <h1>{run ? e[0] : r.name}</h1>
                <p>{run ? e[1] : r.intro}</p>
                {i===0 && <a className="gtDrive" href="#road"><CarFront size={22}/> 进入实景公路 <ArrowUpRight size={17}/></a>}
                {i===0 && <a className="gtDrive" href="#road=g17">北境走廊 · 4.16 km <ArrowUpRight size={17}/></a>}
                {!run && (
                  <button
                    className="gtStart"
                    onClick={() =>
                      s.path < 0 ? go(1) : s.hp < 2 ? go(3) : act('enter')
                    }
                  >
                    {s.path < 0
                      ? '选择途径，启程'
                      : s.hp < 2
                        ? '回基地休整'
                        : '进入副本'}{' '}
                    <ArrowUpRight size={18} />
                  </button>
                )}
              </div>
            </div>
            {!run && worlds()}
            <div className="gtGrid">
              <section>
                {run ? (
                  <>
                    <em>
                      行动 {run.step + 1} / 3　·　{r.name}
                    </em>
                    <h2>{[a.name + '的请求', e[2], '最后的决定'][run.step]}</h2>
                    {run.step === 0 && (
                      <p>
                        {a.story[3]} 眼下最要紧的事是{run.request}。
                      </p>
                    )}
                    {run.step === 1 && (
                      <p>
                        {run.help ? a.name + '为你指出了捷径。' : a.mem[0]}　
                        {b.name}在路口等你。{b.story[3]}
                      </p>
                    )}
                    {run.step === 2 && (
                      <p>
                        {b.mem[0]}。你要为{r.base}留下什么？
                      </p>
                    )}
                    <div className="gtList">
                      {[
                        ['help', 'take', 'pass'],
                        ['drive', 'risk'],
                        ['share', 'sell'],
                      ][run.step].map((id, n) => button(id, n === 0))}
                    </div>
                    {run.greeting && <blockquote>{run.greeting}</blockquote>}
                    <h3>这次遇见的人</h3>
                    <div className="gtList">
                      {[a, b, w.people.find((q) => q.name === run.guest)!].map(
                        card,
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <em>
                      {w.chapter < r.episodes.length
                        ? '主线副本　' +
                          (w.chapter + 1) +
                          ' / ' +
                          r.episodes.length
                        : '后日谈　·　循环委托'}
                    </em>
                    <h2>{e[0]}</h2>
                    <p>{e[1]}</p>
                    <h3>目标　{e[2]}</h3>
                    {r.episodes.map((ep, j) => (
                      <div className="gtLine" key={j}>
                        {j < w.chapter ? (
                          <Check size={16} />
                        ) : (
                          String(j + 1).padStart(2, '0')
                        )}
                        　{ep[0]}{' '}
                        <small>
                          {j < w.chapter
                            ? ep[w.flags[j] ? 5 : 6]
                            : j === w.chapter
                              ? '当前'
                              : '未解锁'}
                        </small>
                      </div>
                    ))}
                  </>
                )}
              </section>
              <section>
                <em>
                  {r.base}　/　{status(s, i)}　声望 {w.standing}
                </em>
                {local}
                {run ? (
                  <>
                    <h3>自由行动 · 每项限一次</h3>
                    <div className="gtList">
                      {['skill', 'aid', 'secret', 'trade', 'local'].map((id) =>
                        button(id),
                      )}
                    </div>
                    {run.skill && <p>已施展{paths[s.path][11]}。</p>}
                    {run.secret && (
                      <blockquote>
                        {secrets[i][w.chapter % secrets[i].length]}
                      </blockquote>
                    )}
                    {run.aid && <p>{s.party}送来了补给。</p>}
                    {run.rest && <p>旅客已收下路费。</p>}
                    {button('retreat')}
                  </>
                ) : (
                  <>
                    {w.last > 0 && (
                      <p>
                        距上次通关已过 {w.day - w.last} 日。
                        {w.flags[0] ? '当地人维护着捷径，通行损耗 −1。' : ''}
                        {w.standing < 0 ? '封锁中，通行多耗 1 份补给。' : ''}
                      </p>
                    )}
                    <h3>中枢近况</h3>
                    {s.log.length ? (
                      s.log.slice(0, 3).map((line, j) => <p key={j}>{line}</p>)
                    ) : (
                      <p>
                        选定一条途径，带着同一份记忆和行囊穿行三界。离开后，故人仍会继续他们的生活。
                      </p>
                    )}
                    <button className="gtLink" onClick={() => go(3)}>
                      前往基地补给 ↗
                    </button>
                  </>
                )}
              </section>
            </div>
          </>
        )}
        {tab === 1 && (
          <>
            <section>
              {s.path < 0 ? (
                <>
                  <h2>留下你的名字</h2>
                  <input
                    aria-label="姓名"
                    maxLength={12}
                    value={name}
                    onChange={(ev) => rename(ev.target.value)}
                  />
                  <p>
                    途径一旦觉醒就会固定。每次晋升都需要新的经历，每三次晋升提升一次能力效果。
                  </p>
                </>
              ) : (
                <>
                  <em>
                    当前途径　{paths[s.path][0]}　/　序列 {s.rank}
                  </em>
                  <h2>{paths[s.path][10 - s.rank]}</h2>
                  <p>
                    {ability(s)}。失控达到 5
                    后，需回基地休整或晋升才能再次使用。
                  </p>
                  {s.rank === 0
                    ? '已登神'
                    : run
                      ? '返回中枢后可晋升'
                      : button('rise', true)}
                  {actions.find((o) => o.id === 'rise')?.blocked && (
                    <p>{actions.find((o) => o.id === 'rise')?.hint}</p>
                  )}
                </>
              )}
            </section>
            <div className="gtGrid">
              <section>
                <h2>二十二条途径</h2>
                <div className="gtPaths">
                  {paths.map((q, j) => (
                    <button
                      key={j}
                      aria-pressed={path === j}
                      onClick={() => pick(j)}
                    >
                      {q[0]}
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <em>{paths[path][0]}途径</em>
                <h2>{paths[path][1]}</h2>
                <p>{ability({ ...s, path, rank: 9 })}</p>
                <p>
                  序列 8 起，每次晋升还需在同一副本施展能力并
                  {deed({ ...s, path })}。
                </p>
                {s.path < 0 && (
                  <button
                    className="gtStart"
                    onClick={() => act('path' + path)}
                  >
                    觉醒{paths[path][0]}途径 <ArrowUpRight size={16} />
                  </button>
                )}
                {paths[path].slice(1, 11).map((title, j) => (
                  <div key={j} className="gtLine">
                    序列 {9 - j}　{title}
                    {s.path === path && s.rank === 9 - j && <small>当前</small>}
                  </div>
                ))}
              </section>
            </div>
          </>
        )}
        {tab === 2 &&
          (p ? (
            <div className="gtGrid">
              <section>
                <h2>相遇 · {known.length}</h2>
                <div className="gtList">{known.map(card)}</div>
              </section>
              <section className="gtProfile">
                <em>
                  {realms[p.origin].name}　/　{p.story[2]}　{p.age} 岁
                </em>
                <h2>{p.name}</h2>
                <p>{p.story[3]}</p>
                <h3>
                  {!p.alive
                    ? '已故'
                    : p.rank === 10
                      ? '原住民'
                      : (s.party === p.name ? '穿行者' : '觉醒者') +
                        ' · 序列 ' +
                        p.rank +
                        ' ' +
                        paths[p.path][10 - p.rank]}
                </h3>
                <p>
                  信任 {p.trust}　好感 {p.affection}　人情 {p.debt}
                </p>
                <p>
                  {!p.alive
                    ? '人生已落幕'
                    : p.goal === 3
                      ? '已实现心愿'
                      : '心愿 · ' + p.story[p.goal + 4]}
                </p>
                {run ? (
                  <p>回中枢后可邀请信任你的觉醒者。</p>
                ) : (
                  <div className="gtList">
                    {button(
                      p.name === s.party ? 'leave' : 'join' + p.name,
                      true,
                    )}
                    {button('letter' + p.name)}
                    {button('favor' + p.name)}
                  </div>
                )}
                <h3>个人记忆</h3>
                {p.mem.map((line, j) => (
                  <p key={j}>{line}</p>
                ))}
              </section>
            </div>
          ) : (
            <section>
              <h2>还未相遇</h2>
              <p>进入副本后，这里会留下每个故人的经历。</p>
            </section>
          ))}
        {tab === 3 &&
          (run ? (
            <section>
              <h2>远行中</h2>
              <p>完成任务或撤离后才能使用基地。</p>
              <button className="gtLink" onClick={() => go(0)}>
                返回副本 ↗
              </button>
            </section>
          ) : (
            <>
              <section>
                <em>个人空间　/　等级 {s.home + 1}</em>
                <h2>行囊与市场</h2>
                <div className="gtList">
                  {['rest', 'buy', 'base'].map((id) => button(id))}
                </div>
              </section>
              {worlds()}
              <section>
                <h2>{i === 0 ? '面包车' : r.base}</h2>
                {local}
                <div className="gtList">
                  {['stock', 'repair', 'upgrade'].map((id) => button(id))}
                </div>
              </section>
            </>
          ))}
        {tab === 4 && (
          <>
            {!run && worlds()}
            <div className="gtGrid">
              {[w.history, s.log].map((rows, j) => (
                <section key={j}>
                  <h2>{j ? '我的旅途' : r.name + ' · 大事记'}</h2>
                  {!rows.length && <p>尚无记录</p>}
                  {rows.map((line, k) => (
                    <p key={k}>{line}</p>
                  ))}
                </section>
              ))}
            </div>
          </>
        )}
        <div className="gtFoot">
          进度自动保存在此浏览器　·　<a href="/#life=home">人间故事</a>　
          <a href="/#world=live">团体现场</a>　<a href="/#reader">原著研读</a>
        </div>
      </div>
    </div>
  )
}
