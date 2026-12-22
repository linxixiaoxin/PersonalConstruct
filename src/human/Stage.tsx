import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Clock3,
  Eye,
  Feather,
  MapPin,
  NotebookPen,
  RotateCcw,
  Sunrise,
} from 'lucide-react'
import { Ambience } from '../world/Ambience'
import { Avatar, Sheet, Wishes } from './Common'
import { label, type Save } from './book'
import {
  blankTurn,
  change,
  complete,
  current,
  fork,
  methods,
  mood,
  observe,
  outcome,
  play,
  progress,
  turningPoints,
  wishes,
  type Run,
  type State,
  type Turn,
} from './sim'
import { Journal } from './Journal'
import { Continue } from './Continue'

type Props = {
  run: Save
  entries: Save[]
  save: (r: Run) => void
  home: () => void
  branch: (r: Run) => void
  start: () => void
}
export function Stage({ run, entries, save, branch, home, start }: Props) {
  const [sheet, show] = useState(''),
    [at, seek] = useState(run.turns.length - 1),
    [numbers, toggle] = useState(false)
  const [person, select] = useState(0)
  const [finished, end] = useState(() => complete(run))
  const s = play(run),
    t = current(run),
    m = s.timeline.at(-1)!,
    n = m.night
  const { story, role } = s,
    { cast, chapters } = story
  const watch = role === -2
  const [title, focus, opening, detail] = chapters[n - 1]
  const options = m.choices
  const chosen = t.pick !== undefined
  const close = () => show('')
  const journal = (tab: string, i = n - 1) => {
    seek(i)
    show(tab)
  }
  const look = (i: number) => {
    select(i)
    show('人物')
  }
  const update = (patch: Partial<Turn>) => save(change(run, patch))
  const advance = () => {
    if (complete(run)) end(true)
    else save({ ...run, turns: [...run.turns, blankTurn()] })
  }
  const auto = () => {
    let r: Run = run
    while (!complete(r)) {
      if (current(r).closed) r = { ...r, turns: [...r.turns, blankTurn()] }
      r = observe(r)
    }
    save(r)
    end(true)
  }
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [n, chosen, t.closed, finished])
  const [metric] = progress(s)
  return (
    <>
      <div className="hmBar">
        <button onClick={home}>
          <ChevronLeft size={17} />
          返回首页
        </button>
        <span className="hmStoryName">{story.title}</span>
        <div>
          <Ambience night={n - 1} turn={m.method || ''} />
          <button onClick={() => journal('经历')}>
            <NotebookPen size={17} />
            手记
          </button>
        </div>
      </div>
      <div className="hmDesk">
        <div className="hmScene">
          <div className="hmKicker">
            <MapPin size={14} />
            {story.location}
          </div>
          <h1>{finished ? '散场以后' : title}</h1>
          <div className="hmNumbers">
            {chapters.map(([name], i) => (
              <button
                key={i}
                aria-current={i === n - 1 ? 'step' : undefined}
                disabled={i >= n}
                aria-label={'第' + (i + 1) + '夜' + (i < n ? ' ' + name : '')}
                onClick={() => journal('经历', i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="hmSeats">
            {cast.map((p, i) => (
              <button
                key={i}
                title={p.name}
                aria-label={'查看' + p.name}
                className={i === focus && !finished ? 'speaks' : ''}
                onClick={() => look(i)}
              >
                <Avatar p={p} />
                <span>
                  {p.name}
                  {role === i ? ' · 我' : ''}
                </span>
              </button>
            ))}
          </div>
          {watch ? (
            <div className="hmWish">
              <Eye size={17} />
              旁观者 · 不干预他们的选择
            </div>
          ) : (
            <button className="hmWish" onClick={() => show('心愿')}>
              <Feather size={16} />
              {label(run)} · {wishes[s.wish][0]}
              <span>{metric}</span>
            </button>
          )}
          <div className="hmMini">
            <button onClick={() => journal('传闻')}>传闻 {s.topic + 1}</button>
            <button onClick={() => journal('关系')}>关系</button>
            <button onClick={() => toggle(!numbers)} aria-pressed={numbers}>
              {numbers ? '观察模式 · 看数值' : '沉浸模式 · 隐藏数值'}
            </button>
          </div>
        </div>
        <div className="hmPage" key={n + '-' + chosen + '-' + t.closed + '-' + finished}>
          {finished ? (
            <Final
              s={s}
              run={run}
              replay={(i = 0) => journal('经历', i)}
              start={start}
              other={() => journal('另一面')}
            />
          ) : (
            <>
              <div className="hmRow hmTime">
                <span>
                  第 {n} 夜　/　{chapters.length}
                </span>
                <span>
                  <Clock3 size={14} />
                  {t.closed
                    ? '22:30 · 夜深'
                    : chosen
                      ? '21:' + (30 + 10 * t.actions.length) + ' · 散场'
                      : '19:30 · 入座'}
                </span>
              </div>
              {!chosen ? (
                <div>
                  {m.arrival.map((line, i) => (
                    <p key={i} className="hmEcho">
                      {line}
                    </p>
                  ))}
                  {s.prompt && <p className="hmNews">{s.prompt}</p>}
                  <p className="hmDetail">{detail}</p>
                  <div className="hmQuote">
                    <Avatar p={cast[focus]} size={54} />
                    <div>
                      <small>
                        {cast[focus].name}
                        {role === focus ? ' · 我' : ''}
                      </small>
                      <blockquote>“{opening}”</blockquote>
                    </div>
                  </div>
                  {watch ? (
                    <>
                      <p>你在窗外。接下来由屋里的人决定。</p>
                      <button className="hmPrimary" onClick={() => save(observe(run))}>
                        旁观这一夜 <ArrowRight size={16} />
                      </button>
                      <button className="hmLink" onClick={auto}>
                        直接推演到结局
                      </button>
                    </>
                  ) : (
                    <>
                      {role >= 0 && (
                        <p className="hmEcho">
                          心里话 · {cast[role].secret}
                          {s.news[s.topic].verified && story.threads[s.topic][1] === role
                            ? story.threads[s.topic][3]
                            : ''}
                        </p>
                      )}
                      <div className="hmRow hmWhere">
                        <label htmlFor="side">今晚坐在谁身边？</label>
                        <select
                          id="side"
                          value={t.seat ?? -1}
                          onChange={(e) => update({ seat: Number(e.target.value) })}
                        >
                          <option value={-1}>一个人坐</option>
                          {s.others.map((i) => (
                            <option key={i} value={i}>
                              {cast[i].name}
                              {s.ties[i].invited ? ' · 有约' : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                      {s.witness && <p className="hmEcho">{s.witness}</p>}
                      <h3>
                        {role >= 0 ? '作为' + cast[role].name + '，你会怎么做？' : '你会怎么回应？'}
                      </h3>
                      {options.map(([line, method], i) => (
                        <button key={i} className="hmOption" onClick={() => update({ pick: i })}>
                          <em>{i < 3 ? '0' + (i + 1) : '✦'}</em>
                          <span>{line}</span>
                          {numbers && <small>{methods[method]}</small>}
                          <ChevronLeft size={15} />
                        </button>
                      ))}
                      {n === 1 && (
                        <small>回应后还有两次散场行动。点人物头像，可以留意他们的反应。</small>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <>
                  <p className="hmEcho">
                    {watch ? '有人' : role < 0 ? '你' : cast[role].name} · {options[t.pick!][0]}
                  </p>
                  <div className="hmQuote">
                    <Avatar p={cast[m.reply!.who!]} size={43} />
                    <div>
                      <small>
                        {m.reply!.title}
                        {role === m.reply!.who ? ' · 我' : ''}
                      </small>
                      <blockquote>“{m.reply!.line}”</blockquote>
                    </div>
                  </div>
                  <div aria-live="polite">
                    {m.actions.map((a, i) => (
                      <div className="hmAction" key={i}>
                        <small>
                          <Check size={14} />
                          {a.title}
                        </small>
                        <p>{a.line}</p>
                      </div>
                    ))}
                    {m.public.map((line, i) => (
                      <p className="hmNews" key={i}>
                        {line}
                      </p>
                    ))}
                  </div>
                  {t.closed ? (
                    <div>
                      {s.topic >= 0 && (
                        <button className="hmLink" onClick={() => journal('传闻')}>
                          查看「{story.threads[s.topic][2]}」的动静
                        </button>
                      )}
                      <button className="hmPrimary hmWide" onClick={advance}>
                        <Sunrise size={18} />
                        {complete(run) ? '走向结局' : '进入下一夜'} <ArrowRight size={18} />
                      </button>
                      {watch && !complete(run) && (
                        <button className="hmLink" onClick={auto}>
                          直接推演到结局
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="hmRow">
                        <h3>{t.actions.length === 2 ? '该回家了' : '散场后，你想去哪里？'}</h3>
                        <small>还可行动 {2 - t.actions.length} 次</small>
                      </div>
                      <div className="hmActs">
                        {s.options.map((o) => (
                          <button
                            className="hmCard"
                            key={o.id}
                            onClick={() => update({ actions: [...t.actions, o.id] })}
                          >
                            <b>{o.title}</b>
                            <small>{o.detail}</small>
                          </button>
                        ))}
                      </div>
                      <button className="hmPrimary hmWide" onClick={() => update({ closed: true })}>
                        {t.actions.length === 2 ? '结束今晚' : '现在回家，放弃剩余行动'}
                        <ArrowRight size={17} />
                      </button>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
      {sheet === '心愿' && (
        <Sheet title="你的心愿" close={close}>
          <p>
            {wishes[s.wish][1]}　{metric}
          </p>
          {!finished && (
            <>
              <p>换一个心愿，已经发生的事依然算数。</p>
              <Wishes
                value={s.wish}
                pick={(wish) => {
                  update({ wish })
                  close()
                }}
              />
            </>
          )}
        </Sheet>
      )}
      {sheet === '人物' && (
        <Sheet title={cast[person].name + (role === person ? ' · 我' : '')} close={close}>
          <div className="hmQuote">
            <Avatar p={cast[person]} size={70} />
            <p>{cast[person].habit}</p>
          </div>
          {role !== person && !watch && (
            <p>
              {mood(s.ties[person])}。
              {s.ties[person].invited ? '约你散场后在' + cast[person].place + '碰面。' : ''}
            </p>
          )}
          {(finished || role === person || s.ties[person].confided) && (
            <>
              <p>“{cast[person].secret}”</p>
              <p>
                盼着{cast[person].wish}，怕{cast[person].fear}。
              </p>
            </>
          )}
          <button className="hmLink" onClick={() => journal('关系')}>
            看人物之间的关系 →
          </button>
        </Sheet>
      )}
      {sheet && sheet !== '人物' && sheet !== '心愿' && (
        <Journal
          {...{ run, s, entries, at, seek, close, numbers, tab: sheet, show, finished }}
          refork={(i) => branch(fork(run, i))}
        />
      )}
    </>
  )
}
function Final({
  s,
  run,
  replay,
  start,
  other,
}: {
  s: State
  run: Run
  replay: (i?: number) => void
  start: () => void
  other: () => void
}) {
  const { group, personal, fates, met, friends, settled, loose } = outcome(s)
  const [pivots] = useState(() => turningPoints(run, s))
  return (
    <>
      <div className="hmKicker">
        终章　·　{settled} 件事已有约定　/　{loose} 件传闻未息
      </div>
      <h2>{group[0]}</h2>
      <p>{group[1]}</p>
      <div className="hmAction">
        <small>
          {s.role === -2 ? '旁观者' : wishes[s.wish][0] + ' · ' + (met ? '心愿达成' : '心愿未了')}
        </small>
        <h3>{personal[0]}</h3>
        <p>{personal[1]}</p>
      </div>
      {friends.length > 0 && (
        <p>散场后，{friends.map((i) => s.story.cast[i].name).join('、')}还会主动联系你。</p>
      )}
      <button className="hmPrimary hmWide" onClick={other}>
        <Eye size={18} />
        翻开另一面 · 那些没听见的话
      </button>
      <div className="hmRow">
        <button className="hmLink" onClick={() => replay()}>
          <RotateCcw size={15} />
          回到某一夜
        </button>
        <button className="hmLink" onClick={start}>
          换一个人生活 <ArrowRight size={15} />
        </button>
      </div>
      {pivots.length > 0 && (
        <details>
          <summary>如果当时换一句话呢？</summary>
          <p>保留所有座位和散场行动，只改当晚的回应。点选一夜，回看当时的经过。</p>
          {pivots.map((p) => (
            <button className="hmSave" key={p.night} onClick={() => replay(p.night - 1)}>
              <div>
                第 {p.night} 夜 · {p.choice}
                <small>{p.result}</small>
              </div>
              <ArrowRight size={15} />
            </button>
          ))}
        </details>
      )}
      <h3>半年后 · {fates.length} 个人的去向</h3>
      {fates.map((f, i) => (
        <div className="hmQuote hmFate" key={i}>
          <Avatar p={s.story.cast[i]} />
          <div>
            <b>{s.story.cast[i].name}</b>
            <p>{f}</p>
          </div>
        </div>
      ))}
      <Continue s={s} />
    </>
  )
}
