import { ChevronRight, Waypoints } from 'lucide-react'
import { profiles } from './profiles'
import { anchor, eventNight, Evidence, within, keyFor, connects } from './Evidence'
import { dyads } from './dyads'
import { loops } from './loops'
import { Face, type Props } from '../Views'
import { names, night, roles, ids, interviews } from '../model'

export function Portrait({
  a,
  candidates,
  props,
}: {
  a: string
  candidates: string[]
  props: Props
}) {
  const { list, go, base, s, jump } = props
  const loop = loops[a]
  const profile = profiles[a]
  const background = within(profile.proof, list)
  const available = profile.moments.filter((m) => within(m.proof, list))
  const current =
    available.find((m) => m.proof.at(-1) === props.e.id) ??
    available.filter((m) => eventNight(anchor(m.proof.at(-1)!)) <= s.night).at(-1) ??
    available[0]
  const index = ids.indexOf(a)
  const links = candidates
    .filter((k) => k !== a)
    .map((b) => {
      const d = dyads[keyFor(a, b)]
      const events = list.filter((e) => eventNight(e) && connects(e, a, b))
      return { b, d, events, full: within(d.proof, list) }
    })
    .filter((x) => x.events.length)
    .sort((x, y) => Number(y.full) - Number(x.full) || y.events.length - x.events.length)
  return (
    <>
      <section className="processLead">
        <small>
          {names[a]} · {base >= interviews[index] ? roles[index] : '成员'}　人物假设
        </small>
        <h3>{background ? profile.question : names[a] + '在这个团体中的位置'}</h3>
        {background ? (
          <>
            <p>{profile.intake}</p>
            <details>
              <summary>入组依据 · 仅访谈双方知道</summary>
              <Evidence props={props} rows={profile.proof.map(anchor)} />
            </details>
          </>
        ) : (
          <p>入组背景尚未读完，先看已出现的动作。</p>
        )}
      </section>
      {within(loop.proof, list) && (
        <section className="cycleBlock">
          <div className="processHeading">
            <b>一种可能的互动循环</b>
            <small>可用后续行为修正</small>
          </div>
          <h3>{loop.title}</h3>
          <dl>
            {[
              ['需要', loop.wish],
              ['应对', loop.strategy],
              ['他人回应', loop.effect],
              ['例外与变化', loop.revision],
            ].map(([k, body]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{body}</dd>
              </div>
            ))}
          </dl>
          <div className="processLinks">
            <button onClick={() => go({ relation: 'dyad', a, b: loop.partner }, true)}>
              与{names[loop.partner]}的互动 <ChevronRight size={14} />
            </button>
            <button onClick={() => jump(loop.proof[3], 2, { study: 'flow', panel: 0 })}>
              {night(eventNight(anchor(loop.proof[3])))}的全组回应 <ChevronRight size={14} />
            </button>
          </div>
          <details className="exchange">
            <summary>回看循环与例外 · {loop.proof.length} 个动作</summary>
            <Evidence props={props} rows={loop.proof.map(anchor)} />
          </details>
        </section>
      )}
      {current && (
        <>
          <div className="processHeading">
            <b>沿着关系看变化</b>
            <small>已读范围内的 {available.length} 个转折</small>
          </div>
          <div className="turnRail">
            {available.map((m, i) => (
              <button
                key={m.title}
                aria-pressed={current === m}
                onClick={() =>
                  jump(m.proof.at(-1)!, 1, { a, b: '', relation: 'path', fine: true, panel: 0 })
                }
              >
                <small>
                  {String(i + 1).padStart(2, '0')}　{night(eventNight(anchor(m.proof.at(-1)!)))}
                </small>
                {m.title}
              </button>
            ))}
          </div>
          <article className="readingThread" key={current.title}>
            <p>{current.body}</p>
            <Evidence rows={current.proof.map(anchor)} props={props} />
          </article>
        </>
      )}
      {links.length > 0 && (
        <>
          <div className="processHeading">
            <b>和谁在一起，回应会不同？</b>
            <small>选一段关系查看双方回应</small>
          </div>
          <div className="partnerList">
            {links.map(({ b, d, full, events }) => (
              <button key={b} onClick={() => go({ relation: 'dyad', a, b, scope: 'group' }, true)}>
                <Face id={b} size={33} />
                <span>
                  <b>{names[b]}</b>
                  <small>{full ? d.title : events.length + ' 条现场互动'}</small>
                </span>
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        </>
      )}
      {s.night > 0 && (
        <button
          className="textbtn processJump"
          onClick={() => go({ view: 2, study: 'flow' }, true)}
        >
          <Waypoints size={15} />
          查看{night(s.night)}的动力流变
          <ChevronRight size={14} />
        </button>
      )}
    </>
  )
}
