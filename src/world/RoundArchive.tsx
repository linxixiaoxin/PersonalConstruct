import { useState, useEffect } from 'react'
import { Face } from '../Views'
import data from './test-rounds.json'
import season from './season.json'
import sample from './v37-sample.json'
import { SeasonPanel, type Season } from './SeasonPanel'
import './round-archive.css'
import { Record47 } from './Record47'
import { Record48 } from './Record48'

type Line = {
  who: string
  to: string
  body: string
  note?: string
  kind: string
  affect?: string
  ref: number
  refNight?: number
}
type Run = {
  key: string
  model: string
  calls: number
  names: Record<string, string>
  opening: { who: string; body: string }[]
  lines: Line[]
}
const runs: Run[] = [...data].reverse()
const nights: (Run & Season)[] = season
const stats = {
  turns: nights.reduce((n, r) => n + r.lines.length, 0),
  links: nights.reduce(
    (sum, r) => sum + r.lines.filter((e) => e.refNight && e.refNight < r.night).length,
    0,
  ),
  calls: nights.reduce((n, r) => n + r.calls + r.nightCalls, 0),
}
const titles: Record<string, string> = {
  before: '初测 · 接话习惯',
  after: '二测 · 言外之意',
  review: '三测 · 话题交错',
  final: '终测 · 自主围坐',
}
const observations: Record<string, string> = {
  before: '几个人从沉默谈到会议记录。留意他们有多常先引用对方，再讲一件相似的事。',
  after:
    '第 17 轮，张孤单把话题拉回蓝妈妈没说完的那半句。第 28 至 30 轮连续出现动作，第 32 轮出现了角色编号 X，保留当时的输出。',
  review:
    '开头的跳转有些突然。第 22 轮，高热忱刚答应讲自己的事，递水又把大家的注意力带走了。到第 31 轮才轮到他。',
  final:
    '打开潜台词，对照每个人说出口和没说出口的部分。发言下方的回看链接可以跳转到角色记起的那句话。',
}
const params = () => new URLSearchParams(location.hash.slice(1))
export default function RoundArchive() {
  const [key, select] = useState(params().get('run'))
  const current = nights.find((r) => r.key === (key || 'night1'))
  const run = current || runs.find((r) => r.key === key) || runs[0]
  const [who, filter] = useState(''),
    [inner, show] = useState(false),
    [at, mark] = useState(0)
  const name = (id: string) => run.names[id] || '全组'
  function openNight(n: number, turn = 0) {
    const r = nights[n - 1]
    if (!r) return
    if (turn) filter('')
    select(r.key)
    mark(turn)
    history.replaceState(null, '', '#world=rounds&run=' + r.key + (turn ? '&turn=' + turn : ''))
    if (!turn) window.scrollTo(0, 0)
    else
      requestAnimationFrame(() =>
        document.getElementById('turn-' + turn)?.scrollIntoView({ block: 'center' }),
      )
  }
  function jump(i: number) {
    filter('')
    mark(i)
    history.replaceState(null, '', '#world=rounds&run=' + run.key + '&turn=' + i)
    requestAnimationFrame(() =>
      document.getElementById('turn-' + i)?.scrollIntoView({ block: 'center' }),
    )
  }
  useEffect(() => {
    document.title = '测试轮次 · 忘忧十二夜'
    const i = Number(params().get('turn'))
    if (i > 0 && i <= run.lines.length) jump(i)
  }, [run.key])
  return (
    <main className="roundArchive">
      <nav>
        <a href="#world=live">← 团体现场</a>
        <span>忘忧十二夜　/　围坐记录</span>
      </nav>
      <h1>测试轮次</h1>
      <Record48 />
      <Record47 />
      <header>
        <small>真实 API　·　{run.model}</small>
        <h2>早期测试档案</h2>
        <p>
          {current
            ? '同一份存档，十二次连续聚会。共 ' +
              stats.turns +
              ' 轮对话，11 次 API 散场，含重试共 ' +
              stats.calls +
              ' 次请求。'
            : '同一段开场，四次独立围坐。'}
          对白和潜台词均为虚构演绎。回看不会调用模型或改动存档。
        </p>
      </header>
      <details className="raLab" open={params().get('lab') === '37'}>
        <summary>V3.7　同一开场的两次推演 · 对照原话</summary>
        <p>
          前四句为固定开场，接下来两句由 DeepSeek Flash
          生成并在两版复用。其余对白由本地引擎接续。两次编辑评审各调用一次模型，评分仅针对本样本。Q、H、Z
          分别指权灵感、韩教育、张孤单。
        </p>
        <a href="#world=experiment">进入自动实验室 ↗</a>
        <div className="raCompare">
          {sample.map((x, i) => (
            <div key={i}>
              <b>
                {i ? '调整后' : '调整前'} · 评审 {x.score}
              </b>
              <p>{x.reason}</p>
            </div>
          ))}
        </div>
        {sample[0].log.map((e, i) => (
          <div className="raCompare" key={i}>
            {(sample[1].log[i].body === e.body && sample[1].log[i].name === e.name
              ? [e]
              : sample.map((x) => x.log[i])
            ).map((line, k) => (
              <div key={k}>
                <small>
                  {line.name} · {line.source}
                </small>
                <div>{line.body}</div>
              </div>
            ))}
          </div>
        ))}
      </details>
      <div className="seasonMode">
        <button aria-pressed={!!current} onClick={() => openNight(1)}>
          十二夜连续实测
        </button>
        <button
          aria-pressed={!current}
          onClick={() => {
            select('final')
            filter('')
            mark(0)
            history.replaceState(null, '', '#world=rounds&run=final')
          }}
        >
          早期四组 · 110 轮
        </button>
      </div>
      {current ? (
        <>
          <div className="seasonNights">
            {nights.map((n) => (
              <button
                key={n.key}
                aria-pressed={current.key === n.key}
                onClick={() => openNight(n.night)}
              >
                第 {n.night} 夜
              </button>
            ))}
          </div>
          <aside>
            <b>
              第 {current.night} 夜　{current.lines.length} 轮
            </b>{' '}
            · {current.calls} 次对话请求
            {current.nightCalls ? ' · ' + current.nightCalls + ' 次散场请求' : ''}
            <small>未通过校验的请求不计入对白。散场后的日记与私聊可在下一夜查看。</small>
            <details>
              <summary>全程 {stats.links} 条跨夜引用 · 观察线索</summary>
              <p>
                八名成员都有发言，带领者全程旁听。蓝妈妈和许不知前后谈了好几夜练舞的视频。权灵感在告别时又想起三夜前问董英才的话。点击对白下方的回看链接，可核对模型引用的具体轮次。
              </p>
              <button className="raRef" onClick={() => openNight(12, 10)}>
                查看第十二夜最后一轮 ↗
              </button>
            </details>
          </aside>
          <SeasonPanel run={current} name={name} />
        </>
      ) : (
        <>
          <div className="raRuns">
            {runs.map((r) => (
              <button
                key={r.key}
                aria-pressed={run.key === r.key}
                onClick={() => {
                  select(r.key)
                  filter('')
                  mark(0)
                  history.replaceState(null, '', '#world=rounds&run=' + r.key)
                  window.scrollTo(0, 0)
                }}
              >
                <b>{titles[r.key]}</b>
                <span>
                  {r.lines.length} 轮 · {r.calls} 次请求
                </span>
              </button>
            ))}
          </div>
          <aside>
            {observations[run.key]}
            {run.calls > run.lines.length && (
              <small>
                其中 {run.calls - run.lines.length} 次请求未形成有效回应，重试时沿用之前的现场。
              </small>
            )}
          </aside>
        </>
      )}
      {run.opening.length > 0 && (
        <details key={run.key}>
          <summary>展开固定开场 · 4 句，未计入测试轮次</summary>
          {run.opening.map((e, i) => (
            <p key={i}>
              <b>{name(e.who)}　</b>
              {e.body}
            </p>
          ))}
        </details>
      )}
      <div className="raTools">
        <select value={who} aria-label="筛选发言人" onChange={(e) => filter(e.target.value)}>
          <option value="">全部成员</option>
          {Object.entries(run.names).map(([id, n]) => (
            <option value={id} key={id}>
              {n} · {run.lines.filter((l) => l.who === id).length}
            </option>
          ))}
        </select>
        <select aria-label="跳到轮次" value={at} onChange={(e) => jump(+e.target.value)}>
          <option value={0} disabled>
            跳到轮次
          </option>
          {run.lines.map((e, i) => (
            <option key={i} value={i + 1}>
              第 {i + 1} 轮 · {name(e.who)}
            </option>
          ))}
        </select>
        <button aria-pressed={inner} onClick={() => show(!inner)}>
          {inner ? '收起潜台词' : '看潜台词'}
        </button>
      </div>
      {who && !run.lines.some((e) => e.who === who) && <p>本次围坐中，{name(who)}没有开口。</p>}
      {run.lines.map(
        (e, i) =>
          (!who || e.who === who) && (
            <article
              id={'turn-' + (i + 1)}
              className={at === i + 1 ? 'selected' : ''}
              key={run.key + i}
            >
              <Face id={e.who} size={42} />
              <div>
                <div className="raTop">
                  <b>{name(e.who)}</b>
                  <span>→ {name(e.to)}</span>
                  <button onClick={() => jump(i + 1)}>第 {i + 1} 轮</button>
                </div>
                <p className={e.kind === 'speech' ? '' : 'acting'}>
                  {e.kind === 'speech' ? '' : e.kind === 'silent' ? '停顿 · ' : '动作 · '}
                  {e.body}
                </p>
                {inner && e.note && (
                  <div className="raNote">
                    <b>{e.affect || '心声'}</b>　{e.note}
                  </div>
                )}
                {e.ref > 0 && (
                  <button
                    className="raRef"
                    onClick={() => (e.refNight ? openNight(e.refNight, e.ref) : jump(e.ref))}
                  >
                    ↖ 回看
                    {e.refNight && e.refNight !== current?.night
                      ? '第 ' + e.refNight + ' 夜 · '
                      : ''}
                    第 {e.ref} 轮
                  </button>
                )}
              </div>
            </article>
          ),
      )}
      {current && (
        <div className="seasonMode">
          <button disabled={current.night === 1} onClick={() => openNight(current.night - 1)}>
            上一夜
          </button>
          <button disabled={current.night === 12} onClick={() => openNight(current.night + 1)}>
            下一夜 →
          </button>
        </div>
      )}
      <footer>
        <button onClick={() => window.scrollTo(0, 0)}>↑ 回到测试轮次</button>
        <a href="#world=live">进入团体现场 →</a>
      </footer>
    </main>
  )
}
