import { useState, useEffect } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Drama,
  Film,
  History,
  House,
  MoonStar,
  Orbit,
  UsersRound,
} from 'lucide-react'
import { Sheet, Wishes } from './Common'
import { stories, type WorldKey } from './stories'
import { complete, fresh, play, outcome, type Run } from './sim'
import { entry, label, prefix, readBook, route, type Save } from './book'
import { Stage } from './Stage'
import './human.css'

function Start({
  world,
  unlocked,
  begin,
  close,
}: {
  world: WorldKey
  unlocked: boolean
  begin: (r: Run) => void
  close: () => void
}) {
  const [wish, pick] = useState(0),
    [role, seat] = useState(-1)
  const story = stories[world]
  return (
    <Sheet title={story.title + ' · 入场'} close={close}>
      <p>{story.intro}</p>
      <div className="hmRow">
        <b>你的身份</b>
        <select aria-label="你的身份" value={role} onChange={(e) => seat(Number(e.target.value))}>
          <option value={-1}>我自己</option>
          <option value={-2}>旁观者 · 自动推演</option>
          {unlocked ? (
            story.cast.map((p, i) => (
              <option key={i} value={i}>
                {p.name}
              </option>
            ))
          ) : (
            <option disabled>通关后解锁人物视角</option>
          )}
        </select>
      </div>
      {role === -2 ? (
        <p>你不入座。让这群人自己决定怎么回应，逐夜观察或直接推演到散场。</p>
      ) : (
        <>
          {role >= 0 && (
            <p>
              你就是{story.cast[role].name}，由你决定接下来的举动。你心里想着，“{story.cast[role].wish}
              ”。
            </p>
          )}
          <h3>
            带一个心愿来 <small>中途可以更改</small>
          </h3>
          <Wishes value={wish} pick={pick} />
        </>
      )}
      <button className="hmPrimary hmWide" onClick={() => begin(fresh(world, role, wish))}>
        {role === -2 ? '开始旁观' : '走进第一夜'}
        <ArrowRight size={17} />
      </button>
    </Sheet>
  )
}
function Shelf({
  entries,
  close,
  open,
}: {
  entries: Save[]
  close: () => void
  open: (r: Save) => void
}) {
  return (
    <Sheet title="我的故事" close={close}>
      <p>每次重选都会留下原路线。记录仅保存在当前浏览器，同一浏览器的使用者也能看见。</p>
      {!entries.length && <p>第一次入座后，这里会自动保存你的故事。</p>}
      {entries.map((r) => (
        <button className="hmSave" key={r.id} onClick={() => open(r)}>
          <div>
            <b>
              {stories[r.world].title} · {complete(r) ? outcomeTitle(r) : '第 ' + r.turns.length + ' 夜'}
            </b>
            <small>
              {label(r)}　{r.parent ? '分支 · ' : ''}
              {new Date(r.updated).toLocaleString('zh-CN')}
            </small>
          </div>
          <ChevronRight size={18} />
        </button>
      ))}
    </Sheet>
  )
}
function outcomeTitle(r: Save) {
  return outcome(play(r)).group[0]
}

