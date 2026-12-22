import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, NotebookPen } from 'lucide-react'
import { read, save } from '../model'
import type { World, Beat } from '../world/engine'
import type { Seat } from '../world/shared'
import { nameOf, audienceName, Portrait, Roster } from '../world/shared'
import { addressedTo } from '../world/engine'
import { catalog, libraryLink } from './catalog'
import type { Topic } from './catalog'

type RecordRow = { e: Beat; pos: number }
type Forecast = {
  anchor: string
  after: number
  who: string
  to: string
  because: string
  alternative: string
  date: number
  reflection: string
}
function windowFor(w: World, span: string) {
  const all = w.log.map((e, i) => ({ e, pos: i + 1 })).filter(({ e }) => e.kind !== 'rating')
  const start = all.reduce((at, r, i) => (r.e.kind === 'meet' ? i + 1 : at), 0)
  const current = all.slice(start)
  return span === 'all'
    ? all.filter(({ e }) => e.kind !== 'meet')
    : span === 'recent'
      ? current.slice(-12)
      : current
}
function collect(w: World, rows: RecordRow[]) {
  const speech = rows.filter((r) => r.e.kind === 'speech')
  const stats = w.people.map((p) => {
    const sent = speech.filter(({ e }) => e.who === p.id)
    const received = speech.filter(({ e }) => addressedTo(e).includes(p.id))
    return { p, sent, received, partners: new Set(received.map((x) => x.e.who)).size }
  })
  const addressed = speech.filter(({ e }) => e.to !== '*')
  const directed = new Set(
    addressed.flatMap(({ e }) => addressedTo(e).map((id) => e.who + '>' + id)),
  )
  const returns = addressed.filter(({ e }) =>
    addressedTo(e).some((id) => directed.has(id + '>' + e.who)),
  )
  const lead = stats.slice().sort((a, b) => b.sent.length - a.sent.length)[0]
  const center = stats.slice().sort((a, b) => b.partners - a.partners)[0]
  const silent = stats.filter((x) => !x.sent.length)
  const quiet = rows.filter((x) => x.e.kind === 'silent')
  const insights: [Topic, string, string, string, RecordRow[]][] = []
  if (speech.length) {
    insights.push([
      'field',
      lead.p.name +
        ' 发言 ' +
        lead.sent.length +
        ' 次，占 ' +
        Math.round((lead.sent.length / speech.length) * 100) +
        '%。',
      '发言多可能在组织讨论，也可能是频繁被点名。单看次数看不出谁能决定议题。',
      '下一轮换个人提问，留意话题是否仍回到同一个人。',
      lead.sent,
    ])
    if (addressed.length)
      insights.push([
        'bion',
        center.p.name + ' 收到 ' + center.partners + ' 人的定向发言。',
        '众人可能在等这个人拍板，也可能只是他掌握了一项必要的信息。',
        '把下一问留给全组，观察谁先接、谁有权收尾。',
        center.received,
      ])
    if (silent.length)
      insights.push([
        'safety',
        silent.length +
          ' 人没有台词，' +
          silent.filter((x) => x.received.length).length +
          ' 人收到过定向发言。',
        '没说话可能是还没轮到、愿意听、选择不说，或不想承担风险。模拟场还受系统安排的出场顺序影响。',
        '换成可以跳过的邀请，比较之后的参与范围。',
        silent.flatMap((x) => x.received),
      ])
    if (addressed.length)
      insights.push([
        'here',
        addressed.length +
          ' 次定向发言中，有 ' +
          returns.length +
          ' 次出现在双方都曾对彼此说话的关系里。',
        '双向说话也可能是在争辩。这个数不测量理解、亲近或采纳。',
        '挑一对实际往来的人，找出双方是否用自己的话复述过对方的意思。',
        returns.length ? returns : addressed,
      ])
  }
  if (quiet.length)
    insights.push([
      'norms',
      '现场有 ' + quiet.length + ' 次明确选择沉默。',
      '这里记录的是玩家或角色明确做出的动作。未轮到发言不计作沉默。',
      '回看沉默之后两条，有人为当事人下结论吗？',
      quiet,
    ])
  return { stats, insights, lead, speech }
}
function RecordLink({ r, w, replay }: { r: RecordRow; w: World; replay: (n: number) => void }) {
  return (
    <button className="labEvent" onClick={() => replay(r.pos)}>
      <small>
        #{r.pos} {r.e.sample ? '示例' : ''}
      </small>
      <div>
        <b>
          {nameOf(w, r.e.who)} → {audienceName(w, r.e.to, r.e.recipients)}
        </b>
        <span>{r.e.body}</span>
      </div>
      <ChevronRight size={14} />
    </button>
  )
}
export function Observe({
  w,
  seat,
  replay,
  goLive,
}: {
  w: World
  seat: Seat
  replay: (n: number) => void
  goLive: () => void
}) {
  const [span, range] = useState('now'),
    [word, track] = useState(''),
    [person, select] = useState('')
  const rows = windowFor(w, span),
    s = collect(w, rows)
  const storage = 'forecast-' + w.id + '-' + seat
  const [bets, store] = useState<Forecast[]>(() => read(storage, []))
  const [who, pick] = useState(w.people[0].id),
    [to, aim] = useState('any')
  const [because, why] = useState(''),
    [alternative, other] = useState(''),
    [warning, warn] = useState(false)
  const clues = word.trim() ? rows.filter((r) => r.e.body.includes(word.trim())) : []
  function persist(list: Forecast[]) {
    store(list)
    warn(!save(storage, list))
  }
  const active = s.stats.find((x) => x.p.id === person)
  const possible = [
    '我',
    '我们',
    '怕',
    '听',
    '等',
    '可以',
    '不知道',
    '应该',
    '希望',
    '都行',
    '愿意',
    '自己',
    '需要',
    '现在',
    '大家',
    '先',
    '不想',
  ]
    .map((t) => ({ t, n: rows.filter((r) => r.e.body.includes(t)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)
  const leadMax = Math.max(1, s.lead.sent.length, ...s.stats.map((x) => x.received.length))
  return (
    <div className="labPage observe">
      <div className="labTitle">
        <div>
          <small>{w.title}　/　已暂停</small>
          <h1>现场观察手记</h1>
        </div>
        <button className="cwPill" onClick={goLive}>
          <ArrowLeft size={14} />
          回到现场
        </button>
      </div>
      <div className="labTabs">
        {[
          ['now', '本次聚会'],
          ['recent', '本次最近 12 条'],
          ['all', '所有聚会'],
        ].map(([v, title]) => (
          <button className={span === v ? 'on' : ''} onClick={() => range(v)} key={v}>
            {title}
          </button>
        ))}
      </div>
      <div className="labStage">
        <div>
          <section className="labBlock">
            <h2>谁说得多，大家在对谁说？</h2>
            <p>
              {s.speech.length} 次发言 · {s.stats.filter((x) => x.sent.length > 0).length} 人开口
              {rows.some((r) => r.e.sample) ? ' · 含示例' : ''}
            </p>
            <div className="labLegend">
              <i />
              发言 <i />
              收到定向发言　<small>点名字回看往来</small>
            </div>
            {s.stats.map(({ p, sent, received }) => (
              <button
                className="labBars"
                key={p.id}
                aria-pressed={p.id === person}
                onClick={() => select(p.id === person ? '' : p.id)}
              >
                <Portrait person={p} size={30} />
                <b>{p.name}</b>
                <div>
                  <i style={{ width: (sent.length / leadMax) * 100 + '%' }} />
                  <i style={{ width: (received.length / leadMax) * 100 + '%' }} />
                </div>
                <small>
                  {sent.length} / {received.length}
                </small>
              </button>
            ))}
            {active && (
              <div className="labRecordList">
                {!active.sent.length && !active.received.length ? (
                  <p>这一段还没有直接往来。</p>
                ) : (
                  s.speech
                    .filter((r) => r.e.who === person || addressedTo(r.e).includes(person))
                    .map((r) => <RecordLink key={r.e.id} {...{ r, w, replay }} />)
                )}
              </div>
            )}
            <small>对全组的话只记在发言人名下。目光、动作、沉默和个人评分不计入两条柱形。</small>
          </section>
          <section className="labBlock">
            <h2>一个词的旅程</h2>
            <p>谁先用了这个词？换了说话人，它的意思是否也变了？</p>
            <div className="labActions">
              {possible.map((x) => (
                <button className="labChip" key={x.t} onClick={() => track(x.t)}>
                  {x.t} · {x.n}
                </button>
              ))}
            </div>
            <input
              type="search"
              placeholder="输入对话里的词"
              maxLength={40}
              value={word}
              onChange={(e) => track(e.target.value)}
            />
            {word.trim() && (
              <>
                <small>
                  {clues.length} 条公开记录 · {new Set(clues.map((x) => x.e.who)).size} 位使用者
                </small>
                <div className="labRecordList">
                  {clues.map((r) => (
                    <RecordLink key={r.e.id} {...{ r, w, replay }} />
                  ))}
                </div>
              </>
            )}
            <a className="labLink" href={libraryLink('matrix')}>
              为什么词会在团体里变义？
              <ArrowRight size={14} />
            </a>
          </section>
        </div>
        <div>
          <section className="labBlock">
            <h2>
              <NotebookPen size={18} />
              先猜，再看
            </h2>
            <p>
              从现在起的三次公开动作中，谁会发言？只记可观察的行为。下次聚会开始时，未完成的预测会截止。
            </p>
            <div className="labActions">
              <Roster
                w={w}
                label="预测谁会发言"
                value={who}
                onChange={(v) => {
                  pick(v)
                  aim('any')
                }}
              />
              <ArrowRight size={16} />
              <select aria-label="预测发言对象" value={to} onChange={(e) => aim(e.target.value)}>
                <option value="any">任意对象</option>
                <option value="*">面向全组</option>
                {w.people
                  .filter((x) => x.id !== who)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>
            <textarea
              aria-label="我看到的信号"
              value={because}
              maxLength={320}
              placeholder="我看到的信号…"
              onChange={(e) => why(e.target.value)}
            />
            <textarea
              aria-label="另一种解释"
              value={alternative}
              maxLength={320}
              placeholder="同一信号的另一种解释…"
              onChange={(e) => other(e.target.value)}
            />
            <button
              className="cwPrimary"
              disabled={!because.trim() || !alternative.trim()}
              onClick={() => {
                persist([
                  {
                    anchor: w.log.at(-1)?.id || '',
                    after: w.log.length,
                    who,
                    to,
                    because,
                    alternative,
                    date: Date.now(),
                    reflection: '',
                  },
                  ...bets,
                ])
                why('')
                other('')
              }}
            >
              封存预测
            </button>
            <p>按存档和座位保存在本浏览器，不发送给角色。同屏使用者能查看记录。</p>
            {warning && <p role="alert">本地保存失败，请保留一份自己的记录。</p>}
            {bets.map((f, i) => {
              const tail = w.log.slice(f.after).filter((x) => x.kind !== 'rating')
              const cut = tail.findIndex((x) => x.kind === 'meet')
              const viewed = tail.slice(0, cut < 0 ? 3 : Math.min(cut, 3))
              const hit = viewed.find(
                (x) =>
                  x.kind === 'speech' &&
                  x.who === f.who &&
                  (f.to === 'any' || (f.to === '*' ? x.to === '*' : addressedTo(x).includes(f.to))),
              )
              const status = hit
                ? '出现了'
                : viewed.length === 3
                  ? '未出现'
                  : cut >= 0
                    ? '提前结束'
                    : '待观察 ' + viewed.length + '/3'
              return (
                <div className="labBet" key={f.date}>
                  <small>
                    第 {f.after} 条之后　·　{status}
                  </small>
                  <h3>
                    {nameOf(w, f.who)} → {f.to === 'any' ? '任意对象' : nameOf(w, f.to)}
                  </h3>
                  <p>{f.because}</p>
                  <p>另一种可能　{f.alternative}</p>
                  {viewed.map((e) => (
                    <RecordLink
                      key={e.id}
                      r={{ e, pos: w.log.indexOf(e) + 1 }}
                      {...{ w, replay }}
                    />
                  ))}
                  {viewed.length > 0 && (
                    <textarea
                      aria-label="修正我的判断"
                      maxLength={350}
                      value={f.reflection}
                      placeholder="看到这些以后，我会怎样修正？"
                      onChange={(e) =>
                        persist(
                          bets.map((x, j) => (i === j ? { ...x, reflection: e.target.value } : x)),
                        )
                      }
                    />
                  )}
                </div>
              )
            })}
          </section>
          <section className="labBlock">
            <h2>值得核对的现象</h2>
            {!s.insights.length && <p>这里还没有足够的公开发言。回到现场，从一句话开始。</p>}
            {s.insights.map(([id, fact, alt, test, evidence]) => (
              <article className="labHypothesis" key={id}>
                <a href={libraryLink(id)}>
                  {catalog[id].name}
                  <ChevronRight size={14} />
                </a>
                <h3>{fact}</h3>
                <p>{alt}</p>
                <p>
                  <b>试一下</b>　{test}
                </p>
                {!!evidence.length && (
                  <details>
                    <summary>查看 {evidence.length} 条依据</summary>
                    <div className="labRecordList">
                      {evidence.map((r) => (
                        <RecordLink key={r.e.id} r={r} {...{ w, replay }} />
                      ))}
                    </div>
                  </details>
                )}
              </article>
            ))}
          </section>
        </div>
      </div>
    </div>
  )
}
