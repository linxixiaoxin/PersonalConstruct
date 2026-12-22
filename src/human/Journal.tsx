import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Avatar, Sheet } from './Common'
import { label, type Save } from './book'
import { circles, complete, mood, outcome, play, words, wishes, type State } from './sim'

type Props = {
  run: Save
  s: State
  entries: Save[]
  tab: string
  show: (t: string) => void
  at: number
  seek: (i: number) => void
  close: () => void
  numbers: boolean
  finished: boolean
  refork: (i: number) => void
}
export function Journal({
  run,
  s,
  entries,
  tab,
  show,
  at,
  seek,
  close,
  numbers,
  finished,
  refork,
}: Props) {
  const {
    story: { cast, chapters, threads },
    others,
    role,
  } = s
  const comparisons = entries.filter((e) => e.id !== run.id && e.world === run.world)
  const [compare, pick] = useState(comparisons.find((e) => e.id === run.parent)?.id || '')
  const other = comparisons.find((e) => e.id === compare)
  const [lens, setLens] = useState(-1)
  const [time, move] = useState(run.turns.length)
  const history = play({ ...run, turns: run.turns.slice(0, time) })
  const links = circles(history)
  const tabs = ['经历', '传闻', '关系', ...(finished ? ['另一面'] : [])]
  const m = s.timeline[at]
  const selector = (
    <div className="hmNumbers">
      {s.timeline.map((_, i) => (
        <button
          key={i}
          aria-label={'看第' + (i + 1) + '夜'}
          aria-current={at === i ? 'step' : undefined}
          onClick={() => seek(i)}
        >
          {i + 1}
        </button>
      ))}
    </div>
  )
  return (
    <Sheet title="我的手记" close={close}>
      <div className="hmTabs">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => show(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === '经历' && (
        <>
          {selector}
          <h3>
            第 {at + 1} 夜 · {chapters[at][0]}
          </h3>
          <p>“{chapters[at][2]}”</p>
          <Record run={run} at={at} s={s} />
          {m.reply && role !== -2 && (
            <button className="hmPrimary" onClick={() => refork(at)}>
              <RotateCcw size={16} />
              从这一夜改选，保留原路线
            </button>
          )}
          {comparisons.length > 0 && (
            <>
              <h3>对照另一条路线</h3>
              <select value={compare} aria-label="对照路线" onChange={(e) => pick(e.target.value)}>
                <option value="">选择同一个世界里的故事</option>
                {comparisons.map((r, i) => (
                  <option key={r.id} value={r.id}>
                    {r.id === run.parent ? '原路线 · ' : ''}#{comparisons.length - i} {label(r)} ·{' '}
                    {complete(r) ? outcome(play(r)).group[0] : '第' + r.turns.length + '夜'}
                  </option>
                ))}
              </select>
              {other &&
                (other.turns[at] ? (
                  <Record run={other} s={play(other)} at={at} />
                ) : (
                  <p>这条路线还没走到这一夜。</p>
                ))}
            </>
          )}
        </>
      )}
      {tab === '传闻' && (
        <>
          <p>
            {finished
              ? '现在可以对照原话与每一次转述。'
              : '听到的说法可能有误。散场后找本人核实，再决定是否公开。'}
          </p>
          {s.news
            .slice(0, s.topic + 1)
            .map((n, i) => {
              const [start, owner, title] = threads[i]
              return (
                <div className="hmAction" key={i}>
                  <small>
                    第 {start} 夜 ·{' '}
                    {
                      { active: '未决', told: '已澄清', leaked: '未获同意便公开', held: '约定保密' }[
                        n.status
                      ]
                    }
                  </small>
                  <h3>{title}</h3>
                  <p>
                    {n.seen < 0
                      ? '还没听见确切说法。'
                      : (n.verified
                          ? '本人原话'
                          : n.source >= 0
                            ? cast[n.source].name + '转述'
                            : '桌边听说') +
                        ' · “' +
                        words(s, i, n.seen) +
                        '”'}
                  </p>
                  {finished && (
                    <>
                      <p>
                        {cast[owner].name}最初说的是，“{words(s, i, 0)}”
                      </p>
                      {n.path.map((line, j) => (
                        <p className="hmEcho" key={j}>
                          {line}
                        </p>
                      ))}
                    </>
                  )}
                </div>
              )
            })
            .reverse()}
        </>
      )}
      {tab === '关系' && (
        <>
          <label>
            截至第 {time} 夜
            <input
              aria-label="关系时间轴"
              type="range"
              min="1"
              max={run.turns.length}
              value={time}
              onChange={(e) => move(+e.target.value)}
            />
          </label>
          {role !== -2 && (
            <>
              <h3>他们眼中的你</h3>
              {!numbers && <small>在场景中切换到观察模式，可以查看模拟数值。</small>}
              {others.map((i) => {
                const t = history.ties[i]
                return (
                  <div className="hmQuote hmFate" key={i}>
                    <Avatar p={cast[i]} size={32} />
                    <div>
                      {cast[i].name} · {mood(t)} {t.invited ? ' · 有约' : ''}
                      {numbers && (
                        <small>
                          信任 {t.trust}　亲近 {t.near}　尊重 {t.respect}　安心 {t.ease}
                        </small>
                      )}
                    </div>
                  </div>
                )
              })}
            </>
          )}
          <h3>他们之间</h3>
          {!links.length && <p>还没看到谁在一起行动。</p>}
          {links.map(({ a, b, v }) => (
            <div className="hmBond" key={a + '-' + b}>
              {cast[a].name}
              <span className={v < 0 ? 'cool' : ''}>
                {v >= 2 ? '常结伴' : v < 0 ? '疏远' : '靠近'}
                {numbers ? ' ' + v : ''}
              </span>
              {cast[b].name}
            </div>
          ))}
        </>
      )}
      {tab === '另一面' && finished && (
        <>
          <p>同一夜，换个人看。选择一个人，只看当时与这个人有关的私事。</p>
          <select value={lens} aria-label="选择回看视角" onChange={(e) => setLens(+e.target.value)}>
            <option value={-1}>全知视角</option>
            {cast.map((p, i) => (
              <option key={i} value={i}>
                {p.name}
              </option>
            ))}
          </select>
          {lens >= 0 && (
            <div className="hmAction">
              <p>“{cast[lens].secret}”</p>
              <small>
                想要{cast[lens].wish}，怕{cast[lens].fear}。
              </small>
            </div>
          )}
          {s.timeline.map((beat, i) => {
            const secrets = beat.hidden.filter((x) => lens === -1 || x.who.includes(lens))
            if (!secrets.length) return null
            return (
              <div className="hmAction" key={i}>
                <button
                  onClick={() => {
                    seek(i)
                    show('经历')
                  }}
                >
                  第 {i + 1} 夜 · {chapters[i][0]} →
                </button>
                {secrets.map((v, j) => (
                  <p key={j}>{v.line}</p>
                ))}
              </div>
            )
          })}
        </>
      )}
    </Sheet>
  )
}
function Record({ run, s, at }: { run: Save; s: State; at: number }) {
  const t = run.turns[at],
    m = s.timeline[at]
  const { cast, chapters } = s.story
  const wish =
    run.turns
      .slice(0, at + 1)
      .reverse()
      .find((x) => x.wish !== undefined)?.wish ?? run.wish
  return (
    <div className="hmAction">
      <small>
        {label(run)}　{run.role === -2 ? '' : wishes[wish][0]}　
        {t.seat !== undefined && t.seat >= 0 ? '坐在' + cast[t.seat].name + '身边' : ''}
      </small>
      {m.arrival.map((v, i) => (
        <p className="hmEcho" key={i}>
          {v}
        </p>
      ))}
      {t.pick === undefined ? (
        <p>还没作出回应。</p>
      ) : (
        <>
          <p>{m.choices[t.pick][0]}</p>
          <p>
            {m.reply?.title} · “{m.reply?.line}”
          </p>
          {m.actions.map((a, i) => (
            <p key={i}>
              {a.title} · {a.line}
            </p>
          ))}
          {m.public.map((a, i) => (
            <p key={i}>{a}</p>
          ))}
          {s.timeline[at + 2]?.arrival[0] && (
            <p className="hmNews">两夜后　{s.timeline[at + 2].arrival[0]}</p>
          )}
        </>
      )}
    </div>
  )
}