function More({ close }: { close: () => void }) {
  const links = [
    ['/#reader', '原著版 · 忘忧十二夜', '原书互动时间线、人物与团体动力'],
    ['/#world=live', '团体现场', '原有自由对话与观察练习'],
    ['/#world=story', '原创十二夜', '保留原来的三选一故事与路线'],
    ['/#world=cases', '案例剧场', '猜谁先回应，再换一种说法'],
    ['/?online#world=circle', '多人围坐', '真人与 AI 同场对话 · 需账号'],
    ['/?online#world=ensemble', '多人故事', '共同投票推进十二夜 · 需账号'],
    ['/#world=studio', '剧本工坊', '编写和试玩自己的剧本'],
    ['/#world=library', '团体动力知识库', '从情境回到概念与原书线索'],
  ]
  return (
    <Sheet title="团体观察室" close={close}>
      {links.map(([link, title, line]) => (
        <a className="hmSave" href={link} key={link}>
          <div>
            <b>{title}</b>
            <small>{line}</small>
          </div>
          <ArrowUpRight size={18} />
        </a>
      ))}
    </Sheet>
  )
}
export default function Human() {
  const [book, setBook] = useState(readBook),
    [page, go] = useState(route)
  const [world, choose] = useState<WorldKey>(book.entries[0]?.world || 'rain')
  const [sheet, show] = useState('')
  const run = book.entries.find((e) => e.id === page)
  const key = run?.world || world,
    story = stories[key]
  const recent = book.entries.find((e) => e.world === key)
  useEffect(() => {
    function pop() {
      go(route())
      show('')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', pop)
    return () => window.removeEventListener('hashchange', pop)
  }, [])
  useEffect(() => {
    document.title = run ? story.title + ' · 人间模拟器' : '人间模拟器 · 人物故事'
    window.scrollTo(0, 0)
  }, [page, story])
  function enter(id: string) {
    show('')
    location.hash = 'life=' + id
    go(id)
  }
  function store(next: Save) {
    let warning = book.warning
    try {
      localStorage.setItem(prefix + next.id, JSON.stringify(next))
    } catch {
      warning = '保存失败。离开本页后，最新进度会丢失。'
    }
    setBook({ entries: [next, ...book.entries.filter((e) => e.id !== next.id)], warning })
  }
  function begin(r: Run, parent?: string) {
    const next = entry(r, parent)
    store(next)
    choose(r.world)
    enter(next.id)
  }
  const close = () => show('')
  const unlocked = book.entries.some((e) => e.world === key && complete(e))
  const home = () => {
    choose(key)
    enter('home')
  }
  const flip = () => choose(key === 'rain' ? 'reel' : 'rain')
  return (
    <div className={'hm ' + key + (run ? ' hmPlaying' : ' hmCover')}>
      {book.warning && (
        <div role="alert" className="hmWarning">
          {book.warning}
        </div>
      )}
      {run ? (
        <Stage
          key={run.id}
          run={run}
          entries={book.entries}
          home={home}
          save={(r) => store({ ...run, ...r, updated: Date.now() })}
          branch={(r) => begin(r, run.id)}
          start={() => show('start')}
        />
      ) : (
        <>
          <div className="hmBar">
            <a className="hmLogo" href="/" aria-label="返回忘忧十二夜">
              <MoonStar />
              忘忧十二夜
            </a>
            <a href="/#gates">万界中枢 ↗</a>
            <button onClick={() => show('shelf')}>
              <History size={17} />
              我的故事{book.entries.length > 0 && <em>{book.entries.length}</em>}
            </button>
          </div>
          <div className="hmHero">
            <div className="hmTitle" key={key}>
              <div className="hmKicker">
                <i />
                人间模拟器　{key === 'rain' ? '01' : '02'}　/　{story.chapters.length} 夜
              </div>
              <h1>{story.title}</h1>
              <p>{story.intro}</p>
              <div className="hmLaunch">
                {recent && (
                  <button className="hmGold" onClick={() => enter(recent.id)}>
                    {complete(recent) ? '回看终章' : '继续第 ' + recent.turns.length + ' 夜'}
                    <ArrowRight size={19} />
                  </button>
                )}
                <button className={recent ? 'hmText' : 'hmGold'} onClick={() => show('start')}>
                  {recent ? '另开故事' : '开始故事'}
                  <ArrowRight size={19} />
                </button>
              </div>
            </div>
            <div className="hmSwitcher">
              <button aria-label="上一个世界" onClick={flip}>
                <ChevronLeft size={18} />
              </button>
              <button onClick={flip}>
                {key === 'rain' ? <Film size={16} /> : <House size={16} />}{' '}
                {key === 'rain' ? stories.reel.title : stories.rain.title}
              </button>
              <button aria-label="下一个世界" onClick={flip}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="hmDock">
            <a href="/#reader">
              <BookOpen />
              <span>
                原著版 · 忘忧十二夜<small>研读与团体动力基础模拟</small>
              </span>
            </a>
            <a href="/#world=live">
              <Orbit />
              <span>
                团体现场<small>自由对话与观察</small>
              </span>
            </a>
            <a href="/#world=story">
              <BookMarked />
              <span>
                经典故事<small>原版十二夜路线</small>
              </span>
            </a>
            <a href="/?online#world=circle">
              <UsersRound />
              <span>
                多人围坐<small>与朋友一起入座</small>
              </span>
            </a>
            <button onClick={() => show('more')}>
              <Drama />
              <span>
                更多玩法<small>剧场、工坊与知识库</small>
              </span>
            </button>
          </div>
        </>
      )}
      {sheet === 'start' && (
        <Start world={key} unlocked={unlocked} begin={(r) => begin(r)} close={close} />
      )}
      {sheet === 'shelf' && (
        <Shelf
          entries={book.entries}
          close={close}
          open={(r) => {
            choose(r.world)
            enter(r.id)
          }}
        />
      )}
      {sheet === 'more' && <More close={close} />}
    </div>
  )
}
