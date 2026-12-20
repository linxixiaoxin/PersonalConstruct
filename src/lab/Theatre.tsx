import { useState } from 'react'
import { Ballot, InviteVote } from './Ballot'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Eye,
  GitBranch,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  UsersRound,
} from 'lucide-react'
import { read, save } from '../model'
import { Face } from '../Views'
import type { Action } from '../world/shared'
import { catalog, libraryLink, stageLink } from './catalog'
import { continuation, stories, findStory } from './stories'
import type { Story } from './stories'
import { Print } from './Print'

type Props = {
  act?: Action
  prepare?: (id: string, question: string) => void
  goLive: () => void
  busy: boolean
  params: URLSearchParams
}
type Guess = { other?: number; who: number; certainty: number; why: string }
type Round = {
  listen: number
  index: number
  guess: Guess
  pal?: Guess
  revealed: boolean
  end: number
}
type Run = Round & { time: number; note: string }
type HistoryMap = Record<string, Run[]>
const blank = (): Guess => ({ who: -1, certainty: 65, why: '' })
const initial = (): Round => ({ listen: -1, index: -1, guess: blank(), revealed: false, end: -1 })
const runs = () => read<HistoryMap>('caseRuns2', {})
const draft = (s: Story) => read<Round>('caseGame2-' + s.id, initial())
const endings = (games: Run[]) => new Set(games.map((g) => g.index + '-' + g.end)).size
const games = [
  [
    'The Case of the Golden Idol',
    'https://store.steampowered.com/app/1677770/The_Case_of_the_Golden_Idol/',
    '找线索，再重建事件。这里要把观察和对动机的猜测分开，先写下推断再翻牌。',
  ],
  [
    'Overboard!',
    'https://www.inklestudios.com/overboard/',
    '同样的开场可以反复尝试。这里保留第一次的判断，再换一句话，比较后来由谁承担代价。',
  ],
  [
    'Dialect',
    'https://thornygames.com/pages/dialect',
    '共同体在游戏中创造并改变语言。现场手记可以追踪同一个词被谁接过，意义有没有悄悄变化。',
  ],
]
function Jump({ story }: { story: Story }) {
  return (
    <div className="labActions">
      {story.topics.map((t) => (
        <a className="labChip" key={t} href={libraryLink(t)}>
          {catalog[t].name}
          <ChevronRight size={12} />
        </a>
      ))}
    </div>
  )
}
function Lobby({live}:{live:boolean}) {
  const history = runs()
  const [filter, select] = useState('全部')
  const [spot, highlight] = useState(
    () => stories.find((c) => draft(c).listen >= 0 && draft(c).end < 0) ?? stories[0],
  )
  const played = stories.filter((c) => history[c.id]?.length)
  const list = stories.filter(
    (c) =>
      filter === '全部' ||
      (filter === '书中情境'
        ? c.source
        : filter === '原创场景'
          ? !c.source
          : history[c.id]?.length),
  )
  const shown = list.includes(spot) ? spot : list[0] || spot
  function cycle(delta: number) {
    highlight(list[(list.indexOf(shown) + delta + list.length) % list.length])
  }
  const guesses = played.map((c) => {
    const first = history[c.id].at(-1)!
    return { level: first.guess.certainty, match: first.guess.who === c.moves[first.index].first }
  })
  const same = guesses.filter((g) => g.match).length
  return (
    <div className="labPage">
      <div className="labTitle">
        <div>
          <small>观察　/　预测　/　尝试另一种说法</small>
          <h1>案例剧场</h1>
        </div>
        <a className="labLink" href="#world=library">
          <BookOpen size={16} />
          团体动力知识库 <ArrowRight size={15} />
        </a>
      </div>
      <div className="labHero" style={{ backgroundColor: spot.palette[0] }}>
        <Print c={spot} />
        {list.length > 1 && (
          <div className="labCycle">
            <button aria-label="上一个案例" onClick={() => cycle(-1)}>
              <ArrowLeft size={16} />
            </button>
            <span>
              {list.indexOf(shown) + 1} / {list.length}
            </span>
            <button aria-label="下一个案例" onClick={() => cycle(1)}>
              <ArrowRight size={16} />
            </button>
          </div>
        )}
        <div className="labCopy" aria-live="polite">
          <small>
            {spot.book}　·　{spot.chapter}
          </small>
          <h2>{spot.title}</h2>
          <p>{spot.premise}</p>
          <div className="labActions">
            <a className="labLaunch" href={stageLink(spot.id)}>
              <Play size={15} />
              {draft(spot).end >= 0
                ? '回看结局'
                : draft(spot).listen >= 0
                  ? '继续这一局'
                  : '进入故事'}
            </a>
            <span>约 3 分钟　·　单人或同屏双人</span>
          </div>
        </div>
      </div>
      <div className={live?'labTogether':''}>
        <InviteVote />
        {live&&<a className="voteLink labMulti" href={'/table.html#story='+spot.id}><span><UsersRound size={22}/></span><div><small>多人推演 · 2 至 6 人</small><b>每个人多听一句，判断会变吗？</b></div><ArrowRight size={17}/></a>}
      </div>
      <div className="labRoster">
        <div className="labTabs">
          {['全部', '书中情境', '原创场景', '已探索'].map((f, i) => (
            <button
              key={f}
              className={filter === f ? 'on' : ''}
              onClick={() => {
                select(f)
                const selected = stories.find(
                  (c) =>
                    i === 0 ||
                    (i === 1 && c.source) ||
                    (i === 2 && !c.source) ||
                    (i === 3 && history[c.id]?.length),
                )
                if (selected) highlight(selected)
              }}
            >
              {f}
              <small>
                {
                  [
                    stories.length,
                    stories.filter((c) => c.source).length,
                    stories.filter((c) => !c.source).length,
                    played.length,
                  ][i]
                }
              </small>
            </button>
          ))}
        </div>
        <small>原创分支练习 · 无需登录</small>
      </div>
      <div className="labCards">
        {list.map((c) => {
          const count = endings(history[c.id] || [])
          return (
            <a href={stageLink(c.id)} className="labStory" key={c.id}>
              <div>
                <Print c={c} />
                <span>{c.group}</span>
              </div>
              <section>
                <small>
                  {c.book}　/　{c.chapter}
                </small>
                <h3>{c.title}</h3>
                <p>{catalog[c.topics[0]].question}</p>
                <footer>
                  <span className="labPips">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <i key={i} className={i < count ? 'done' : ''} />
                    ))}
                  </span>
                  <small>{count} / 6 种走向</small>
                  <ArrowRight size={16} />
                </footer>
              </section>
            </a>
          )
        })}
        {!list.length && (
          <div>
            <p>完成一局后，这里会留下结局和判断。</p>
            <button className="cwPill" onClick={() => select('全部')}>
              查看所有故事
            </button>
          </div>
        )}
      </div>
      {played.length > 0 && (
        <section className="labLedger">
          <h2>我第一次怎样看人</h2>
          <p>
            在 {guesses.length} 个故事的首局里，你有 {same}{' '}
            次预判到了第一个接话的人。只统计首局，避免把记住剧情算作预测。
          </p>
          <div className="labBuckets">
            {[40, 65, 90].map((level) => {
              const batch = guesses.filter((g) => g.level === level),
                yes = batch.filter((g) => g.match).length
              return (
                <div key={level}>
                  <b>把握 {level}%</b>
                  <span>
                    <i style={{ width: (100 * yes) / (batch.length || 1) + '%' }} />
                  </span>
                  <small>{batch.length ? yes + ' / ' + batch.length + ' 次吻合' : '未选择'}</small>
                </div>
              )
            })}
          </div>
          <small>结果仅对应作者编写的分支，样本很少，不能评定识人能力。记录保存在此浏览器。</small>
        </section>
      )}
      <details className="labRefs">
        <summary>设计参考 · 三款观察与叙事游戏</summary>
        {games.map(([name, url, desc]) => (
          <p key={name}>
            <a href={url} target="_blank" rel="noreferrer">
              {name} ↗
            </a>
            　{desc}
          </p>
        ))}
      </details>
    </div>
  )
}
function OtherMind({ c, value, change }: { c: Story; value: Guess; change: (g: Guess) => void }) {
  return (
    <div className="labPredict mind">
      <h3>再猜一层，对方会选谁先接话？</h3>
      <div className="labActions">
        {c.roles.map(([name], i) => (
          <button
            key={name}
            aria-pressed={value.other === i}
            onClick={() => change({ ...value, other: value.other === i ? undefined : i })}
          >
            {name}
          </button>
        ))}
        <small>可跳过</small>
      </div>
    </div>
  )
}
function Prediction({ c, value, change }: { c: Story; value: Guess; change: (g: Guess) => void }) {
  return (
    <div className="labPredict">
      <h3>听见这句，谁会第一个接话？</h3>
      <div className="labActions">
        {c.roles.map(([name], i) => (
          <button
            key={name}
            aria-pressed={value.who === i}
            onClick={() => change({ ...value, who: i })}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="labActions">
        <small>我的把握</small>
        {[40, 65, 90].map((certainty) => (
          <button
            key={certainty}
            aria-pressed={value.certainty === certainty}
            onClick={() => change({ ...value, certainty })}
          >
            {certainty}%
          </button>
        ))}
      </div>
      <textarea
        aria-label="预测理由"
        maxLength={350}
        placeholder="可选 · 我注意到……所以猜……"
        value={value.why}
        onChange={(e) => change({ ...value, why: e.target.value })}
      />
    </div>
  )
}
function Comparison({ c, history }: { c: Story; history: Run[] }) {
  const [pos, set] = useState(1)
  const round = history[pos] || history[1]
  const previous = c.moves[round.index],
    finish = previous.ends[round.end]
  return (
    <section className="labPrior">
      <div className="cwRow">
        <h3>
          <GitBranch size={16} />
          另一条路
        </h3>
        <select aria-label="选择对比的旧结局" value={pos} onChange={(e) => set(+e.target.value)}>
          {history.slice(1).map((r, i) => (
            <option key={r.time} value={i + 1}>
              第 {history.length - 1 - i} 局 · {c.moves[r.index].ends[r.end][1]}
            </option>
          ))}
        </select>
      </div>
      <p>我说　{previous.line}</p>
      <p>
        {c.roles[previous.first][0]}　{previous.answer}
      </p>
      <p>我选择　{finish[0]}</p>
      <h3>{finish[1]}</h3>
      <p>{finish[2]}</p>
      <small>代价　{finish[3]}</small>
      {round.note && <p className="labPre">那时的我　{round.note}</p>}
    </section>
  )
}
function TableGame({ c, act, goLive, busy, prepare }: Props & { c: Story }) {
  const [state, set] = useState(() => draft(c))
  const [history, record] = useState(() => runs()[c.id] || [])
  const [handover, pass] = useState<0 | 1 | 2 | 3>(state.pal && !state.revealed ? 1 : 0)
  const [note, write] = useState(() => history[0]?.note || '')
  const [dual, two] = useState(false),
    [include, take] = useState(false)
  const [warn, fail] = useState(false)
  const [confirm, ask] = useState(false)
  const { listen, index, guess, pal, revealed, end } = state
  const m = c.moves[index],
    last = m?.ends[end]
  const name = (i: number) => c.roles[i]?.[0]
  const step = last ? 3 : revealed ? 2 : listen >= 0 ? 1 : 0
  const progress = ['听一个人', '选择与预测', '再走一步', '回望']
  function patch(d: Partial<Round>) {
    const next = { ...state, ...d }
    set(next)
    if (!save('caseGame2-' + c.id, next)) fail(true)
  }
  function top(target = '') {
    window.scrollTo(0, 0)
    if (target === '.labEnding' && !matchMedia('(max-width:760px)').matches) {
      requestAnimationFrame(() =>
        document.querySelector(target)?.scrollIntoView({ block: 'center' }),
      )
    } else if (target && matchMedia('(max-width:760px)').matches)
      requestAnimationFrame(() =>
        document.querySelector(target)?.scrollIntoView({ block: 'start' }),
      )
  }
  function listenTo(i: number) {
    patch({ listen: i })
    top('.labSecret')
  }
  function persist(h: Run[]) {
    record(h)
    if (!save('caseRuns2', { ...runs(), [c.id]: h })) fail(true)
  }
  function reset() {
    take(false)
    patch({ ...initial(), pal: undefined })
    write('')
    pass(0)
    ask(false)
    top()
  }
  function finish(end: number) {
    const next = { ...state, end }
    patch(next)
    persist([{ ...next, time: Date.now(), note: '' }, ...history])
    write('')
    top('.labEnding')
  }
  const result = (who: string, g: Guess) => (
    <div className="labResult">
      <b>
        {who}猜 {name(g.who)} · 把握 {g.certainty}%
      </b>
      <span>{g.who === m.first ? '与这条分支吻合' : '先接话的是' + name(m.first)}</span>
      {g.why && <p className="labPre">{g.why}</p>}
    </div>
  )
  const handoff = handover > 0 && !revealed
  if (handover === 3)
    return (
      <div className="labPass labPage">
        <UsersRound size={38} />
        <h2>先别交出屏幕</h2>
        <p>你比伙伴多听了一段旁白。伙伴只能看见公开对白和这句开场。</p>
        <blockquote>{m.line}</blockquote>
        <OtherMind c={c} value={guess} change={(g) => patch({ guess: g })} />
        <button
          className="cwPrimary"
          onClick={() => {
            pass(1)
            top()
          }}
        >
          收好预测，交给伙伴
        </button>
        <button
          onClick={() => {
            pass(0)
            patch({ pal: undefined })
          }}
        >
          返回单人模式
        </button>
      </div>
    )
  if (handover === 1)
    return (
      <div className="labPass">
        <UsersRound size={42} />
        <h2>请把屏幕交给伙伴</h2>
        <p>第一份预测已收好。伙伴只看公开对白和同一句开场，独立判断谁会回应。</p>
        <button className="cwPrimary" onClick={() => pass(2)}>
          我是伙伴，开始预测
        </button>
        <button
          onClick={() => {
            pass(0)
            patch({ pal: undefined })
          }}
        >
          返回单人模式
        </button>
      </div>
    )
  return (
    <div className="labPage">
      <div className="labTrail">
        <a href={stageLink()}>
          <ArrowLeft size={15} />
          全部案例
        </a>
        <ol>
          {progress.map((s, i) => (
            <li key={s} className={step === i ? 'active' : step > i ? 'past' : ''}>
              <i>{step > i ? <Check size={12} /> : i + 1}</i>
              {s}
            </li>
          ))}
        </ol>
        {act&&!handoff&&<a href={'/table.html#story='+c.id} className='labMultiEntry'><UsersRound size={15}/>联机</a>}
        <button onClick={() => ask(!confirm)}>
          <RotateCcw size={15} />
          重开
        </button>
      </div>
      {confirm && (
        <div className="labConfirm">
          本局尚未完成的选择会清空，已完成的结局保留。<button onClick={reset}>确认重开</button>
          <button onClick={() => ask(false)}>取消</button>
        </div>
      )}
      {warn && <p role="alert">存储空间不可用，本局记录可能无法在刷新后恢复。</p>}
      <div className="labStage">
        <section className="labScene">
          <div className="labBanner">
            <Print c={c} />
            <div>
              <small>
                {c.book}　/　{c.chapter}
              </small>
              <h1>{c.title}</h1>
            </div>
          </div>
          <div className="labSceneBody">
            <small>你的身份　{c.player}　·　原创推演</small>
            <p>{c.premise}</p>
            {c.roles.map(([name, role, line, need, guard, secret, , id], i) => (
              <div key={id} className="labWitness">
                <div className="labVoice">
                  <Face id={id} size={41} />
                  <div>
                    <b>{name}</b>　<small>{role}</small>
                    <p>{line}</p>
                  </div>
                  {listen < 0 ? (
                    <button
                      className="cwPill"
                      aria-label={'听' + name + '的旁白'}
                      onClick={() => listenTo(i)}
                    >
                      <Eye size={15} />
                      旁白
                    </button>
                  ) : (
                    !revealed && (
                      <span>
                        {i === listen && !handoff ? <Eye size={16} /> : <Lock size={13} />}
                      </span>
                    )
                  )}
                </div>
                {((!handoff && listen === i) || last) && (
                  <div className="labSecret">
                    <small>{listen === i ? '开场听过的旁白' : '散场后的旁白'}</small>
                    <p>{secret}</p>
                    {!last && (
                      <button className="labNextTalk" onClick={() => top('.labPlay')}>
                        选择回应 <ArrowRight size={14} />
                      </button>
                    )}
                    {last && (
                      <span>
                        想要　{need}
                        <br />
                        担心　{guard}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {last && (
              <div className="labEcho">
                <small>回到最初的回应　/　虚构的两种视角</small>
                <h2>同一句话，两个人的版本</h2>
                <blockquote>{m.answer}</blockquote>
                {[m.first, m.next].map((person, i) => (
                  <div className="labVoice" key={person}>
                    <Face id={c.roles[person][7]} size={37} />
                    <div>
                      <b>{name(person)}</b>　<small>{i ? '我听到的' : '我想说的'}</small>
                      <p>{m.echo[i]}</p>
                    </div>
                  </div>
                ))}
                <h3>怎么开口核对？</h3>
                <p>{m.echo[2]}</p>
                <button className="labPhoneLink" onClick={() => top('.labEnding')}>
                  回到结局 <ArrowRight size={14} />
                </button>
              </div>
            )}
            {!handoff && (
              <details className="labRefs">
                <summary>{c.source ? '故事出处 · 含原作情节' : '案例设计'}</summary>
                <p>{c.basis}</p>
                <a href={'/#atlas=nights&n=' + c.night} target="_blank" rel="noreferrer">
                  对读《忘忧十二夜》第 {c.night} 夜 ↗
                </a>
                　
                {c.source && (
                  <a href={c.source} target="_blank" rel="noreferrer">
                    核对原作 ↗
                  </a>
                )}
              </details>
            )}
          </div>
        </section>
        <section className="labPlay">
          {step === 0 && (
            <>
              <small>入场　/　你只有一次提前听见心声的机会</small>
              <h2>先听谁的旁白？</h2>
              <p>选一人看看公开发言背后藏着什么。其余两人的旁白要等到散场才揭开。</p>
              <div className="labListeners">
                {c.roles.map(([name, role, , , , , , id], i) => (
                  <button key={id} onClick={() => listenTo(i)}>
                    <Face id={id} size={56} />
                    <b>{name}</b>
                    <small>{role}</small>
                    <span>
                      听一听 <ArrowRight size={13} />
                    </span>
                  </button>
                ))}
              </div>
              <div className="labHint">
                <KeyRound size={18} />
                <p>试着把「{c.word}」分别放进三个人的处境。每个人会怎样理解它？</p>
              </div>
              <p>
                这是一局原创分支练习。换一种说法，可能让另一位成员先开口。可以单独玩，也可以在预测时邀请身边的伙伴。
              </p>
            </>
          )}
          {step === 1 && (
            <>
              <small>
                {handoff ? '伙伴视角 · 独立判断' : '你听过了' + name(listen) + '的旁白'}
              </small>
              {handoff ? (
                <>
                  <h2>这句话即将说出口</h2>
                  <blockquote>{m.line}</blockquote>
                </>
              ) : (
                <>
                  <h2>现在，你怎么接？</h2>
                  <div className="labOptions">
                    {c.moves.map((v, i) => (
                      <button
                        key={v.line}
                        aria-pressed={i === index}
                        onClick={() => patch({ index: i, guess: blank() })}
                      >
                        <i>{'ABC'[i]}</i>
                        <span>{v.line}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {m && (
                <>
                  <Prediction
                    c={c}
                    value={handoff ? pal! : guess}
                    change={(g) => patch(handoff ? { pal: g } : { guess: g })}
                  />
                  {handoff && pal && pal.who >= 0 && (
                    <OtherMind c={c} value={pal} change={(g) => patch({ pal: g })} />
                  )}
                  <div className="labActions">
                    <button
                      className="cwPrimary"
                      disabled={(handoff ? pal! : guess).who < 0}
                      onClick={() => {
                        patch({ revealed: true })
                        pass(0)
                        top('.labPlay')
                      }}
                    >
                      {handoff ? '揭开两份预测' : '说出这句话'}
                      <ArrowRight size={15} />
                    </button>
                    {!handoff && (
                      <button
                        disabled={guess.who < 0}
                        className="cwPill"
                        onClick={() => {
                          patch({ pal: blank() })
                          pass(3)
                          top()
                        }}
                      >
                        <UsersRound size={15} />
                        邀请伙伴盲猜
                      </button>
                    )}
                    {handoff && (
                      <button
                        onClick={() => {
                          pass(0)
                          patch({ pal: undefined })
                        }}
                      >
                        取消伙伴预测
                      </button>
                    )}
                  </div>
                </>
              )}
            </>
          )}
          {revealed && (
            <>
              <small>你说</small>
              <blockquote>{m.line}</blockquote>
              {[m.first, m.next].map((person, i) => (
                <div className="labVoice" key={person}>
                  <Face id={c.roles[person][7]} size={38} />
                  <div>
                    <b>{name(person)}</b>　<small>{i ? '随后' : '最先回应'}</small>
                    <p>{i ? m.reaction : m.answer}</p>
                  </div>
                </div>
              ))}
              {result('你', guess)}
              {pal && result('伙伴', pal)}
              {pal && (
                <div className="labMind">
                  <b>{guess.who === pal.who ? '你们选了同一个人' : '你们的判断分开了'}</b>
                  {guess.other !== undefined && (
                    <p>
                      你以为伙伴会选{name(guess.other)}，伙伴
                      {guess.other === pal.who ? '确实这样选了。' : '选的是' + name(pal.who) + '。'}
                    </p>
                  )}
                  {pal.other !== undefined && (
                    <p>
                      伙伴以为你会选{name(pal.other)}，你
                      {pal.other === guess.who
                        ? '确实这样选了。'
                        : '选的是' + name(guess.who) + '。'}
                    </p>
                  )}
                  <p>一人多听了一段旁白。先交换各自最看重的那个词，再聊这段旁白有没有改变判断。</p>
                </div>
              )}
              {!last ? (
                <>
                  <h2>最后一次介入</h2>
                  <div className="labOptions">
                    {m.ends.map(([line], i) => (
                      <button key={i} onClick={() => finish(i)}>
                        <i>{'AB'[i]}</i>
                        <span>{line}</span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </div>
                  <p>选择之后，看看谁得到了空间，谁承担了新的代价。</p>
                </>
              ) : (
                <>
                  <section className="labEnding">
                    <small>你选择　{last[0]}</small>
                    <h2>{last[1]}</h2>
                    <p>{last[2]}</p>
                    <b>留下的代价</b>
                    <p>{last[3]}</p>
                  </section>
                  <button className="labPhoneLink" onClick={() => top('.labEcho')}>
                    <Eye size={15} /> 看看两个人怎样理解同一句话
                  </button>
                  <div className="labActions">
                    <button className="cwPrimary" onClick={reset}>
                      <RotateCcw size={15} />
                      换句话重试
                    </button>
                    <button
                      className="cwPill"
                      onClick={() => {
                        take(false)
                        patch({ end: -1 })
                        top('.labPlay')
                      }}
                    >
                      退回最后一次选择
                    </button>
                    <small>已探索 {endings(history)} / 6 种走向</small>
                  </div>
                  {history.length > 1 && (
                    <Comparison c={c} history={history} key={history.length} />
                  )}
                  <h3>哪一步改变了局面？</h3>
                  <p>{m.under}</p>
                  <p>{c.thought}</p>
                  <Jump story={c} />
                  <div className="kbNote">
                    <h3>下一次，我想验证</h3>
                    <p>{c.probe}</p>
                    <textarea
                      aria-label="本局复盘"
                      value={note}
                      onChange={(e) => write(e.target.value)}
                      maxLength={600}
                      placeholder="你原先怎么理解？什么线索改变了判断？"
                    />
                    <button
                      className="cwPill"
                      onClick={() => persist([{ ...history[0], note }, ...history.slice(1)])}
                    >
                      {note && history[0]?.note === note ? '已保存' : '保存复盘'}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          {!handoff && act && (
            <details className="labContinue">
              <summary>
                <GitBranch size={15} />
                带入自由对话
              </summary>
              <p>
                新建独立存档，带入此刻已公开的剧情。三位角色各自保留隐藏背景。
                {revealed ? '刚才接话的两人各自记得对这段话的理解。' : ''}
                发言和手动记录可直接使用，生成回应需授权 ChatGPT。
              </p>
              {last && (
                <label>
                  <input
                    type="checkbox"
                    checked={include}
                    onChange={(e) => take(e.target.checked)}
                  />{' '}
                  把核对问题放入发言草稿
                </label>
              )}
              <label>
                <input type="checkbox" checked={dual} onChange={(e) => two(e.target.checked)} />{' '}
                加入同屏伙伴
              </label>
              <button
                className="cwPrimary"
                disabled={busy}
                onClick={async () => {
                  const created = await act('create', {
                    setup: continuation(c, revealed ? index : -1, end, dual),
                  })
                  if (created) {
                    if (last && include) prepare?.(created.id, m.echo[2])
                    goLive()
                  }
                }}
              >
                创建现场 <ArrowRight size={15} />
              </button>
            </details>
          )}
          {last && (
            <a
              href={stageLink(stories[(stories.indexOf(c) + 1) % stories.length].id)}
              className="kbNext"
            >
              下一个故事 <ChevronRight size={15} />
            </a>
          )}
        </section>
      </div>
    </div>
  )
}
export function Theatre(props: Props) {
  if (props.params.get('story') === 'vote') return <Ballot />
  const story = findStory(props.params.get('story') || '')
  return story ? <TableGame key={story.id} c={story} {...props} /> : <Lobby live={!!props.act}/>
}
