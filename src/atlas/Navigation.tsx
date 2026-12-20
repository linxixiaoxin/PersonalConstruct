import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Drama,
  Lightbulb,
  Orbit,
  ScanFace,
  Waypoints,
  Rows3,
  Library,
  Focus,
  Network,
  Users,
  Footprints,
} from 'lucide-react'
import { Brand } from '../Views'
import type { Position } from '../model'
import { edition } from './jury'
import './atlas.css'

type Pick = (v: number, opts?: Partial<Position>) => void
export function Navigation({
  view,
  poll,
  pick,
  show,
}: {
  view: number
  poll: boolean
  pick: Pick
  show: (s: string) => void
}) {
  const [opened, menu] = useState('')
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!opened) return
    function away(e: Event) {
      if (!root.current?.contains(e.target as Node)) menu('')
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') menu('')
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('focusin', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('focusin', away)
      document.removeEventListener('keydown', key)
    }
  }, [opened])
  function open(v: number, opts?: Partial<Position>) {
    menu('')
    pick(v, opts)
  }
  function modal(s: string) {
    menu('')
    show(s)
  }
  const jury = view === 6
  const group = (
    kind: string,
    active: boolean,
    title: string,
    Icon: typeof Orbit,
    items: [string, typeof Orbit, () => void][],
  ) => (
    <div className="atlasMenu">
      <button
        className={active ? 'on' : ''}
        aria-expanded={opened === kind}
        onClick={() => menu(opened === kind ? '' : kind)}
      >
        <Icon size={16} />
        {title}
        <ChevronDown size={13} />
      </button>
      {opened === kind && (
        <div className="atlasOptions">
          {items.map(([text, I, fn]) => (
            <button key={text} onClick={fn}>
              <I size={16} />
              {text}
            </button>
          ))}
        </div>
      )}
    </div>
  )
  return (
    <>
      <button className="atlasBrand" onClick={() => modal('shelf')} aria-label="切换书籍">
        <Brand title={jury ? '十二怒汉' : '忘忧十二夜'} />
        <ChevronDown size={16} />
      </button>
      <div className="views atlasNav" ref={root}>
        <button className={view === 5 || jury ? 'on' : ''} onClick={() => open(jury ? 6 : 5)}>
          <Rows3 size={17} />
          群像总览
        </button>
        {jury ? (
          <>
            <button onClick={() => open(6, { a: '8', b: '3', col: 1 })}>
              <Users size={16} />
              对读两人
            </button>
            <a className="atlasOriginal" href={edition} rel="noreferrer" target="_blank">
              原作 <ArrowUpRight size={13} />
            </a>
            <button onClick={() => open(5)}>忘忧十二夜</button>
          </>
        ) : (
          <>
            {group('people', view === 4 || view === 1 || view === 3, '人物与关系', Users, [
              ['人物模型', ScanFace, () => open(4, { desk: 'mind' })],
              ['彼此眼中', Users, () => open(4, { desk: 'pair' })],
              ['人物关系', Waypoints, () => open(1)],
              ['关系全网', Network, () => open(1, { relation: 'network' })],
              ['变化解读', Footprints, () => open(3)],
            ])}
            <button className={view === 0 ? 'on' : ''} onClick={() => open(0)}>
              <Focus size={16} />
              团体现场
            </button>
            {group('learn', view === 2, '研读与练习', Library, [
              ['团体动力', Orbit, () => open(2)],
              ['双人试演', Drama, () => open(4, { desk: 'trial' })],
              [poll ? '共读投票' : '观察训练', Lightbulb, () => modal('practice')],
              ['选材与读法', BookOpen, () => open(4, { desk: 'library' })],
              [
                '案例剧场',
                Drama,
                () => {
                  location.hash = 'world=cases'
                },
              ],
              [
                '团体动力知识库',
                Library,
                () => {
                  location.hash = 'world=library'
                },
              ],
            ])}
          </>
        )}
      </div>
    </>
  )
}
export function Shelf({ pick }: { pick: Pick }) {
  return (
    <div className="shelfCases">
      <p>用同一张图读两种团体。先看整段变化，再挑一个人或两个人跟下去。</p>
      <button onClick={() => pick(5)}>
        <span className="shelfSpine">夜</span>
        <span>
          <b>忘忧十二夜</b>
          <small>九人 · 十二夜　开口、冲突与靠近</small>
        </span>
        <ChevronRight />
      </button>
      <button onClick={() => pick(6)}>
        <span className="shelfSpine">Ⅻ</span>
        <span>
          <b>十二怒汉</b>
          <small>十二名陪审员 · 八个节点　含剧透</small>
        </span>
        <ChevronRight />
      </button>
      <a href="/#world=cases">
        <b>案例剧场 · 七个故事</b>
        <small>先听一个人的旁白，试试另一种说法。</small>
      </a>
      <a href="/#world=library">
        <b>团体动力知识库</b>
        <small>概念地图、观察方法和经典研究</small>
      </a>
      <a href="/#world=cases&story=garden">
        <b>进入《红楼梦》理家案例</b>
        <small>试着做一次分配，看看谁的工作没被写进账本。</small>
      </a>
      <h3>适合继续做群像的作品</h3>
      {readingList.map(([book, focus, link]) => (
        <a href={link} key={book} target="_blank" rel="noreferrer">
          <b>
            {book} <ArrowUpRight size={13} />
          </b>
          <small>{focus}</small>
        </a>
      ))}
      <button className="shelfMore" onClick={() => pick(4, { desk: 'library' })}>
        更多作品与读法 <ChevronRight size={16} />
      </button>
    </div>
  )
}
const readingList = [
  [
    '叔本华的治疗 · 欧文·亚隆',
    '最接近治疗团体。一个新成员加入，带领者也要面对自己的告别。可以追踪谁最先愿意靠近新人。',
    'https://www.yalom.com/the-schopenhauer-cure/',
  ],
  [
    'Group · Christie Tate',
    '从参与者的回忆进入团体。分别记录她担心别人会怎样回应、实际发生了什么，留意回忆视角的局限。',
    'https://www.simonandschuster.net/books/Group/Christie-Tate/9781982154622',
  ],
  [
    '团队协作的五大障碍 · 帕特里克·兰西奥尼',
    '高管团队寓言。跟踪新任首席执行官如何处理分歧，以及谁愿意对共同决定负责。',
    'https://www.wiley-vch.de/en/areas-interest/finance-economics-law/the-five-dysfunctions-of-a-team-978-0-7879-6075-9',
  ],
  [
    '红楼梦 · 第五十六回',
    '把大观园当作一场经营会议。跟着探春、平儿、宝钗，分别看谁提议、谁懂执行、谁留意利益分配。',
    'https://zh.wikisource.org/zh-hans/紅樓夢/第056回',
  ],
]
