import {Fragment} from 'react'
import {ArrowRight, ArrowUpRight, BookMarked, BookOpen, ChevronRight, Library, Lightbulb, LockKeyhole, NotebookPen, Orbit, PenLine, Waypoints} from 'lucide-react'
import {Dynamics, Face, Moon, type Props} from '../Views'
import {night, nick, range} from '../model'
import {books, papers, sources, type Reference} from './library'
import {theories, type TheoryId} from './theories'
import {methods, type MethodId} from './methods'
import {canRead, chapters, theoryFor} from './links'
import {Flow} from '../process/Flow'
import {Waves} from 'lucide-react'
import './study.css'

const tabs = [
  ['guide', '逐夜导读', BookOpen],
  ['flow', '动力流变', Waves],
  ['theory', '基础理论', Orbit],
  ['method', '观察方法', PenLine],
  ['books', '经典书目', Library],
  ['topics', '主题对照', Waypoints],
] as const

type Chapter = typeof chapters[number]
type Open = (section: string) => void
type ReadChapter = (chapter: Chapter) => void

function indexOf<T extends Record<string, unknown>>(data: T) {
  return Object.keys(data) as Array<keyof T & string>
}

function SourceLink({id, label}: {id: Reference, label?: string}) {
  const ref = sources[id]
  return <a className="sourceLink" href={ref.url} target="_blank" rel="noopener noreferrer" title={ref.author + ' · 在新标签页打开'}>
    {label || ref.name}<ArrowUpRight size={13}/>
  </a>
}

function TheoryLink({id, open}: {id: TheoryId, open: Open}) {
  return <button className="conceptLink" onClick={() => open('theory/' + id)}>
    {theories[id].name}<ChevronRight size={13}/>
  </button>
}

function Examples({items, read}: {items: Chapter[], read: ReadChapter}) {
  return <div className="studyExamples">
    <h4>对照《忘忧十二夜》</h4>
    {items.length ? items.map(item => <button key={item.n} onClick={() => read(item)}>
      <span>{night(item.n)}</span><b>{item.title}</b><small>P. {range(item.scene)}</small><ChevronRight size={15}/>
    </button>) : <p>已读范围内暂无对应导读。继续阅读后，相关场景会在这里出现。</p>}
  </div>
}

function Catalog<T extends string>({entries, active, select}: {
  entries: Record<T, {name: string}>, active: T, select: (id: T) => void
}) {
  return <div className="studyCatalog">
    {indexOf(entries).map((id, i) => <button key={id} aria-pressed={id === active} onClick={() => select(id)}>
      <span>{String(i+1).padStart(2, '0')}</span>{entries[id].name}
    </button>)}
  </div>
}

function Shelf({open, read, available}: {open: Open, read: ReadChapter, available: Chapter[]}) {
  return <div className="studyShelf">
    <h3>从团体结构读到存在主义</h3>
    <p className="studyHint">中文题名供检索参考，版次与年份依所列原著。点击书名查看书目来源。</p>
    {indexOf(books).map((id, i) => {
      const book = books[id]
      const related = indexOf(theories).filter(t => (theories[t].refs as Reference[]).includes(id))
      const example = available.find(c => c.n === book.night)
      return <article key={id}>
        <div className="spine" aria-hidden="true"><span>{String(i+1).padStart(2,'0')}</span><BookMarked size={20}/></div>
        <div>
          <h4><SourceLink id={id}/></h4>
          <cite lang="en">{book.original}</cite>
          <small>{book.author} · {book.edition}</small>
          <p>{book.note}</p>
          <div className="studyLinks">
            {related.slice(0, 2).map(t => <TheoryLink key={t} id={t} open={open}/>)}
            {example ? <button className="textbtn" onClick={() => read(example)}>{night(example.n)} · {example.scene.title}<ArrowRight size={14}/></button>
              : <small>对读 · {night(book.night)}（未读）</small>}
          </div>
        </div>
      </article>
    })}
    <h3>论文与实践指南</h3>
    {indexOf(papers).map(id => <section key={id}>
      <h4><SourceLink id={id}/></h4><small>{papers[id].author}</small>
      <p>{papers[id].note}</p>
    </section>)}
  </div>
}

type StudyProps = Props & {writeNote: (event: string) => void}

