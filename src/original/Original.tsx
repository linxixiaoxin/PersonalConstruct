import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  DoorOpen,
  Feather,
  Globe2,
  Headphones,
  History,
  LibraryBig,
  LockKeyhole,
  MessagesSquare,
  MoonStar,
  RotateCcw,
  UsersRound,
} from 'lucide-react'
import { Face } from '../Views'
import {
  kind,
  names,
  nick,
  night,
  locate,
  range,
  read,
  save,
  type Position,
  type EventRow,
} from '../model'
import { link, moments, scores, type Scores } from './moments'
import './original.css'

function route() {
  const q = new URLSearchParams(location.hash.slice(1))
  const num = Number(q.get('listen'))
  return q.has('listen') && Number.isInteger(num) && num >= 1 && num <= moments.length ? num - 1 : -1
}
const ask = (i: number) => '#listen=' + (i + 1)
export default function Original({ page, resume }: { page: number; resume: Position }) {
  const [index, setIndex] = useState(route)
  const [record, setRecord] = useState(scores)
  const [temporary, warn] = useState(false)
  useEffect(() => {
    function update() {
      setIndex(route())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => {
    document.title = index < 0 ? '忘忧十二夜 · 团体观察室' : '猜谁接话 · 忘忧十二夜'
  }, [index])
  const visited = Object.keys(record).length
  const first = moments.filter((m) => record[m.answer.id]?.first === m.answer.who).length
  const remaining = moments.filter((m) => !record[m.answer.id])
  const retry = moments.filter((m) => record[m.answer.id] && record[m.answer.id].last !== m.answer.who)
  const target = remaining[0] || retry[0] || moments[0]
  const bookmark = locate.get(resume.id)!
  const again = read('opened', false)
  function mark(next: Scores) {
    setRecord(next)
    warn(!save('firstVoice', next))
  }
  return (
    <div className="wy">
      <div className="wyTop">
        <a className="wyLogo" href="/">
          <MoonStar size={24} />
          团体观察室
        </a>
        {index < 0 ? (
          <div>
            <a href="/#atlas=nights">
              <LibraryBig size={17} />
              群像总览
            </a>
            <a href="/#world=live">
              <MessagesSquare size={17} />
              团体现场
            </a>
            <a href="/?online#world=mine" className="wyAccount">
              <History size={16} />
              我的进度
            </a>
          </div>
        ) : (
          <a href="/">
            <ArrowLeft size={16} />
            回到首页
          </a>
        )}
      </div>
      {index < 0 ? (
        <div className="wyHome">
          <section className="wyHero">
            <div className="wyIntro">
              <div className="wyStamp">
                <i />
                团体动力 · 原著互动研读
              </div>
              <h1>忘忧十二夜</h1>
              <p>
                九个人围坐成一圈。
                <br />
                十五分钟的沉默之后，谁会先开口？
              </p>
              <div className="wyLaunch">
                <a href="/#reader" className="wyMain">
                  <BookOpen size={19} />
                  {again ? '继续原著研读' : '进入原著现场'}
                  <ArrowRight size={18} />
                </a>
                <a href="/#world=story" className="wyStory">
                  十二夜故事 <ChevronRight size={16} />
                </a>
              </div>
              <div className="wyBookmark">
                <Feather size={14} />
                {again ? '上次读到' : '初始书签'}　{night(bookmark.night)} · 第 {page} 页
              </div>
            </div>
          </section>
          <div className="wyModes">
            <a href={ask(target.index)}>
              <Headphones />
              <div>
                <b>猜谁接话</b>
                <small>
                  {visited
                    ? '已猜 ' + visited + ' / 36　·　首次猜中 ' + first + ' 处'
                    : '36 个原著片段，先猜再揭晓'}
                </small>
              </div>
              <ArrowRight />
            </a>
            <a href="/#people=X&b=L">
              <UsersRound />
              <div>
                <b>人物与关系</b>
                <small>换一双眼睛，看同一场相遇</small>
              </div>
              <ArrowRight />
            </a>
            <a href="/?online#world=circle">
              <DoorOpen />
              <div>
                <b>多人围坐</b>
                <small>与朋友和 AI 一起入座</small>
              </div>
              <ArrowRight />
            </a>
          </div>
          <div className="wyOther">
            <span>其他世界</span>
            <a href="/#life=home">
              <Globe2 size={16} />
              人间模拟器
              <ArrowUpRight size={14} />
            </a>
            <a href="/#gates">
              <MoonStar size={16} />
              世界观副本
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      ) : (
        <div className="wyListen">
          <div className="wyNav">
            <div className="wyStamp">
              <i />
              原著观察练习
            </div>
            <h1>猜谁接话</h1>
            <p>
              已猜 {visited} / 36　·　首次猜中 {first} 处
            </p>
            <div className="wyNights">
              {Array.from({ length: 12 }, (_, i) => (
                <a
                  key={i}
                  href={ask(i * 3)}
                  aria-current={Math.floor(index / 3) === i ? 'step' : undefined}
                >
                  {night(i + 1)}
                  <span>
                    {moments.slice(i * 3, i * 3 + 3).map(({ answer }) => (
                      <i
                        key={answer.id}
                        className={
                          record[answer.id]
                            ? record[answer.id].last === answer.who
                              ? 'hit'
                              : 'miss'
                            : ''
                        }
                      />
                    ))}
                  </span>
                </a>
              ))}
            </div>
            <small>蓝绿为猜中，赭色为待重猜。只记录本机进度，不改变阅读书签。</small>
            {retry.length > 0 && (
              <a className="wyText" href={ask(retry[0].index)}>
                重看没猜中的 {retry.length} 处 <ArrowRight size={14} />
              </a>
            )}
          </div>
          <div>
            <div className="wyParts">
              {moments.slice(index - (index % 3), index - (index % 3) + 3).map((m) => (
                <a
                  key={m.index}
                  href={ask(m.index)}
                  aria-current={index === m.index ? 'step' : undefined}
                >
                  {night(m.scene.night)} · 0{1 + (m.index % 3)}
                  {record[m.answer.id] && <Check size={14} />}
                </a>
              ))}
            </div>
            <Round key={index} {...{ index, record, mark, page, temporary }} />
          </div>
        </div>
      )}
    </div>
  )
}
function Line({ e }: { e: EventRow }) {
  return (
    <div className="wyLine">
      <Face id={e.who} size={40} />
      <div>
        <small>
          {nick(e.who)}
          {e.to ? ' → ' + nick(e.to) : ''}　·　{kind[e.kind]}
        </small>
        <p>{e.text}</p>
      </div>
    </div>
  )
}
function Round({
  index,
  record,
  mark,
  page,
  temporary,
}: {
  index: number
  record: Scores
  mark: (next: Scores) => void
  page: number
  temporary: boolean
}) {
  const { scene, answer, context, options, question } = moments[index]
  const guess = record[answer.id]
  const [revealed, reveal] = useState(!!guess)
  const [allowed, permit] = useState(answer.end <= page)
  const last = guess?.last
  const hit = last === answer.who
  const next =
    moments.slice(index + 1).find((m) => !record[m.answer.id]) ||
    moments.find((m) => !record[m.answer.id])
  const missed = moments.find((m) => record[m.answer.id] && record[m.answer.id].last !== m.answer.who)
  function select(who: string) {
    if (revealed) return
    mark({
      ...record,
      [answer.id]: { first: guess?.first || who, last: who, tries: (guess?.tries || 0) + 1 },
    })
    reveal(true)
  }
  if (!allowed)
    return (
      <div className="wyRound">
        <LockKeyhole size={27} />
        <h2>这段在第 {answer.end} 页</h2>
        <p>你的阅读进度停在第 {page} 页。提前查看会看到这一段的情节，书签仍留在原处。</p>
        <button className="wyMain" onClick={() => permit(true)}>
          只看这一题 <ArrowRight size={17} />
        </button>
        <a href="/#reader" className="wyText">
          继续读原著
        </a>
      </div>
    )
  return (
    <article className="wyRound">
      <small>第 {range(answer)} 页　/　原著互动摘要</small>
      <h2>{scene.title}</h2>
      {context.map((e) => (
        <Line e={e} key={e.id} />
      ))}
      <h3>{question}</h3>
      <div className="wyPicks">
        {options.map((id) => (
          <button
            key={id}
            onClick={() => select(id)}
            disabled={revealed}
            className={!revealed ? '' : id === answer.who ? 'right' : id === last ? 'wrong' : ''}
          >
            <Face id={id} size={44} />
            {names[id]}
            {revealed && id === answer.who && <Check size={15} />}
          </button>
        ))}
      </div>
      {revealed && guess ? (
        <div aria-live="polite">
          <div className="wyResult">
            <b>
              {hit ? '猜中了' : '你猜的是' + names[last]}　·　接话的是{names[answer.who]}
            </b>
            <Line e={answer} />
            <small>
              {guess.tries > 1 ? '第一次选择了' + names[guess.first] + '。' : ''}
              记录的是这一次发生的事，换个场合，回应也可能不同。
            </small>
          </div>
          <div className="wyEnd">
            {next ? (
              <a href={ask(next.index)} className="wyMain">
                下一题 <ArrowRight size={16} />
              </a>
            ) : (
              <b>十二夜已走完</b>
            )}
            <a className="wyText" href={link(answer)} target="_blank" rel="noreferrer">
              回原著核对 <ArrowUpRight size={15} />
            </a>
            <button className="wyText" onClick={() => reveal(false)}>
              <RotateCcw size={15} />
              重猜
            </button>
          </div>
          {!next && (
            <p>
              36 处里，首次有 {moments.filter((m) => record[m.answer.id]?.first === m.answer.who).length}{' '}
              处相同。{missed && <a href={ask(missed.index)}>再看错过的线索</a>}
            </p>
          )}
        </div>
      ) : (
        <small>选一位成员，揭开紧接着的一句。重猜会保留第一次的选择。</small>
      )}
      {temporary && <p role="alert">浏览器无法保存，本次记录只在当前页面有效。</p>}
    </article>
  )
}
