import { useRef, useState, useEffect } from 'react'
import {
  X,
  LockKeyhole,
  CornerUpRight,
  Navigation,
  Route,
  Zap,
  Compass,
  Map,
  UserRound,
  History,
  Clipboard,
  Radio,
  HelpCircle,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Milestone,
  GitBranch,
  CirclePause,
  Check,
  CheckCircle2,
  Layers,
  Backpack,
  Users,
  Plus,
  PlusCircle,
  Save,
  ScrollText,
  Send,
  LoaderCircle,
  Sparkles,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { paths, realms } from '../catalog'
import type { Session, Panel } from './session'
import { request } from './commands'
import type { Action } from './types'
type Props = { g: Session }
export const panels: [Panel, string, LucideIcon, string][] = [
  ['map', '公路地图', Map, 'M'],
  ['people', '穿行者', Users, 'P'],
  ['book', '世界线', History, 'B'],
  ['deck', '行动牌', Layers, 'F'],
  ['commands', '自由行动', Radio, '↵'],
  ['guide', '操作', HelpCircle, 'H'],
]
const names = ['沙暴生存', '限时救援', '冰面探索', '热井经营', '阵营冲突']
const positions = [
  [53, 108],
  [166, 61],
  [293, 118],
  [418, 55],
  [548, 89],
]
function Highway({ g }: Props) {
  const { j } = g,
    points =
      'M-5 143 C14 127 44 132 53 108 S50 37 94 43 S125 93 166 61 S241 12 251 57 S252 127 293 118 S321 37 365 64 S388 95 418 55 S464 8 486 44 S527 110 548 89 L608 46'
  return (
    <div className="rdHighway">
      <svg viewBox="0 0 600 168" aria-hidden="true">
        <defs>
          <pattern id="rGrid" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M30 0H0V30" fill="none" stroke="#977448" opacity=".3" />
          </pattern>
          <pattern id="rMountain" width="33" height="17" patternUnits="userSpaceOnUse">
            <path
              d="M0 12L9 2 17 12 M19 16L25 6 32 16"
              fill="none"
              stroke="#916843"
              opacity=".4"
              strokeWidth="1.4"
            />
          </pattern>
        </defs>
        <rect width="600" height="168" fill="#f2dfb8" />
        <path fill="#b7caaa" d="M325 0L600 0V168H397Q321 135 374 108T325 0" />
        <path
          fill="url(#rMountain)"
          d="M0 0H260L220 27 70 30 42 77 0 66ZM110 168L170 109 270 148 455 101 600 138V168Z"
        />
        <path stroke="#80b2b7" strokeWidth="24" d="M280 -12 Q242 6 284 57 T250 180" fill="none" />
        <rect width="600" height="168" fill="url(#rGrid)" />
        <path d={points} fill="none" stroke="#fff9e7" strokeWidth="12" />
        <path d={points} fill="none" stroke="#775538" strokeWidth="5" />
        <path d={points} fill="none" stroke="#fff3bb" strokeWidth="1.5" strokeDasharray="7 5" />
        <g fill="#6d603c" fontSize="13" fontWeight="700">
          <text x="18" y="21">
            G-17
          </text>
          <text x="295" y="20">
            冰河
          </text>
          <text x="548" y="147">
            北岸
          </text>
        </g>
      </svg>
      {positions.map(([x, y], i) => {
        const a = j.sites[i]
        return (
          <button
            key={i}
            disabled={!a.unlocked}
            style={{ left: x / 6 + '%', top: y / 1.68 + '%' }}
            title={a.name}
            aria-label={'前往' + a.name}
            aria-current={g.s.site === i}
            onClick={() => (g.s.site === i && !j.inHub ? g.open('') : g.change(() => j.travel(i)))}
          >
            {a.cleared ? <Check size={16} /> : i + 1}
          </button>
        )
      })}
    </div>
  )
}
function RouteMap({ g }: Props) {
  const { j, s } = g
  return (
    <>
      <a className="rdLongDrive" href="#road=g17">驶入北境走廊　·　4.16 公里自由驾驶 ↗</a>
      <div className="rdGoal">
        <Compass />{' '}
        <div>
          <b>{j.inHub ? '万界中枢' : j.sites[s.site].name}</b>
          <p>{j.goal}</p>
        </div>
      </div>
      <div className="rdDays">
        {realms.map((v, i) => (
          <span key={i}>
            {v.name} 第 {j.days[i]} 日 <b>×{v.rate}</b>
          </span>
        ))}
      </div>
      {j.inHub && <p className="rdHint">{s.log.at(-1)}</p>}
      {!j.inHub && <Highway g={g} />}
      <div className="rdRoute">
        {j.sites.map((a, i) => (
          <button
            key={i}
            disabled={!a.unlocked}
            aria-current={i === s.site}
            onClick={() => {
              if (i === s.site && !j.inHub) g.open('')
              else g.change(() => j.travel(i), '', '已抵达 · ' + a.name)
            }}
          >
            <i>{a.cleared ? <Check /> : a.unlocked ? <Navigation /> : <LockKeyhole />}</i>
            <span>
              <b>
                0{i + 1}　{a.name}
              </b>{' '}
              · {names[i]}
              <small>{a.unlocked ? a.hint : '完成前一段旅途后开放'}</small>
            </span>
            {i === s.site && <strong>{j.inHub ? '重返' : '当前位置'}</strong>}
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
      <div className="rdList">
        {!j.inHub && (
          <button onClick={() => g.change(() => j.goHub(), 'map')}>
            <Undo2 />
            <span>
              撤回中枢
              <small>
                {s.cleared ? '保留现场，稍后可重返。' : '未完成的生存任务不发奖励，物资消耗保留。'}
              </small>
            </span>
          </button>
        )}
        {j.actions
          .filter((a) => a.group === 'hub')
          .map((a) => (
            <button key={a.id} disabled={!!a.blocked} onClick={() => g.change(() => j.act(a.id), 'map')}>
              <Milestone />
              <span>
                {a.label}
                <small>{[a.hint, a.blocked].filter(Boolean).join(' · ')}</small>
              </span>
            </button>
          ))}
      </div>
      <a className="rdLink" href="#gates">
        返回万界中枢 · 原版入口 <CornerUpRight size={16} />
      </a>
    </>
  )
}
function People({ g }: Props) {
  const { j, s } = g
  const [name, setName] = useState(''),
    [path, setPath] = useState(0),
    [creating, create] = useState(false)
  return (
    <>
      <div className="rdGoal">
        <UserRound />
        <div>
          <b>
            {s.name}　{paths[s.path][10 - s.rank]} · 序列 {s.rank}
          </b>
          <p>
            {paths[s.path][0]}途径　{j.hero.coins} 界币　失控 {s.strain}/5
          </p>
        </div>
      </div>
      <h3>
        <Backpack /> 随身物资
      </h3>
      <div className="rdDays">
        {s.bag.length ? s.bag.map((item, i) => <span key={i}>{item}</span>) : '背包为空'}
      </div>
      <h3>
        <Users /> 同一条世界线
      </h3>
      <div className="rdList">
        {j.heroes.map((h) => (
          <button
            key={h.id}
            disabled={h.id === j.hero.id}
            onClick={() => g.change(() => j.switchHero(h.id), '', '已接管 · ' + h.name)}
          >
            <UserRound />
            <span>
              {h.name} · {paths[h.path][10 - h.rank]}
              <small>
                {h.id === j.hero.id ? '当前角色' : '接管角色'} · {h.place} · {h.quests} 件事迹
              </small>
            </span>
          </button>
        ))}
        <button onClick={() => create(!creating)}>
          <PlusCircle /> 创建穿行者
        </button>
      </div>
      {creating && (
        <div className="rdCreate">
          <input
            placeholder="穿行者姓名"
            aria-label="穿行者姓名"
            value={name}
            maxLength={18}
            onChange={(e) => setName(e.target.value)}
          />
          <select value={path} aria-label="序列途径" onChange={(e) => setPath(+e.target.value)}>
            {paths.map((p, i) => (
              <option key={p[0]} value={i}>
                {p[0]} · {p[1]} · {p[11]}
              </option>
            ))}
          </select>
          <p>加入当前世界后，原角色将自主生活和穿行。独立世界从第一天开始。</p>
          <div className="rdLine">
            {(['shared', 'new'] as const).map((m, i) => (
              <button
                className="rdAccent"
                key={m}
                disabled={!name.trim()}
                onClick={() => g.change(() => j.create(name, path, m), '', '穿行者 · ' + name)}
              >
                {i ? '新开独立世界' : '加入当前世界'}
              </button>
            ))}
          </div>
        </div>
      )}
      <h3>
        <ScrollText /> 旅途见闻
      </h3>
      <ul className="rdLog">
        {[...new Set([...s.log.slice().reverse(), ...j.hero.history])].map((v, i) => (
          <li key={i}>{v}</li>
        ))}
      </ul>
    </>
  )
}
function Book({ g }: Props) {
  const { j } = g
  return (
    <>
      <div className="rdLine">
        <button className="rdAccent" onClick={() => g.savePoint()}>
          <Save size={18} /> 保存此刻
        </button>
        <span>存档保存在当前浏览器</span>
      </div>
      <h3>
        <Route /> 世界线
      </h3>
      <div className="rdList">
        {j.lines.map((l) => (
          <button
            key={l.id}
            disabled={l.id === j.lineId}
            onClick={() => g.change(() => j.switchLine(l.id), '', '已切换世界线')}
          >
            <GitBranch />
            <span>
              {l.label}
              <small>
                {j.lineId === l.id ? '当前 · ' : ''}
                {new Date(l.date).toLocaleString()}
              </small>
            </span>
          </button>
        ))}
      </div>
      <h3>
        <Users /> 角色传承
      </h3>
      <div className="rdList">
        {j.legacyAvailable && (
          <button onClick={() => g.change(() => j.create('', 0, 'legacy'), '', '已接续旧档')}>
            <History /> 继续原世界<small>从旧档复制进度</small>
          </button>
        )}
        <button onClick={() => g.change(() => j.create('', 0, 'inherit'), '', '已创建新世界线')}>
          <Plus />
          <span>
            以{j.legacyAvailable ? '旧' : '当前'}角色开启新世界线
            <small>继承职业、序列和能力，重新经历首关</small>
          </span>
        </button>
      </div>
      <h3>
        <History /> 从历史节点开辟分支
      </h3>
      <p>保留原世界线，从所选时刻开始另一段旅程。</p>
      <div className="rdLog">
        {j.nodes.map((n) => (
          <button key={n.id} onClick={() => g.change(() => j.fork(n.id), '', '已进入平行世界线')}>
            <span>
              {n.label}
              <small>
                {new Date(n.date).toLocaleString()} · {n.auto ? '自动' : '手动'}
              </small>
            </span>
            <strong>
              分支 <GitBranch size={16} />
            </strong>
          </button>
        ))}
      </div>
    </>
  )
}
export function Queue({ g, plan = false }: Props & { plan?: boolean }) {
  const queue = plan ? g.preview : g.s.queue
  const change = (i: number, delta: number) => {
    const [item] = queue.splice(i, 1)
    if (delta) queue.splice(i + delta, 0, item)
    g.invalid()
  }
  return (
    <div className="rdQueue">
      {queue.map((a, i) => (
        <div key={i}>
          <span>
            {i + 1}　{a.label || a.id}
          </span>
          <button aria-label="上移" disabled={i === 0} onClick={() => change(i, -1)}>
            <ChevronUp />
          </button>
          <button aria-label="下移" disabled={i === queue.length - 1} onClick={() => change(i, 1)}>
            <ChevronDown />
          </button>
          <button aria-label="删除动作" onClick={() => change(i, 0)}>
            <X />
          </button>
        </div>
      ))}
    </div>
  )
}
type Choice = { id: string; label: string; enabled?: boolean }
function Assistant({ g }: Props) {
  const [accounts, list] = useState<Choice[]>([]),
    [models, save] = useState<Choice[]>([]),
    [info, tell] = useState('')
  const ctrl = useRef<AbortController | null>(null)
  useEffect(() => () => ctrl.current?.abort(), [])
  async function connect(id?: string) {
    ctrl.current?.abort()
    const { signal } = (ctrl.current = new AbortController())
    tell('检查本机授权…')
    try {
      const status = await request<{ accounts: Choice[] }>('status', {}, signal)
      const a = status.accounts.filter((c) => c.enabled)
      list(a)
      if (!a.length) {
        tell('请先在本机团体现场授权自己的账号。')
        return
      }
      g.account = id || a[0].id
      const { models } = await request<{ models: Choice[] }>('models', { account: g.account }, signal)
      save(models)
      g.model = models[0]?.id || ''
      tell('')
    } catch {
      if (!signal.aborted) tell('未能连接本机授权服务，可继续本地游玩。')
    }
  }
  return (
    <details className="rdAI">
      <summary>可选 · AI 协作</summary>
      <p>仅在选择 AI 推演时发送指令、地点和可用动作。模型提出方案，实际效果由现场规则决定。</p>
      {!accounts.length ? (
        <button type="button" onClick={() => void connect()}>
          连接已授权账号
        </button>
      ) : (
        <div className="rdLine">
          <select aria-label="账号" value={g.account} onChange={(e) => void connect(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <select
            aria-label="模型"
            value={g.model}
            onChange={(e) => {
              g.model = e.target.value
              g.invalid()
            }}
          >
            {models.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
      )}
      {info && (
        <p>
          {info}{' '}
          <a href="/#world=settings" target="_blank" rel="noreferrer">
            打开授权设置
          </a>
        </p>
      )}
      <button
        disabled={!g.draft.trim() || !g.model || g.busy || !!info}
        type="button"
        onClick={() => void g.command(true)}
      >
        <Sparkles size={16} /> AI 推演
      </button>
    </details>
  )
}
function Command({ g }: Props) {
  const menu = g.menu,
    blocked = g.preview.some((a) => a.id !== 'move' && !menu.some((c) => c.id === a.id))
  return (
    <>
      <form
        className="rdCreate"
        onSubmit={(e) => {
          e.preventDefault()
          void g.command()
        }}
      >
        <textarea
          rows={2}
          autoFocus
          aria-label="输入行动"
          placeholder="例如：走到维修间，然后包扎"
          maxLength={280}
          value={g.draft}
          onChange={(e) => {
            g.abort()
            g.draft = e.target.value
            g.invalid()
          }}
        />
        <div className="rdLine">
          <button className="rdAccent" disabled={!g.draft.trim() || g.busy}>
            <Send size={16} /> 本地解析
          </button>
          <small>拾取、打招呼等简单行动直接执行</small>
        </div>
        <Assistant g={g} />
      </form>
      {g.busy && (
        <button
          onClick={() => {
            g.abort()
            g.invalid()
          }}
        >
          <LoaderCircle /> 正在推演 · 取消
        </button>
      )}
      {g.comment && <p className="rdHint">{g.comment}</p>}
      {!!g.preview.length && (
        <>
          <h3>行动预览</h3>
          <Queue g={g} plan />
          <p>
            {[
              ...new Set(
                g.preview
                  .map((a) => {
                    const c = menu.find((c) => c.id === a.id)
                    return c?.disabled || c?.hint
                  })
                  .filter(Boolean),
              ),
            ].join(' · ')}
          </p>
          <button className="rdAccent" disabled={blocked || g.busy} onClick={() => g.accept()}>
            <CheckCircle2 size={17} />
            {g.s.paused ? '加入战术队列' : '确认执行'}
          </button>
        </>
      )}
      <h3>
        <Plus /> 手动添加步骤
      </h3>
      <div className="rdDays">
        {menu.map((c) => (
          <button
            key={c.id}
            title={c.hint}
            onClick={() => {
              g.preview.push({ id: c.id, label: c.label })
              g.invalid()
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
    </>
  )
}
function Deck({ g }: Props) {
  return (
    <>
      <div className="rdGoal">
        <Zap />
        <div>
          <b>
            {paths[g.s.path][0]}途径　灵性 {Math.ceil(g.s.spirit)} / 100
          </b>
          <p>
            {g.s.paused ? '点选动作排入队列，恢复时间后依次执行。' : '选择后直接操作，重大行动会先显示预览。'}
          </p>
        </div>
      </div>
      {g.s.paused && <Queue g={g} />}
      <div className="rdList rdCards">
        {g.menu.map((c) => {
          const magic = ['skill', 'burst'].includes(c.id),
            basic = ['ride', 'cruise', 'dodge', 'fire', 'cover'].includes(c.id)
          const Icon = magic ? Sparkles : basic ? Compass : c.id.startsWith('world:') ? Milestone : Backpack
          return (
            <button
              key={c.id}
              data-type={magic ? 'magic' : basic ? 'base' : 'local'}
              disabled={!!c.disabled && !g.s.paused}
              onClick={() => g.choose(c)}
            >
              <span>
                <i>
                  <Icon />
                  {magic
                    ? '常驻能力'
                    : basic
                      ? '基础行动'
                      : c.id.startsWith('world:')
                        ? '现场事件'
                        : '环境与物品'}
                </i>
                {c.label}
                <small>{c.disabled || c.hint}</small>
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
function Help({ g }: Props) {
  return (
    <>
      <p>沙暴到来前，向北驶过 170 米的风区边界，或下车走进加油站维修间。风停时活着就能通关。</p>
      <dl>
        {[
          ['W A S D / 方向键', '手动驾驶或步行，松开油门自然减速'],
          ['R / X / E', '巡航、刹车、上车或停车下车'],
          ['空格 / 1 2 3', '战术暂停或继续，切换 1、2、4 倍速'],
          ['左键 / J', '手动攻击，瞄准附近可见目标'],
          ['右键 / 轻触地面', '步行到目标位置，暂停时编排移动'],
          ['Shift / Q / F', '闪避、常驻能力、查看行动牌'],
          ['Enter / K', '自由输入、手动存档'],
          ['M / P / B', '地图与中枢、穿行者、世界线'],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p>手机按住左下摇杆移动，轻触场景或下方卡牌互动。转成横屏能看到更多路况。</p>
      <p>世界与角色只在本机浏览器保存。原版记录独立保留。</p>
      {g.fallback && <p>当前设备未开启 WebGL，已使用俯视地图模式。</p>}
      <a href="#gates" className="rdLink">
        回到原版万界中枢 <CornerUpRight size={15} />
      </a>
    </>
  )
}
export function Panels({ g }: Props) {
  if (!g.panel) return null
  const pages = { map: RouteMap, people: People, book: Book, commands: Command, deck: Deck, guide: Help }
  const Content = pages[g.panel]
  return (
    <div
      className="rdOverlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) g.open('')
      }}
    >
      <section
        className="rdPanel"
        role="dialog"
        aria-modal="true"
        aria-label={panels.find(([id]) => id === g.panel)?.[1]}
      >
        <header>
          <span>
            <Compass size={20} /> {g.j.inHub ? '万界中枢' : '穿行手册'}
          </span>
          {!g.j.inHub ? (
            <button aria-label="关闭" onClick={() => g.open('')}>
              <X />
            </button>
          ) : (
            <a href="#gates">原版入口 ↗</a>
          )}
        </header>
        <nav>
          {panels
            .filter(([id]) => !g.j.inHub || !['deck', 'commands'].includes(id))
            .map(([id, title, Icon]) => (
              <button key={id} aria-pressed={id === g.panel} onClick={() => g.open(id)}>
                <Icon size={17} />
                {title}
              </button>
            ))}
        </nav>
        <div className="rdScroll" key={g.panel}>
          {g.j.error && <p className="rdHint">{g.j.error}</p>}
          <Content g={g} />
        </div>
      </section>
    </div>
  )
}
