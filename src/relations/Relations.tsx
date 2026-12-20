import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronRight,
  GitCompareArrows,
  ListFilter,
  Network,
  Route,
  Pin,
  X,
} from 'lucide-react'
import { Arrow, Face, Feed, Marker, Moon, RecordList, type Props } from '../Views'
import {
  byNight,
  ids,
  interviews,
  kind,
  locate,
  names,
  night,
  range,
  roles,
  scenes,
  tokens,
  type EventRow,
} from '../model'
import { landmarks } from './landmarks'
import { NetworkView } from './Network'
import { Portrait } from '../process/Portrait'
import { Dialogue } from '../process/Dialogue'
import './relations.css'

export function Relations(props: Props) {
  const { p, go, s, list, base } = props
  const tabs = [
    ['path', '人物画像', Route],
    ['dyad', '关系演变', GitCompareArrows],
    ['network', '关系网络', Network],
    ['records', '互动明细', ListFilter],
  ] as const
  const tab = p.relation || 'records'
  const candidates = [...ids].filter(
    (c, i) => interviews[i] <= base || list.some((x) => tokens(x).includes(c)),
  )
  const a = candidates.includes(p.a) ? p.a : candidates[0]
  return (
    <div className="relationDesk">
      <nav className="relNav" aria-label="人物关系栏目">
        {tabs.map(([key, name, Icon]) => (
          <button
            key={key}
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => {
              if (tab !== key)
                go(
                  {
                    relation: key === 'records' ? undefined : key,
                    a: key === 'network' && !p.b ? '' : a,
                    scope: key === 'records' && tab === 'network' && s.night ? 'group' : p.scope,
                  },
                  true,
                )
            }}
          >
            <Icon size={15} />
            {name}
          </button>
        ))}
      </nav>
      {tab === 'path' ? (
        <PathView {...props} key={a} person={a} candidates={candidates} />
      ) : tab === 'dyad' ? (
        <div className="explore scroll">
          <Dialogue props={props} candidates={candidates} a={a} />
        </div>
      ) : tab === 'network' ? (
        <NetworkView {...props} />
      ) : (
        <RecordList {...props} />
      )}
    </div>
  )
}

function PathView(props: Props & { person: string; candidates: string[] }) {
  const { person: a, candidates, base, list, jump, go, e, s } = props
  const own = list.filter((x) => tokens(x).includes(a))
  const idx = ids.indexOf(a)
  const intro = idx === 8 ? scenes[0] : scenes[idx + 1]
  const guide = landmarks[a]
  const selected = new Map(guide.steps)
  const steps = own.filter((x) => selected.has(x.id))
  const [pinned, pin] = useState('')
  const [second, compare] = useState('')
  const first = own.find((x) => x.id === pinned)
  const last = own.find((x) => x.id === second)
  const target = (x: EventRow) => jump(x.id, 0, { panel: 0, fine: true })
  const select = (x: EventRow) => {
    if (x === first || x === last) {
      if (x === first) pin('')
      compare('')
      return
    }
    if (first) compare(x.id)
    else pin(x.id)
  }
  const label = (x: EventRow) => selected.get(x.id) || kind[x.kind]
  const caption = (x: EventRow) => night(locate.get(x.id)!.night) + ' · P. ' + range(x)
  const moment = (x: EventRow) => (
    <div className="pathPoint" key={x.id}>
      <button className="toStage" onClick={() => target(x)}>
        <span>
          <small>
            <Marker k={x.kind} />
            {label(x)} · P. {range(x)}
          </small>
          <Arrow e={x} />
          {x.text}
        </span>
        <ArrowUpRight size={15} />
      </button>
      <button
        className="pinMoment"
        aria-pressed={x === first || x === last}
        aria-label={
          (x === first || x === last ? '取消选择' : first ? '对照' : '固定') + ' · ' + label(x)
        }
        onClick={() => select(x)}
      >
        {x === first || x === last ? (
          <X size={14} />
        ) : first ? (
          <GitCompareArrows size={14} />
        ) : (
          <Pin size={13} />
        )}
        {x === first || x === last ? '取消' : first ? '对照' : '固定'}
      </button>
    </div>
  )
  const history = byNight.map((_, i) => own.filter((x) => locate.get(x.id)!.night === i))
  return (
    <div className="explore scroll pathView">
      <div className="picker">
        {candidates.map((c) => (
          <button
            key={c}
            className={a === c ? 'on' : ''}
            aria-pressed={a === c}
            onClick={() => go({ a: c, b: '' }, true)}
          >
            <Face id={c} size={39} />
            {names[c]}
          </button>
        ))}
      </div>
      <Portrait a={a} candidates={candidates} props={props} />
      {steps.length === guide.steps.length && (
        <div className="pathIntro">
          <h3>{guide.focus}</h3>
          <p>{guide.ask}</p>
        </div>
      )}
      <div className="pathMeta">
        <b>逐夜记录</b>
        <small>按已读范围 · 点动作回现场，固定两处可对读</small>
      </div>
      {first && (
        <div className="pinBar" role="status">
          <span>
            <Pin size={13} />
            {caption(first)} · {label(first)}
          </span>
          <button
            className="textbtn"
            onClick={() => {
              pin('')
              compare('')
            }}
          >
            取消固定
          </button>
          {last ? (
            <div className="pathPair">
              {[first, last]
                .sort((l, r) => own.indexOf(l) - own.indexOf(r))
                .map((x) => (
                  <button key={x.id} onClick={() => target(x)}>
                    <small>{caption(x)} ↗</small>
                    <Arrow e={x} />
                    {x.text}
                  </button>
                ))}
            </div>
          ) : (
            <small>再选一处「对照」，比较前后的表达和回应。</small>
          )}
        </div>
      )}
      <div className="pathRoll">
        {history.map((items, n) => {
          if (!items.length) return null
          const picks = items.filter((x) => selected.has(x.id))
          const outgoing = items.filter((x) => x.who.includes(a))
          const sample = outgoing.find((x) => x.kind === '>') || outgoing[0] || items[0]
          return (
            <article key={n} className={s.night === n ? 'atNight' : ''}>
              <div className="pathMeta">
                <b>
                  <Moon n={n} size={17} />
                  {night(n)}
                </b>
                <small>
                  发出 {outgoing.length}　指向 {items.filter((x) => x.to.includes(a)).length}　参与{' '}
                  {items.length}
                </small>
              </div>
              {(picks.length ? picks : [sample]).map(moment)}
              <details>
                <summary>全部 {items.length} 条记录</summary>
                <Feed
                  items={items}
                  jump={jump}
                  e={e}
                  opts={{ a, b: '', fine: true, view: 0, panel: 0 }}
                />
              </details>
            </article>
          )
        })}
      </div>
      {!own.length && <p className="muted">已读范围内暂无该人物的动作。</p>}
      <p className="hint">
        发出和指向按动作中的明确人物计算。每轮展示精选动作或首条个人发言等记录，按夜展开可核对上下文。
      </p>
    </div>
  )
}
