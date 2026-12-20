import { useLayoutEffect, useRef } from 'react'
import { ChevronRight, ArrowRight, Users, Compass, BookOpen } from 'lucide-react'
import { Face, type Props } from '../Views'
import { ids, names, night, interviews, tokens, type Position } from '../model'
import { profiles } from './profiles'
import { turns } from './turns'
import { arcs } from './arcs'
import { loops } from './loops'
import { movement, phases } from './groupMovement'
import { focusByNight, threads } from './threads'
import { Evidence, anchor, eventNight, within } from './Evidence'
import './changes.css'

type Step = { proof: string[]; title: string; body: string }
const endOf = (m: Step) => anchor(m.proof.at(-1)!)
const when = (m: Step) => eventNight(endOf(m))
const times = (m: Step) => {
  const from = eventNight(anchor(m.proof[0]))
  return from === when(m) ? night(from) : night(from) + '至' + night(when(m))
}
const groupSteps: Step[] = turns.map((t, i) => ({
  proof: t.proof,
  title: movement[i].focus,
  body: t.pressure + t.shift,
}))
const stepsFor = (c: string) => (c ? profiles[c].moments : groupSteps)
const question = '十二夜里，大家怎样学着说出不同意见？'
const groupThesis =
  '起初，大家需要有人安排顺序。后来，一致的解释也会把人推远。经历离开、争执和道歉后，成员有时能让当事人自己决定，还能在意见不同的时候继续谈。'

