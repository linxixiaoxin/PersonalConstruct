import { useState } from 'react'
import { ArrowRight, MoveHorizontal, Network } from 'lucide-react'
import { anchor, connects, eventNight, Evidence, keyFor, within } from './Evidence'
import { profiles } from './profiles'
import { dyads } from './dyads'
import { names, night, nick, locate, byNight, type EventRow } from '../model'
import { type Props, Face } from '../Views'

// Keep a run within its source scene. A third person's action is shown as context, not a reply by the pair.
function runs(items: EventRow[]) {
  const sections: { turns: EventRow[] }[] = []
  for (const x of items) {
    const prev = sections.at(-1)
    if (prev && x.previous === prev.turns.at(-1)!.id) prev.turns.push(x)
    else sections.push({ turns: [x] })
  }
  return sections
}
export function Dialogue({
  props,
  candidates,
  a,
}: {
  props: Props
  candidates: string[]
  a: string
}) {
  const { list, p, go, base, limit, s } = props
  const group = list.filter((x) => eventNight(x))
  const [at, setAt] = useState(-1)
  const [upTo, setUpTo] = useState(false)
  const pool = upTo && s.night ? group.filter((x) => eventNight(x) <= s.night) : group
  const others = candidates.filter((c) => c !== a)
  if (!others.length || !group.length)
    return <p className="muted">第一夜开始后，可在这里对照两个人的现场互动。</p>
  const b = others.includes(p.b)
    ? p.b
    : others.sort(
        (l, r) =>
          pool.filter((x) => connects(x, a, r)).length -
          pool.filter((x) => connects(x, a, l)).length,
      )[0]
  const pair = keyFor(a, b)
  const d = dyads[pair]
  const full = within(d.proof, pool)
  const selected = d.proof.map(anchor).filter((x) => pool.includes(x))
  const direct = pool.filter((x) => connects(x, a, b))
  const perNight = byNight.map((_, n) => direct.filter((x) => eventNight(x) === n))
  const peak = Math.max(1, ...perNight.map((r) => r.length))
  const focus = at > 0 && perNight[at].length ? at : -1
  const active = focus < 0 ? direct : perNight[focus]
  const canSlice = group.some((x) => eventNight(x) > s.night) && s.night > 0
  const setPair = (first: string, second: string) => {
    setAt(-1)
    go({ a: first, b: second }, true)
  }
  const choose = (who: string, other: string, left: boolean) => (
    <label>
      <Face id={who} size={34} />
      <select
        aria-label={left ? '关系中的第一人' : '关系中的第二人'}
        value={who}
        onChange={(ev) =>
          left ? setPair(ev.target.value, other) : setPair(other, ev.target.value)
        }
      >
        {candidates
          .filter((c) => c !== other)
          .map((c) => (
            <option key={c} value={c}>
              {names[c]}
            </option>
          ))}
      </select>
    </label>
  )
  const showPair = (x: EventRow) =>
    go({ id: x.id, view: 2, study: 'flow', tag: locate.get(x.id)!.tag, panel: 0 }, true)
  const blocks = runs(active)
  const exchange = blocks.filter((r) =>
    r.turns.some(
      (y, i, rows) =>
        i > 0 &&
        ((y.who.includes(a) && rows[i - 1].who.includes(b)) ||
          (y.who.includes(b) && rows[i - 1].who.includes(a))),
    ),
  )
  return (
    <>
      <div className="pairPick">
        {choose(a, b, true)}
        <MoveHorizontal size={18} />
        {choose(b, a, false)}
        {canSlice && (
          <button
            className="textbtn"
            onClick={() => {
              setUpTo(!upTo)
              setAt(-1)
            }}
          >
            {upTo ? '恢复全部已读' : '只看到' + night(s.night)}
          </button>
        )}
      </div>
      <section className="processLead">
        <small>
          {names[a]}与{names[b]} · {direct.length} 条直接互动 ·{' '}
          {perNight.filter((r) => r.length).length} 夜
        </small>
        <h3>{full ? d.title : '两人怎样接住对方的话？'}</h3>
        {full ? (
          <>
            <p>{d.body}</p>
            <p className="challenge">{d.ask}</p>
          </>
        ) : (
          <p>
            {direct.length
              ? '先看双方做过什么。关系的后续解释随阅读进度展开。'
              : '在这个范围里还没有双方的直接互动。'}
          </p>
        )}
      </section>
      <div className="pairVoices">
        {[a, b].map((c) => (
          <button key={c} onClick={() => go({ a: c, b: '', relation: 'path' }, true)}>
            <b>
              {names[c]} · 画像 <ArrowRight size={12} />
            </b>
            <span>
              {within(profiles[c].proof, list) ? profiles[c].question : '看已读范围内的动作'}
            </span>
          </button>
        ))}
      </div>
      <div className="processHeading">
        <b>互动方向</b>
        <button
          className="textbtn"
          onClick={() => go({ a, b, relation: 'network', cumulative: false }, true)}
        >
          <Network size={14} />
          放回关系网络
        </button>
      </div>
      <div className="dyadPlot">
        {perNight.slice(1).map((items, i) => {
          const n = i + 1,
            known = pool.some((x) => eventNight(x) === n)
          const sent = items.filter((x) => x.who.includes(a)).length
          return (
            <button
              key={n}
              aria-pressed={n === focus}
              disabled={!items.length}
              onClick={() => setAt(n === focus ? -1 : n)}
              aria-label={
                night(n) +
                (known
                  ? ' · ' +
                    names[a] +
                    '发出' +
                    sent +
                    '次，' +
                    names[b] +
                    '发出' +
                    (items.length - sent) +
                    '次'
                  : ' · 未读')
              }
            >
              <small>{known ? items.length : '·'}</small>
              <span>
                <i style={{ height: (sent * 100) / peak + '%' }} />
                <i style={{ height: ((items.length - sent) * 100) / peak + '%' }} />
              </span>
              {i + 1}
            </button>
          )
        })}
      </div>
      <div className="directionKey">
        <span>
          {names[a]} → {names[b]}　{active.filter((x) => x.who.includes(a)).length}
        </span>
        <span>
          {names[b]} → {names[a]}　{active.filter((x) => x.who.includes(b)).length}
        </span>
      </div>
      <div className="processHeading">
        <b>{focus > 0 ? night(focus) + '的互动' : '关系中的转折'}</b>
        {focus > 0 ? (
          <button className="textbtn" onClick={() => setAt(-1)}>
            全部夜次
          </button>
        ) : (
          <small>点柱子可按夜查看</small>
        )}
      </div>
      <Evidence
        key={pair + focus}
        props={props}
        mainPair={pair}
        rows={focus > 0 ? active : selected.length ? selected : direct.slice(0, 4)}
      />
      <div className="processHeading">
        <b>彼此接续之后，全组发生了什么？</b>
      </div>
      <p className="hint">
        同段连续的双人动作中，双方轮流发出动作的有 {exchange.length}{' '}
        段。下列旁人反应只表示时间相邻。
      </p>
      {exchange.map(({ turns }) => {
        const first = turns[0],
          last = turns.at(-1)!,
          scene = locate.get(first.id)!
        const after = scene.events[scene.events.indexOf(last) + 1]
        const visible = after && pool.includes(after)
        const tag = scene.end <= (scene === s ? limit : base) ? scene.tag + ' · ' : ''
        return (
          <details key={first.id} className="exchange">
            <summary>
              {night(scene.night)} · P. {first.page}　{tag}
              {turns.length} 个动作{visible ? ' → ' + nick(after.who) : ''}
            </summary>
            <Evidence props={props} rows={turns} />
            {visible && (
              <>
                <small>{after.sim ? '同期动作' : '下一条记录'}</small>
                <Evidence props={props} rows={[after]} />
              </>
            )}
            <button className="textbtn" onClick={() => showPair(first)}>
              全组当时在处理什么？
              <ArrowRight size={14} />
            </button>
          </details>
        )
      })}
      {direct.length > 0 && (
        <button
          className="textbtn processJump"
          onClick={() => go({ relation: undefined, a, b, scope: 'group' }, true)}
        >
          逐条核对双方的现场互动 <ArrowRight size={14} />
        </button>
      )}
    </>
  )
}
