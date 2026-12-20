import { useMemo } from 'react'
import { ChevronRight, LockKeyhole } from 'lucide-react'
import { Face } from '../Views'
import type { Props } from '../Views'
import { byNight, names, night, titles } from '../model'
import type { Position } from '../model'
import { cast } from '../people/schema'
import type { Person } from '../people/schema'
import { snapshot } from '../people/model'
import { colors, ribbon, countRows, behavior } from './plot'
import { juryOrder, verdicts, guide, jurors, isFree, changedAt, profilesURL } from './jury'

const rows = byNight.slice(1).map((x) => x.flatMap((t) => t.events))
export function Atlas({
  props,
  page,
  research,
  pick,
  progress,
  expand,
}: {
  props: Props
  page: number
  research: boolean
  pick: (v: number, opts?: Partial<Position>) => void
  progress: () => void
  expand?: (v?: Position) => void
}) {
  const { p, s, go, list } = props
  const jury = p.view === 6,
    n = p.col || (jury ? 1 : s.night || 1)
  const selected = [p.a, p.b].filter(Boolean)
  const focus = (id: string) => {
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected.slice(0, 1), id]
    go({ a: next[0] || '', b: next[1] || '' })
  }
  const v = verdicts[jury ? n - 1 : 0]
  const lens = snapshot(list, n)
  const series = useMemo(
    () => cast.map((id) => rows.map((row) => countRows(row, id, p.metric))),
    [p.metric],
  )
  const max = Math.max(...series.flat())
  const metric = p.metric
  const cols = jury ? 8 : 12
  const end = rows[n - 1].at(-1)!
  const unlocked = lens.knows([end.id])
  const ids = jury ? juryOrder.map(String) : [...cast]
  return (
    <article className="atPage">
      <div className="atTop">
        <div>
          <small>{jury ? '十二名陪审员　/　八个节点 · 含剧透' : '九位成员　/　十二夜'}</small>
          <h1>{jury ? '一票异议，如何走到一致' : '九个人的十二夜'}</h1>
        </div>
        {jury ? (
          <button className="primary" onClick={() => pick(5)}>
            读忘忧十二夜
          </button>
        ) : (
          <div className="atFilters">
            {[undefined, 'listen', 'moves'].map((m, i) => (
              <button
                key={i}
                onClick={() => go({ metric: m as Position['metric'] })}
                className={m === metric ? 'on' : ''}
              >
                {['谁在说', '谁被回应', '互动方式'][i]}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="atSplit">
        <div className="atChart">
          <p>
            {jury
              ? '绿为主张无罪，陶红为主张有罪。圆点标出改变立场的时刻。'
              : metric === 'moves'
                ? '按当夜有依据的一个互动片段标记。空格表示超出进度或缺少依据。'
                : '带宽表示' +
                  (metric === 'listen'
                    ? '当夜被指名说话的记录数。多人对象分别计入。'
                    : '当夜发言的记录数。') +
                  ' 全书仅展示次数，具体内容跟随阅读进度。'}
          </p>
          <div className="atLanes">
            <div className="atLane atIndex">
              <button onClick={() => go({ a: '', b: '' })}>{p.a ? '清除选择' : '全体'}</button>
              <div>
                {Array.from({ length: cols }, (_, i) => (
                  <button
                    className={n === i + 1 ? 'on' : ''}
                    onClick={() => go({ col: i + 1 })}
                    key={i}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
            {ids.map((id, k) => (
              <div
                key={id}
                className={
                  'atLane ' +
                  (jury ? 'jury ' : '') +
                  (selected.length && !selected.includes(id) ? 'faint' : '')
                }
              >
                <button
                  className="atPerson"
                  aria-pressed={selected.includes(id)}
                  onClick={() => focus(id)}
                >
                  {jury ? (
                    <>{id} 号</>
                  ) : (
                    <>
                      <Face id={id} size={31} />
                      {names[id]}
                    </>
                  )}
                </button>
                <div>
                  {!jury && metric !== 'moves' && (
                    <svg viewBox="0 0 960 40" preserveAspectRatio="none">
                      <path fill={colors[k]} d={ribbon(series[k], max)} />
                    </svg>
                  )}
                  {Array.from({ length: cols }, (_, i) => {
                    const move =
                      !jury && metric === 'moves' ? lens.at(id as Person, i + 1)?.move : undefined
                    const fill = jury
                      ? isFree(+id, i)
                        ? '#468675'
                        : '#ba7054'
                      : move
                        ? behavior[move][2]
                        : ''
                    const title = jury
                      ? verdicts[i].title +
                        ' · ' +
                        id +
                        '号' +
                        (isFree(+id, i) ? '主张无罪' : '主张有罪')
                      : names[id] +
                        ' · ' +
                        night(i + 1) +
                        ' · ' +
                        (metric === 'moves'
                          ? move
                            ? behavior[move][1]
                            : '暂无可见记录'
                          : series[k][i] + ' 次')
                    return (
                      <button
                        key={i}
                        title={title}
                        aria-label={title}
                        className={i === n - 1 ? 'on' : ''}
                        onClick={() => go({ col: i + 1, a: p.a || id })}
                      >
                        {fill ? (
                          <i style={{ backgroundColor: fill }}>
                            {move ? behavior[move][0] : changedAt(+id, i) ? '●' : ''}
                          </i>
                        ) : (
                          metric !== 'moves' && i === n - 1 && <b>{series[k][i]}</b>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <p>点名字选择最多两人，点列或用 ← → 切换{jury ? '节点' : '夜晚'}。</p>
        </div>
        <section className="atNote">
          {jury ? (
            <>
              <small>
                节点 {n}　/　{v.title}
              </small>
              <h2>{v.ask}</h2>
              <div className="atRatio">
                <span style={{ width: (v.free.length / 12) * 100 + '%' }} />
              </div>
              <b>
                无罪 {v.free.length}　·　有罪 {12 - v.free.length}
              </b>
              <p>{v.scene}</p>
              <p>{v.reading}</p>
              <button
                className="atLink"
                onClick={() => go({ a: String(v.pair[0]), b: String(v.pair[1]) })}
              >
                对读 {v.pair.join(' 号与 ')} 号 <ChevronRight size={14} />
              </button>
              {selected.map((id) => (
                <section key={id}>
                  <h3>
                    {id} 号 · {jurors[+id][0]}
                  </h3>
                  <p>{jurors[+id][1]}</p>
                  <p>{jurors[+id][2]}</p>
                </section>
              ))}
              <p>
                按舞台剧整理，图中为公开立场的节点快照，含表决之间的变化。
                <a href={guide(v.part)} target="_blank" rel="noreferrer">
                  情节核对 ↗
                </a>
                　
                <a href={profilesURL} target="_blank" rel="noreferrer">
                  人物资料 ↗
                </a>
              </p>
            </>
          ) : (
            <>
              <button className="atLink" onClick={progress}>
                {research ? '全书研读' : '读至第 ' + page + ' 页'} <ChevronRight size={14} />
              </button>
              <h2>
                {night(n)}
                {unlocked ? ' · ' + titles[n] : ''}
              </h2>
              {(selected.length
                ? selected
                : [...cast]
                    .sort((a, b) => series[cast.indexOf(b)][n - 1] - series[cast.indexOf(a)][n - 1])
                    .slice(0, 2)
              ).map((id) => {
                const state = lens.at(id as Person)
                const toward = selected.find((x) => x !== id)
                const idea = toward
                  ? lens.history(id as Person, toward as Person).at(-1)
                  : undefined
                return (
                  <section key={id}>
                    <h3>
                      {names[id]}　
                      <small>
                        {metric === 'listen' ? '被指名' : '发言'}{' '}
                        {series[cast.indexOf(id as Person)][n - 1]} 次
                      </small>
                    </h3>
                    {state && (
                      <p>
                        {state.title}。{state.thought}
                      </p>
                    )}
                    {idea && (
                      <p>
                        看{names[toward!]} · {idea.kind === 'said' ? '表达' : '推读'}　
                        {idea.thought}
                      </p>
                    )}
                  </section>
                )
              })}
              {!unlocked && (
                <p>
                  <LockKeyhole size={14} /> 这一夜还没读完。可以保留当前进度，临时展开全书。
                </p>
              )}
              {!unlocked && expand ? (
                <button className="primary" onClick={() => expand(p)}>
                  展开全书变化
                </button>
              ) : (
                <button
                  className="primary"
                  onClick={() => pick(4, { a: p.a || 'X', b: p.b, desk: p.b ? 'pair' : 'mind' })}
                >
                  {p.b ? '彼此眼中' : '人物模型'} <ChevronRight size={15} />
                </button>
              )}
              <button className="atLink" onClick={() => pick(3, { a: p.a || 'X' })}>
                变化解读 <ChevronRight size={14} />
              </button>
            </>
          )}
        </section>
      </div>
    </article>
  )
}