export function Changes({ props, expand }: { props: Props; expand?: (v: Position) => void }) {
  const { p, e, s, base, list, jump } = props
  const visible = (m: Step) => within(m.proof, list)
  const people = [...ids].filter(
    (c, i) => interviews[i] <= base || list.some((x) => tokens(x).includes(c)),
  )
  const a = people.includes(p.a) ? p.a : ''
  const profile = profiles[a],
    arc = arcs[a]
  const all = stepsFor(a)
  const steps = all.filter(visible)
  const m =
    steps.find((x) => endOf(x) === e) ?? steps.filter((x) => when(x) <= s.night).at(-1) ?? steps[0]
  const i = all.indexOf(m)
  const full = steps.length === all.length
  const n = m ? when(m) : 0
  const t = turns[n - 1],
    scene = movement[n - 1]
  const paired = t && within(t.proof, list)
  const heading = profile
    ? within(profile.proof, list)
      ? profile.question
      : names[a] + '怎样进入这个团体？'
    : question
  const about = profile
    ? within(profile.proof, list)
      ? profile.intake
      : '先观察他人怎样邀请这个成员加入。'
    : '当一个人说不、沉默或离开，看看其他人怎样理解，又怎样改变下一句话。'
  const counterpart =
    m && a
      ? m.proof
          .map(anchor)
          .reverse()
          .find((x) => tokens(x).includes(a) && tokens(x).length === 2)
      : undefined
  const partner =
    a && ((counterpart && tokens(counterpart).find((x) => x !== a)) || loops[a].partner)
  const phase = Math.floor(i / 3)
  const overview = !a && full
  const stops = overview ? steps.slice(phase * 3, phase * 3 + 3) : steps
  const trail = threads[focusByNight[n]]
  const old = trail.steps.findIndex(([j]) => j === n)
  const before = trail.steps[old - 1]
  const previous = before && visible(groupSteps[before[0] - 1]) ? before[0] : 0
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [a, i, base])
  const choose = (who: string, at?: number) => {
    const options = stepsFor(who).filter(visible)
    const match = at
      ? (options.filter((x) => when(x) <= at).at(-1) ?? options[0])
      : who
        ? (options[2] ?? options.at(-1))
        : (options.find((x) => when(x) === 8) ?? options.at(-1))
    jump(match ? endOf(match).id : e.id, 3, { a: who, b: '', panel: 0 })
  }
  const select = (item: Step) => jump(endOf(item).id, 3, { a, b: '', panel: 0 })
  const goAll = () => {
    const point = all[a ? 2 : 7]
    const target = steps.length <= 1 ? endOf(point) : e
    expand?.({ ...p, id: target.id, a, b: '', view: 3, panel: 0 })
  }
  const jumpToPair = (who: string, other: string) =>
    jump(endOf(m).id, 1, { relation: 'dyad', a: who, b: other, panel: 0 })
  return (
    <div className="changes scroll" ref={scroll}>
      <div className="journey">
        <nav className="subjects" aria-label="选择观察对象">
          <button aria-pressed={!a} onClick={() => choose('', n)}>
            <Users size={22} />
            整个团体
          </button>
          {people.map((c) => (
            <button key={c} aria-pressed={a === c} onClick={() => choose(c, a ? undefined : n)}>
              <Face id={c} size={36} />
              {names[c]}
            </button>
          ))}
        </nav>
        <div className="journeyBody">
          <section className="arcIntro">
            <div>
              <small>
                {a ? names[a] + '  ·  个人变化' : '全组  ·  团体变化'}　
                {full ? '全程回看' : '随阅读进度展开'}
              </small>
              <h1>{heading}</h1>
              <p>{full ? (arc?.thesis ?? groupThesis) : about}</p>
            </div>
            {expand && !full && (
              <button className="primary openArc" onClick={goAll}>
                <Compass size={17} />
                <span>
                  看完整变化<small>含后文 · 保留第 {base} 页进度</small>
                </span>
                <ChevronRight size={15} />
              </button>
            )}
          </section>
          {m ? (
            <div key={a + i}>
              {overview && (
                <>
                  <div className="arcStops phaseTabs" aria-label="四段团体变化">
                    {phases.map((v, k) => (
                      <button
                        key={k}
                        aria-pressed={k === phase}
                        onClick={() => select(steps[k * 3])}
                      >
                        <small>
                          {night(k * 3 + 1)}至{night(k * 3 + 3)}
                        </small>
                        <b>{v.title}</b>
                      </button>
                    ))}
                  </div>
                  <p className="phaseReading">{phases[phase].lead}</p>
                </>
              )}
              <div
                className={
                  'arcStops nightStops ' + (a ? '' : overview ? 'phaseNights' : 'groupStops')
                }
                aria-label="变化节点"
              >
                {stops.map((x) => (
                  <button aria-pressed={x === m} key={x.title} onClick={() => select(x)}>
                    <small>{times(x)}</small>
                    <b>{x.title}</b>
                  </button>
                ))}
              </div>
              <div className="arcColumns">
                <article className="arcStory">
                  <small>
                    {a ? names[a] : '全组'}　·　{night(n)}
                    {i > 0 && visible(all[i - 1]) && when(all[i - 1]) !== n
                      ? '　回看' + night(when(all[i - 1])) + '以来的变化'
                      : ''}
                  </small>
                  <h2>{m.title}</h2>
                  <h3>{arc ? '内心可能发生了什么' : '大家可能在担心什么'}</h3>
                  <p>{arc ? arc.stages[i][0] : scene.worry}</p>
                  <h3>{arc ? '表达和行动怎样变了' : '大家怎样说，又怎样回应'}</h3>
                  <p>{m.body}</p>
                  {!arc && previous > 0 && (
                    <div className="echo">
                      <b>
                        {trail.label}　{night(previous)} → {night(n)}
                      </b>
                      <p>{trail.steps[old][2]}</p>
                      <button className="textbtn" onClick={() => select(groupSteps[previous - 1])}>
                        回看{night(previous)}的处理方式 <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                  {i > 0 && visible(all[i - 1]) && arc && (
                    <div className="echo">
                      <b>对照上一次　{times(all[i - 1])}</b>
                      <p>{all[i - 1].body}</p>
                      <button className="textbtn" onClick={() => select(all[i - 1])}>
                        回看当时的理解 <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                  <details className="exchange">
                    <summary>核对现场依据 · {m.proof.length} 个动作</summary>
                    <Evidence props={props} rows={m.proof.map(anchor)} />
                  </details>
                  {profile && within(profile.proof, list) && (
                    <details className="exchange">
                      <summary>回看入组时的期待</summary>
                      <p>{profile.intake}</p>
                      <Evidence props={props} rows={profile.proof.map(anchor)} />
                    </details>
                  )}
                </article>
                <section className="arcWhy">
                  <small>团体动力　·　一种可能的解释</small>
                  <h2>{arc ? '别人的回应怎样影响了' + names[a] + '？' : scene.mechanism}</h2>
                  <p>{arc ? arc.stages[i][1] : scene.reading}</p>
                  {arc && paired && (
                    <div className="arcWider">
                      <h3>
                        放回{night(n)}　{scene.mechanism}
                      </h3>
                      <p>
                        {scene.worry}　{t.shift}
                      </p>
                      <button className="textbtn" onClick={() => choose('', n)}>
                        看全组如何变化 <ArrowRight size={14} />
                      </button>
                    </div>
                  )}
                  {(arc ? full : paired) && (
                    <div className="arcDoubt">
                      <b>还有什么不能确定？</b>
                      <p>{arc ? arc.doubt : t.counter}</p>
                    </div>
                  )}
                  <div className="arcLinks">
                    {arc ? (
                      <>
                        <button
                          onClick={() =>
                            jump(endOf(m).id, 1, { a, b: '', relation: 'path', panel: 0 })
                          }
                        >
                          {names[a]}的人物画像 <ChevronRight size={15} />
                        </button>
                        {people.includes(partner) && (
                          <button onClick={() => jumpToPair(a, partner)}>
                            追踪与{names[partner]}的关系 <ChevronRight size={15} />
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button onClick={() => jumpToPair(t.pair[0], t.pair[1])}>
                          {names[t.pair[0]]}与{names[t.pair[1]]}的互动 <ChevronRight size={15} />
                        </button>
                        <button onClick={() => jump(endOf(m).id, 2, { study: 'flow', panel: 0 })}>
                          沿四条主题线对读 <ChevronRight size={15} />
                        </button>
                      </>
                    )}
                    <button onClick={() => jump(endOf(m).id, 0, { fine: true, panel: 0 })}>
                      <BookOpen size={15} />
                      回到现场 <ChevronRight size={15} />
                    </button>
                  </div>
                </section>
              </div>
              {steps.indexOf(m) < steps.length - 1 && (
                <button className="nextArc" onClick={() => select(steps[steps.indexOf(m) + 1])}>
                  接下来　{steps[steps.indexOf(m) + 1].title}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          ) : (
            <p className="arcEmpty">
              当前进度还没有读完这个转折。可以先看入组背景，或打开全书变化。
            </p>
          )}
          <p className="arcCaption">
            表达与行动来自书中记录的概述。对内心和团体动力的理解是阅读假设，可点开现场依据核对。
          </p>
        </div>
      </div>
    </div>
  )
}
