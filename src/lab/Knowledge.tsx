import { useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Feather,
  GraduationCap,
  Search,
  Target,
} from 'lucide-react'
import { lessons } from '../study/nights'
import { events, night, read, save } from '../model'
import {
  catalog,
  libraryLink,
  paths,
  references,
  stageLink,
  tools,
  topics,
  transfer,
} from './catalog'
import type { Topic, ToolId, Ref } from './catalog'
import { stories } from './stories'
import { Print } from './Print'
import { InviteVote } from './Ballot'

const sections = [
  ['concept', '概念地图', GraduationCap],
  ['tool', '观察方法', Target],
  ['source', '经典与研究', BookOpen],
  ['mine', '我的笔记', Bookmark],
] as const
const keys = <T extends object>(item: T) => Object.keys(item) as (keyof T)[]
const byTool = (t: ToolId) => topics.filter((id) => transfer[id][1] === t || tools[t].theory === id)
const byRef = (r: Ref) => topics.filter((id) => (catalog[id].refs as Ref[]).includes(r))
export function Knowledge({
  params,
  offline = false,
}: {
  params: URLSearchParams
  offline?: boolean
}) {
  const id = topics.find((t) => t === params.get('topic')) || 'field'
  const card = catalog[id],
    trail = paths.find((s) => s.ids.includes(id))!
  const mode = sections.find(([key]) => key === params.get('mode'))?.[0] || 'concept'
  const [search, filter] = useState(''),
    [saved, pin] = useState<Topic[]>(() => read('markedTopics', [])),
    [notes, set] = useState<Partial<Record<Topic, string>>>(() => read('topicNotes', {}))
  const [warn, fail] = useState(false)
  const [n, method, other, connection] = transfer[id]
  const chosen = keys(tools).find((t) => t === params.get('method')) || method
  const [text, edit] = useState(() => {
    try {
      return sessionStorage.getItem('kb-draft-' + id) ?? notes[id] ?? ''
    } catch {
      return notes[id] || ''
    }
  })
  const q = search.trim().toLowerCase()
  const matching = (s: unknown) => JSON.stringify(s).toLowerCase().includes(q)
  const matches = topics.filter((t) =>
    matching([
      catalog[t],
      transfer[t][3],
      paths.find((x) => x.ids.includes(t))?.name,
      stories
        .filter((x) => x.topics.includes(t))
        .map((x) => [x.book, x.title, x.group, x.chapter, x.word]),
    ]),
  )
  const foundTools = keys(tools).filter((k) => matching(tools[k]))
  const foundBooks = keys(references).filter((k) => matching(references[k]))
  const target = matches.includes(id) ? id : matches[0] || id
  function bookmark(t: Topic) {
    const arr = saved.includes(t) ? saved.filter((x) => x !== t) : [...saved, t]
    pin(arr)
    fail(!save('markedTopics', arr))
  }
  const item = (t: Topic) => (
    <a href={libraryLink(t)} key={t} className={'kbTopic ' + (t === id ? 'active' : '')}>
      <span>{catalog[t].name}</span>
      {saved.includes(t) ? <Bookmark fill="currentColor" size={15} /> : <ChevronRight size={15} />}
    </a>
  )
  const links = (list: Topic[]) =>
    list.map((t) => (
      <a className="labLink" key={t} href={libraryLink(t)}>
        {catalog[t].name}
        <ArrowUpRight size={13} />
      </a>
    ))
  const ref = (r: Ref) => {
    const src = references[r]
    return (
      <article key={r} className="kbCitation">
        <small>{'edition' in src ? '专著 · ' + src.edition : '研究与专业资料'}</small>
        <h3>
          <a href={src.url} target="_blank" rel="noreferrer">
            {src.name}
            <ArrowUpRight size={15} />
          </a>
        </h3>
        <b>{src.author}</b>
        {'original' in src && <small>{src.original}</small>}
        <p>{src.note}</p>
        <div className="labActions">{links(byRef(r))}</div>
      </article>
    )
  }
  const practice = (t: ToolId) => {
    const tool = tools[t]
    return (
      <div className="kbPractice">
        <small>练习方法</small>
        <h2>{tool.name}</h2>
        <p>{tool.use}</p>
        <ol>
          {tool.steps.map((s, i) => (
            <li key={s}>
              <i>{i + 1}</i>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <blockquote>{tool.prompt}</blockquote>
        <p>{tool.caution}</p>
        <div className="labActions">
          {mode === 'tool' ? (
            links(byTool(t))
          ) : (
            <a href={libraryLink(id, 'tool') + '&method=' + t}>
              查看全部方法 <ArrowRight size={14} />
            </a>
          )}
          {!offline && (
            <a href="#world=observe">
              观察当前团体 <ArrowRight size={14} />
            </a>
          )}
        </div>
      </div>
    )
  }
  const associated = stories.filter((c) => c.topics.includes(id))
  const suggested = associated.length ? associated : stories.filter((c) => c.night === n)
  const examples = (
    <div className="kbExamples">
      <h3>换一个场景试试</h3>
      {['minority', 'voice', 'ignorance', 'safety', 'bion'].includes(id) && <InviteVote />}
      {suggested.map((c) => (
        <a className="kbExample" key={c.id} href={stageLink(c.id)}>
          <Print c={c} />
          <div>
            <small>{c.book}</small>
            <b>{c.title}</b>
          </div>
          <ChevronRight size={15} />
        </a>
      ))}
      {['minority', 'voice', 'ignorance', 'conflict'].includes(id) && (
        <a className="labLink" href="/#atlas=jury">
          十二怒汉 · 查看八次表态（含结局）
          <ArrowUpRight size={14} />
        </a>
      )}
    </div>
  )
  const current = lessons[n]
  const notebook = (
    <div className="kbNote">
      <h3>
        <Feather size={16} />
        我的观察
      </h3>
      <textarea
        maxLength={1600}
        aria-label="本条观察笔记"
        value={text}
        placeholder="看见了什么？另一种解释是什么？下次如何区分？"
        onChange={(e) => {
          edit(e.target.value)
          try {
            sessionStorage.setItem('kb-draft-' + id, e.target.value)
          } catch {}
        }}
      />
      <div className="labActions">
        <button
          className="cwPill"
          onClick={() => {
            const next = { ...notes, [id]: text.trim() }
            edit(text.trim())
            set(next)
            fail(!save('topicNotes', next))
            try {
              sessionStorage.removeItem('kb-draft-' + id)
            } catch {}
          }}
        >
          保存笔记
        </button>
        {notes[id] && notes[id] === text && (
          <small>
            <Check size={14} /> 已保存
          </small>
        )}
        <small>仅存当前浏览器</small>
      </div>
    </div>
  )
  return (
    <div className="labPage kb" data-section={mode}>
      <div className="labTitle">
        <div>
          <small>团体观察室　/　研习</small>
          <h1>团体动力知识库</h1>
        </div>
        <label className="labSearch">
          <Search size={16} />
          <input
            type="search"
            aria-label="搜索知识库"
            placeholder="搜概念、方法、作者或案例"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
      </div>
      <div className="labTabs" onClick={() => filter('')}>
        {sections.map(([k, name, I], i) => (
          <a key={k} className={mode === k ? 'on' : ''} href={libraryLink(id, k)}>
            <I size={16} />
            {name}
            <small>
              {
                [
                  topics.length,
                  keys(tools).length,
                  keys(references).length,
                  new Set([...saved, ...topics.filter((t) => notes[t])]).size,
                ][i]
              }
            </small>
          </a>
        ))}
      </div>
      {warn && <p role="alert">浏览器存储不可用，请复制保留自己的笔记。</p>}
      {q ? (
        <div
          className="kbResults"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('a')) filter('')
          }}
        >
          <h2>找到 {matches.length + foundTools.length + foundBooks.length} 条</h2>
          {!matches.length && !foundTools.length && !foundBooks.length && (
            <p>可以试试「冲突」「发言」或「亚隆」。</p>
          )}
          {matches.map(item)}
          {foundTools.map((k) => (
            <a
              className="kbTopic"
              key={k}
              href={libraryLink(byTool(k)[0] || target, 'tool') + '&method=' + k}
            >
              方法 · {tools[k].name}
              <ChevronRight size={15} />
            </a>
          ))}
          <div className="kbShelf">{foundBooks.map(ref)}</div>
        </div>
      ) : mode === 'source' ? (
        <>
          <div className="kbShelf">{keys(references).map(ref)}</div>
          <p>点书名查看出版社、论文或馆藏资料。中文书名作阅读提示。</p>
        </>
      ) : mode === 'mine' ? (
        <div className="kbShelf">
          {topics
            .filter((t) => saved.includes(t) || notes[t])
            .map((t) => (
              <article key={t} className="kbCitation">
                {item(t)}
                <p className="labPre">{notes[t] || catalog[t].question}</p>
                <button onClick={() => bookmark(t)}>
                  {saved.includes(t) ? '取消收藏' : '收藏'}
                </button>
              </article>
            ))}
          {!saved.length && !topics.some((t) => notes[t]) && (
            <div>
              <p>打开任一概念，点收藏或写一条观察，就可以在这里继续。</p>
              <a className="cwPill" href={libraryLink(id)}>
                打开概念地图
              </a>
            </div>
          )}
        </div>
      ) : mode === 'tool' ? (
        <div className="kbLayout method">
          <aside className="kbIndex">
            {keys(tools).map((t) => (
              <a
                key={t}
                className={'kbTopic ' + (chosen === t ? 'active' : '')}
                href={libraryLink(byTool(t)[0] || id, 'tool') + '&method=' + t}
              >
                {tools[t].name}
                <ChevronRight size={14} />
              </a>
            ))}
          </aside>
          <div className="kbCenter">
            {practice(chosen)}
            {examples}
          </div>
        </div>
      ) : (
        <>
          <div className="kbPath">
            {paths.map((x, i) => (
              <a key={x.name} className={trail === x ? 'active' : ''} href={libraryLink(x.ids[0])}>
                <i>0{i + 1}</i>
                <b>{x.name}</b>
                <span>{x.ask}</span>
              </a>
            ))}
          </div>
          <div className="kbLayout">
            <aside className="kbIndex">
              {paths.map((x) => (
                <div key={x.name}>
                  <h4>{x.name}</h4>
                  {x.ids.map(item)}
                </div>
              ))}
            </aside>
            <article className="kbCenter">
              <div className="kbQuestion">
                <small>{card.by}</small>
                <button className={saved.includes(id) ? 'picked' : ''} onClick={() => bookmark(id)}>
                  <Bookmark size={16} fill={saved.includes(id) ? 'currentColor' : 'none'} />
                  {saved.includes(id) ? '已收藏' : '收藏'}
                </button>
              </div>
              <h2>{card.name}</h2>
              <blockquote>{card.question}</blockquote>
              <p>{card.idea}</p>
              <div className="kbCues">
                {card.cues.map(([k, s]) => (
                  <div key={k}>
                    <b>{k}</b>
                    <p>{s}</p>
                  </div>
                ))}
              </div>
              <p className="kbLimit">
                <b>推断的边界</b>　{card.limit}
              </p>
              <div className="kbSources">
                {card.refs.map((r) => (
                  <a key={r} href={references[r].url} target="_blank" rel="noreferrer">
                    <BookMarked size={14} />
                    {references[r].name} ↗
                  </a>
                ))}
              </div>
              <a className="kbNext" href={libraryLink(other)}>
                另一个视角　{catalog[other].name}
                <ArrowRight size={15} />
              </a>
              {practice(method)}
              {notebook}
            </article>
            <aside className="kbSide">
              <div className="kbBook">
                <small>忘忧十二夜　/　{night(n)}</small>
                <h3>{connection}</h3>
                <details>
                  <summary>展开书中线索 · 含本夜情节</summary>
                  {current.moments.map(([event, title]) => (
                    <a href={'/#at=' + event + '&v=0'} key={event}>
                      {title} · 第 {events.get(event)?.page} 页<ArrowDownRight size={14} />
                    </a>
                  ))}
                  <b>一种理解</b>
                  <p>{current.interpretation}</p>
                  <b>另一种可能</b>
                  <p>{current.alternative}</p>
                </details>
              </div>
              {examples}
              <a className="labLink" href="/#study=guide">
                按十二夜逐章读 <ArrowRight size={15} />
              </a>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
