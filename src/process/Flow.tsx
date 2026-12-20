import { useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, GitCompareArrows, Orbit } from 'lucide-react'
import { ids, night, names, byNight, type EventRow } from '../model'
import type { Props } from '../Views'
import { theories } from '../study/theories'
import { turns } from './turns'
import { threads, focusByNight } from './threads'
import { anchor, eventNight, Evidence, within } from './Evidence'

// Compare observed directions only. These are neither outcome ratings nor diagnoses.
export function measures(items: EventRow[]) {
  const directed = items.filter(
    (x) =>
      x.kind === '>' &&
      x.who.length === 1 &&
      x.to.length === 1 &&
      ids.includes(x.who) &&
      ids.includes(x.to) &&
      x.who !== x.to,
  )
  const center = directed.filter((x) => x.to === 'T' || x.who === 'T')
  const peers = directed.filter((x) => x.who !== 'T' && x.to !== 'T')
  const roundtrips = peers.filter((x) => x.reply && peers.some((y) => y.id === x.reply))
  const links = new Set(peers.map((x) => [x.who, x.to].sort().join('')))
  return [
    {
      label: '带领者参与',
      value: center.length,
      base: directed.length,
      rows: center,
      unit: '条',
      note: '单人对单人的发言中，有一方是带领者的记录。',
    },
    {
      label: '同伴往返',
      value: roundtrips.length,
      base: peers.length,
      rows: roundtrips,
      unit: '条',
      note: '成员间单人对单人的发言中，紧接上句、方向互换的回话。点记录核对前一句。',
    },
    {
      label: '对话覆盖',
      value: links.size,
      base: 28,
      rows: peers,
      unit: '对',
      note: '八位成员的 28 种组合里，当夜有单向或双向直接发言的组合。每对只计一次，下列列出相关发言。',
    },
  ]
}