export function Study(props: StudyProps) {
  const {s, p, e, limit, base, go, jump, writeNote} = props
  const chapter = chapters[s.night]
  const available = chapters.filter(c => canRead(c, base, s, limit))
  const unlocked = available.includes(chapter)
  const [section, key] = (p.study || 'guide').split('/')
  const tab = tabs.find(([id]) => id === section)?.[0] || 'guide'
  const defaultTheory = s.end <= limit ? theoryFor(s) : 'field'
  const theoryId = (Object.hasOwn(theories, key) ? key : defaultTheory) as TheoryId
  const methodId = (Object.hasOwn(methods, key) ? key : unlocked ? chapter.method : 'map') as MethodId
  const theory = theories[theoryId]
  const method = methods[methodId]
  const pair = chapter.pair && chapters[chapter.pair[0]]
  const open: Open = study => go({study}, true)
  const read: ReadChapter = c => jump(c.steps[0].event.id, 2, {study: 'guide', panel: 0, fine: true})
  const selected = chapter.steps.find(m => m.event === e) || chapter.steps[0]
  const related = available.filter(c => tab === 'theory' ? c.concepts.includes(theoryId) : c.method === methodId)
  const sectionKey = tab === 'guide' ? tab + chapter.n : tab === 'theory' ? theoryId : tab === 'method' ? methodId : tab
  return <div className="studyShell">
    <nav className="studyNav" aria-label="团体动力栏目">
      {tabs.map(([id, label, Icon]) => <button key={id} aria-current={tab === id ? 'page' : undefined}
        onClick={() => { if (tab !== id) open(id === 'theory' ? 'theory/' + (unlocked ? chapter.concepts[0] : defaultTheory) : id === 'method' ? 'method/' + (unlocked ? chapter.method : 'map') : id) }}>
        <Icon size={15}/>{label}
      </button>)}
    </nav>
    {tab === 'flow' ? <Flow {...props}/> : tab === 'topics' ? <Dynamics {...props}/> :
      <div key={sectionKey} className="studyBody scroll" role="region" aria-label={tabs.find(t => t[0] === tab)![1]} tabIndex={0}>
        {tab === 'guide' && (unlocked ? <>
          <article className="studyScene">
            <div className="studyMeta">
              <span><Moon n={chapter.n} size={17}/>{chapter.scene.title} · P. {range(chapter.scene)}</span>
              <button onClick={() => jump(selected.event.id, 0, {fine: true, panel: 0})}>看现场<ArrowUpRight size={14}/></button>
            </div>
            <h2>{chapter.title}</h2>
            <div className="studyTrail" aria-label="关键动作">
              {chapter.steps.map(({event, caption}, i) => <Fragment key={event.id}>
                {i > 0 && <i aria-hidden="true"/>}
                <button title={'定位到第 ' + event.page + ' 页 · ' + event.text}
                aria-pressed={event === e} onClick={() => jump(event.id, 2, {fine: true, panel: 0, study: 'guide'})}>
                <Face id={event.who} size={42}/>
                <span><b>{nick(event.who)}</b><small>{caption}</small></span>
              </button></Fragment>)}
            </div>
          </article>
          {chapter.n>0&&<button className="flowEntry" onClick={()=>open('flow')}><Waves size={17}/>从这一段看全组的变化 <ArrowRight size={15}/></button>}
          <section className="studyReading">
            <div className="studyLinks"><h4><Lightbulb size={16}/>动力假设</h4>
              {chapter.concepts.map(t => <TheoryLink key={t} id={t} open={open}/>)}
            </div>
            <p>{chapter.interpretation}</p>
            <p className="studyAside"><b>换个角度</b>{chapter.alternative}</p>
          </section>
          <section className="studyExercise">
            <div className="studyMeta">
              <button onClick={() => open('method/' + chapter.method)}><PenLine size={15}/>试一试 · {methods[chapter.method].name}<ChevronRight size={14}/></button>
              <button onClick={() => writeNote(selected.event.id)}><NotebookPen size={15}/>记笔记</button>
            </div>
            <p>{chapter.prompt}</p>
          </section>
          {pair && available.includes(pair) && <button className="studyPair" onClick={() => read(pair)}>
            <span>对读 · {night(pair.n)}</span>{chapter.pair![1]}<ArrowRight size={15}/>
          </button>}
          <p className="studyHint">每夜选读一段。点人物可定位关键动作，切换阅读目录可换夜。解读是阅读假设，页码依本地 PDF。</p>
        </> : <section className="studyLocked">
          <LockKeyhole size={25}/>
          <h3>{night(chapter.n)}导读将在第 {chapter.scene.end} 页展开</h3>
          <p>读完这个场景后，可以对照三个关键动作。现在也能先读基础理论，或在当前段落练习观察。</p>
          <div className="studyLinks">
            <button className="primary" onClick={() => jump(chapter.scene.events.at(-1)!.id, 2, {study: 'guide', fine: true})}>查看导读所在段落<ArrowRight size={15}/></button>
            <button className="secondary" onClick={() => open('method/map')}>练习画互动顺序图</button>
          </div>
        </section>)}
        {tab === 'theory' && <>
          <Catalog entries={theories} active={theoryId} select={id => open('theory/' + id)}/>
          <article className="studyArticle">
            <small>{theory.by}</small><h3>{theory.question}</h3>
            <p>{theory.idea}</p>
            <dl>{theory.cues.map(([name, cue]) => <div key={name}><dt>{name}</dt><dd>{cue}</dd></div>)}</dl>
            <p className="studyAside"><b>解读边界</b>{theory.limit}</p>
          </article>
          <Examples items={related} read={read}/>
          <div className="studyRefs"><span>参考来源</span>{theory.refs.map(id => <SourceLink key={id} id={id}/>)}</div>
        </>}
        {tab === 'method' && <>
          <Catalog entries={methods} active={methodId} select={id => open('method/' + id)}/>
          <article className="studyArticle">
            <div className="studyMeta"><h3>{method.name}</h3><TheoryLink id={method.theory} open={open}/></div>
            <p>{method.use}</p>
            <ol>{method.steps.map(step => <li key={step}>{step}</li>)}</ol>
            <section className="studyExercise"><h4><PenLine size={15}/>示范提问</h4><p>{method.prompt}</p></section>
            <p className="studyAside"><b>提醒</b>{method.caution}</p>
          </article>
          <Examples items={related} read={read}/>
          <p className="studyHint">这些练习是根据相关理论为读书会编写的讨论方法。示范提问为拟写，读者可跳过任何私人话题。临床带领需要专门训练。</p>
        </>}
        {tab === 'books' && <Shelf open={open} read={read} available={available}/>}
      </div>}
  </div>
}
