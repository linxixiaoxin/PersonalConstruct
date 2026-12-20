import { ChevronLeft, ChevronRight, ArrowUpRight, ArrowRight, Users } from 'lucide-react'
import { Arrow, Face, type Props } from '../Views'
import { ids, locate, names, night, range, type EventRow } from '../model'

// One multi-recipient action contributes once to each named pair, never to a pair of co-recipients.
const keys = [...ids]
const pairs = keys.flatMap((a, i) => keys.slice(i + 1).map((b) => ({ a, b })))
const moves = (items: EventRow[], a: string, b: string) =>
  items.filter((x) => x.who.includes(a) && x.to.includes(b))
const xy = (c: string) => {
  const angle = (keys.indexOf(c) * Math.PI * 2) / keys.length - Math.PI / 2
  return [50 + 40 * Math.cos(angle), 51 + 39 * Math.sin(angle)]
}
const inNight = (x: EventRow) => locate.get(x.id)!.night
export function NetworkView({ p, s, base, limit, list, jump, go }: Props) {
  const group = list.filter((x) => inNight(x) > 0)
  const nights = [...new Set(group.map(inNight))]
  const n = s.night
  const plus = p.cumulative
  const index = nights.indexOf(n)
  const anchor =
    nights.find((v) => v === p.compare && v !== n) ?? nights[index - 1] ?? nights[index + 1]
  const selectNight = (i: number) => {
    const target = group.find((x) => inNight(x) === i)
    if (target)
      go(
        {
          id: target.id,
          tag: locate.get(target.id)!.tag,
          panel: 0,
          compare: p.compare === i ? undefined : p.compare,
        },
        true,
      )
  }
  if (!n || !nights.length)
    return (
      <div className="explore scroll">
        <p className="muted">关系网络只比较团体现场，入组访谈单独计数。</p>
        {nights.length ? (
          <button className="secondary" onClick={() => selectNight(nights[0])}>
            进入{night(nights[0])}
            <ArrowRight size={15} />
          </button>
        ) : (
          <small>读到第一夜后，可在这里查看互动连线。</small>
        )}
      </div>
    )
  const rowsAt = (i: number) => group.filter((x) => (plus ? inNight(x) <= i : inNight(x) === i))
  const now = rowsAt(n),
    before = anchor ? rowsAt(anchor) : []
  const matches = (items: EventRow[], a: string, b: string) =>
    items.filter(
      (x) => (x.who.includes(a) && x.to.includes(b)) || (x.who.includes(b) && x.to.includes(a)),
    )
  const edges = pairs.map(({ a, b }) => {
    const rows = matches(now, a, b),
      old = matches(before, a, b)
    const count = rows.length,
      delta = count - old.length
    const active = (!p.a || [a, b].includes(p.a)) && (!p.b || [a, b].includes(p.b))
    return { a, b, rows, old, count, delta, active }
  })
  const focus = (c: string) => {
    if (!p.a || p.b) go({ a: c, b: '' }, true)
    else if (p.a === c) go({ a: '', b: '' }, true)
    else go({ b: c }, true)
  }
  const visible = edges
    .filter((line) => line.active && (line.count || line.old.length || p.b))
    .sort((l, r) => r.count - l.count || r.old.length - l.old.length)
  const pair = p.b && p.a ? visible[0] : undefined
  const scope = (i: number) => (plus ? '截至' : '') + night(i)
  const brief = (items: EventRow[], a: string, b: string) => moves(items, a, b).length
  const total = new Set(visible.flatMap((x) => x.rows)).size
  const unavailable = group.some((x) => inNight(x) === n && x.end > base)
  const incomplete = group.filter((x) => inNight(x) === n).at(-1)!.end
  const detail = (items: EventRow[], i: number) => (
    <section className="netEvidence" key={i}>
      <div className="pathMeta">
        <b>
          {scope(i)} · {items.length} 次
        </b>
        <small>
          {names[p.a]}发出 {brief(items, p.a, p.b)}　{names[p.b]}发出 {brief(items, p.b, p.a)}
        </small>
      </div>
      {items.length === 0 && <p className="hint">这个范围内没有直接互动记录。</p>}
      {items.map((x) => {
        const t = locate.get(x.id)!
        const marked = t.end <= (t === s ? limit : base) && ['冲突', '支持', '修复'].includes(t.tag)
        return (
          <button key={x.id} onClick={() => jump(x.id, 0, { panel: 0, fine: true })}>
            <span>
              <small>
                {night(t.night)} · P. {range(x)} {marked && <em>{t.tag}场景</em>}
              </small>
              <Arrow e={x} />
              {x.text}
            </span>
            <ArrowUpRight size={14} />
          </button>
        )
      })}
    </section>
  )
  return (
    <div className="explore scroll networkView">
      <div className="netControls">
        <div className="netBrowse">
          <button
            aria-label="网络上一夜"
            disabled={index < 1}
            onClick={() => selectNight(nights[index - 1])}
          >
            <ChevronLeft size={16} />
          </button>
          <select
            aria-label="关系网络夜次"
            value={n}
            onChange={(ev) => selectNight(+ev.target.value)}
          >
            {nights.map((i) => (
              <option value={i} key={i}>
                {night(i)}
              </option>
            ))}
          </select>
          <button
            aria-label="网络下一夜"
            disabled={index >= nights.length - 1}
            onClick={() => selectNight(nights[index + 1])}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="netToggle">
          <button aria-pressed={!plus} onClick={() => go({ cumulative: false }, true)}>
            单夜
          </button>
          <button aria-pressed={!!plus} onClick={() => go({ cumulative: true }, true)}>
            累计
          </button>
        </div>
        {anchor && (
          <label>
            对照{' '}
            <select
              aria-label="选择对照夜"
              value={anchor}
              onChange={(ev) => go({ compare: +ev.target.value }, true)}
            >
              {nights
                .filter((i) => i !== n)
                .map((i) => (
                  <option value={i} key={i}>
                    {scope(i)}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>
      <div className="netGrid">
        <div className="graphPane">
          <div className="netGraph">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <ellipse
                cx="50"
                cy="51"
                rx="40"
                ry="39"
                fill="none"
                stroke="#cbd9cc"
                strokeWidth=".3"
                strokeDasharray="1 1"
              />
              {edges
                .sort((l, r) => Number(l.active) - Number(r.active))
                .map((line) => {
                  if (!line.count && !(anchor && line.old.length && line.active && p.a)) return null
                  const [x, y] = xy(line.a),
                    [u, v] = xy(line.b)
                  return (
                    <line
                      key={line.a + line.b}
                      x1={x}
                      y1={y}
                      x2={u}
                      y2={v}
                      className={line.active ? 'netEdge' : ''}
                      stroke={line.count ? '#286c59' : '#b58556'}
                      strokeDasharray={line.count ? undefined : '3 4'}
                      vectorEffect="non-scaling-stroke"
                      opacity={line.active ? (p.a ? 0.85 : 0.64) : 0.075}
                      strokeWidth={Math.min(9, 0.7 + Math.sqrt(line.count) * 1.35)}
                    />
                  )
                })}
            </svg>
            {keys.map((c) => {
              const [x, y] = xy(c)
              return (
                <button
                  key={c}
                  className="netNode"
                  aria-label={'选择' + names[c]}
                  aria-pressed={p.a === c || p.b === c}
                  onClick={() => focus(c)}
                  style={{ left: x + '%', top: y + '%' }}
                >
                  <Face id={c} />
                  <span>{names[c]}</span>
                </button>
              )
            })}
          </div>
          <small className="netLegend">
            固定位置方便对照 · 线越粗，互动越多{anchor && p.a ? ' · 虚线仅见于对照夜' : ''}
          </small>
        </div>
        <section className="netRank">
          <div className="pathMeta">
            <b>
              {p.a ? names[p.a] + (p.b ? '与' + names[p.b] : '') : '全组'} · {total} 条
            </b>
            {p.a && (
              <button className="textbtn" onClick={() => go({ a: '', b: '' }, true)}>
                <Users size={14} />
                全组
              </button>
            )}
          </div>
          <small>
            {scope(n)} · {unavailable ? '含临时查看的场景' : '已读至本轮 P. ' + incomplete}
          </small>
          {pair ? (
            <div className="netFocus">
              <p>
                {names[p.a]} → {names[p.b]} <b>{brief(now, p.a, p.b)}</b>
              </p>
              <p>
                {names[p.b]} → {names[p.a]} <b>{brief(now, p.b, p.a)}</b>
              </p>
              {anchor && (
                <p>
                  相比{scope(anchor)}{' '}
                  <b>
                    {pair.delta > 0 ? '+' : ''}
                    {pair.delta} 次
                  </b>
                </p>
              )}
              <button className="textbtn" onClick={() => go({ b: '' }, true)}>
                查看{names[p.a]}的所有连线
              </button>
              <button className="textbtn" onClick={() => go({ relation: 'dyad' }, true)}>
                追踪两人的关系演变 <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <>
              <div className="netRow netHead">
                <span>互动双方</span>
                <span>次数</span>
                {anchor && <span>差值</span>}
              </div>
              {visible.map((line) => {
                const a = p.a || line.a,
                  b = line.a === a ? line.b : line.a
                return (
                  <button
                    key={line.a + line.b}
                    className="netRow"
                    onClick={() => go({ a, b }, true)}
                  >
                    <span>{p.a ? names[b] : names[a] + ' · ' + names[b]}</span>
                    <b>{line.count}</b>
                    {anchor && (
                      <span className={line.delta < 0 ? 'fewer' : ''}>
                        {line.delta > 0 ? '+' : ''}
                        {line.delta}
                      </span>
                    )}
                  </button>
                )
              })}
              {!visible.length && <p className="hint">所选范围内没有直接互动。</p>}
            </>
          )}
        </section>
      </div>
      {pair && (
        <div className="netPair">
          {detail(pair.rows, n)}
          {anchor && detail(pair.old, anchor)}
        </div>
      )}
      <p className="hint">
        点头像聚焦一人，再点另一人对读双向记录。仅统计明确指向的现场动作，不含访谈、共同在场或文字提及。多人动作按各对关系分列，全组条数去重。
        {anchor ? '差值为所选范围次数减去对照范围次数。' : ''}次数不能说明亲疏。
      </p>
    </div>
  )
}