export function Flow(props: Props) {
  const { list, s, go, jump, base } = props
  const [metric, setMetric] = useState(0)
  const [topic, setTopic] = useState(-1)
  const group = byNight.map((_, n) => (n ? list.filter((x) => eventNight(x) === n) : []))
  const series = group.map((r) => measures(r)[metric])
  const ready = (n: number) => within(turns[n - 1].proof, list)
  const n = s.night || group.findIndex((arr) => arr.length)
  const switchTo = (i: number) => {
    const x = ready(i) ? anchor(turns[i - 1].proof[0]) : group[i][0]
    jump(x.id, 2, { study: 'flow', fine: true, panel: 0 })
  }
  if (n < 1)
    return (
      <div className="studyBody scroll">
        <h3>从第一夜开始观察</h3>
        <p>访谈发生在团体外。进入第一夜后，才能对照成员之间的发言和全组的回应。</p>
      </div>
    )
  const t = turns[n - 1],
    open = ready(n),
    m = series[n],
    previous = series[n - 1]
  const steps = threads[topic]?.steps.filter(([i]) => ready(i)) || []
  const selectThread = (i: number) => {
    setTopic(i)
    if (i < 0) return
    const shown = threads[i].steps.filter(([j]) => ready(j))
    const stop = shown.filter(([j]) => j <= n).at(-1) ?? shown[0]
    if (stop && stop[0] !== n) switchTo(stop[0])
  }
  const lens = threads[steps.some(([i]) => n === i) ? topic : focusByNight[n]]
  const k = lens.steps.findIndex(([i]) => i === n)
  const prev = lens.steps[k - 1],
    next = lens.steps[k + 1]
  const canCompare = prev && ready(prev[0])
  const readNight = (i: number) => {
    switchTo(i)
    document.querySelector('.flow')?.scrollTo(0, 0)
  }
  const trace = turns.map((turn, i) => ({ turn, i: i + 1 })).filter(({ i }) => ready(i))
  const figure = (i: number) =>
    series[i].base ? Math.round((series[i].value * 100) / series[i].base) + '%' : '—'
  const label = (i: number) =>
    night(i) + ' · ' + series[i].label + ' ' + series[i].value + ' / ' + series[i].base
  const complete = (i: number) => group[i].length === byNight[i].flatMap((s) => s.events).length
  const partial = group[n].some((x) => x.end > base)
  return (
    <div className="studyBody scroll flow" role="region" aria-label="动力流变">
      <div className="processHeading">
        <b>沿着同一个难题看变化</b>
        <small>选一个角度，比较前后两次回应</small>
      </div>
      <div className="threadSelect">
        <button aria-pressed={topic < 0} onClick={() => selectThread(-1)}>
          全部
        </button>
        {threads.map((item, i) => (
          <button key={i} aria-pressed={topic === i} onClick={() => selectThread(i)}>
            {item.label}
          </button>
        ))}
      </div>
      {topic >= 0 && <p className="studyHint">{threads[topic].ask}</p>}
      {topic >= 0 && !steps.length && <p>已读范围内尚无这一主题的完整转折。</p>}
      {open ? (
        <article key={n}>
          <section className="processLead">
            <small>
              {night(n)} · {t.title}　阅读假设
            </small>
            <h3>{t.ask}</h3>
            <p>{t.pressure}</p>
            <p>
              <b>团体怎样回应　</b>
              {t.shift}
            </p>
            <p className="challenge">{t.counter}</p>
          </section>
          {k >= 0 && (!prev || canCompare) && (
            <section className="crossNight" key={lens.label}>
              <div className="processHeading">
                <b>
                  {lens.label} · {canCompare ? night(prev[0]) + ' → ' : ''}
                  {night(n)}
                </b>
                <small>{lens.steps[k][1]}</small>
              </div>
              <p>{lens.steps[k][2]}</p>
              <div className="sectionLinks">
                {canCompare && (
                  <button className="textbtn" onClick={() => readNight(prev[0])}>
                    <ChevronLeft size={14} />
                    {night(prev[0])} · {prev[1]}
                  </button>
                )}
                {next && ready(next[0]) && (
                  <button className="textbtn" onClick={() => readNight(next[0])}>
                    {night(next[0])} · {next[1]}
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
              {canCompare && (
                <details className="exchange">
                  <summary>对读两夜的现场依据</summary>
                  {[prev[0], n].map((i) => (
                    <div key={i}>
                      <b>
                        {night(i)} · {turns[i - 1].title}
                      </b>
                      <Evidence props={props} rows={turns[i - 1].proof.map(anchor)} />
                    </div>
                  ))}
                </details>
              )}
            </section>
          )}
          <div className="processLinks">
            <button
              onClick={() =>
                jump(t.proof[0], 1, { a: t.pair[0], b: t.pair[1], relation: 'dyad', panel: 0 })
              }
            >
              <GitCompareArrows size={14} />
              {names[t.pair[0]]}与{names[t.pair[1]]}
            </button>
            <button onClick={() => go({ study: 'theory/' + t.theory }, true)}>
              <Orbit size={14} />
              {theories[t.theory].name}
            </button>
          </div>
          <details className="exchange">
            <summary>沿 {t.proof.length} 个动作回看这次转折</summary>
            <Evidence props={props} rows={t.proof.map(anchor)} />
          </details>
        </article>
      ) : (
        <p className="studyHint">
          本夜的关键动作还未读全，暂时只展示可见记录。完整解读随进度开放。
        </p>
      )}
      <div className="processHeading">
        <b>{topic < 0 ? '十二夜转折' : threads[topic].label + '的变化'}</b>
        <small>按已读范围</small>
      </div>
      <div className="groupTrail">
        {(topic < 0 ? trace.map(({ i, turn }) => [i, turn.title] as const) : steps).map(
          ([i, title]) => (
            <button key={i} aria-pressed={n === i} onClick={() => readNight(i)}>
              <small>{night(i)}</small>
              <span>
                <b>{title}</b>
                <small>{turns[i - 1].ask}</small>
              </span>
              <ChevronRight size={14} />
            </button>
          ),
        )}
      </div>
      <div className="processHeading">
        <b>十二夜的互动结构</b>
        <small>同一指标，逐夜对读</small>
      </div>
      <div className="measureSwitch">
        {measures([]).map((x, i) => (
          <button key={i} aria-pressed={metric === i} onClick={() => setMetric(i)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="processPlot">
        {series.slice(1).map((d, k) => {
          const i = k + 1,
            enabled = !!group[i].length
          return (
            <button
              key={i}
              aria-pressed={n === i}
              aria-label={enabled ? label(i) : night(i) + ' · 未读'}
              disabled={!enabled}
              onClick={() => {
                if (!steps.some(([j]) => j === i)) setTopic(-1)
                readNight(i)
              }}
            >
              <span>{enabled && d.base ? Math.round((100 * d.value) / d.base) : '·'}</span>
              <i>
                <b style={{ height: enabled && d.base ? (d.value * 100) / d.base + '%' : '0%' }} />
              </i>
              <span>
                {i}
                {enabled && !complete(i) ? '*' : ''}
              </span>
            </button>
          )
        })}
      </div>
      <div className="processHeading">
        <b>
          {night(n)}　{m.value} / {m.base} {m.unit}　{figure(n)}
        </b>
        <small>
          {n > 1 && previous.base ? '上夜 ' + figure(n - 1) + ' · ' : ''}柱高为占比（%）
        </small>
      </div>
      <p className="studyHint">
        {m.note}
        {group.some((r, i) => r.length && !complete(i)) ? ' * 仅计可见部分。' : ''}
        {partial ? '本轮包含临时查看的段落。' : ''}发言方向无法说明关系质量。
      </p>
      <details className="exchange" key={n + '-' + metric}>
        <summary>核对这项统计的 {m.rows.length} 条依据</summary>
        <Evidence rows={m.rows} props={props} />
      </details>
    </div>
  )
}
