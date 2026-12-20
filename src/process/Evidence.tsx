import { useState } from 'react'
import { ArrowUpRight, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
import { events, locate, nick, night, range, tokens, ids, type EventRow } from '../model'
import { Arrow, Face, Marker, type Props } from '../Views'
import './process.css'

export function anchor(id: string) {
  return events.get(id)!
}
export const eventNight = (e: EventRow) => locate.get(e.id)!.night
export const keyFor = (a: string, b: string) => (ids.indexOf(a) < ids.indexOf(b) ? a + b : b + a)
export const connects = (e: EventRow, a: string, b: string) =>
  (e.who.includes(a) && e.to.includes(b)) || (e.who.includes(b) && e.to.includes(a))
export const within = (proof: string[], list: EventRow[]) =>
  proof.every((id) => list.includes(anchor(id)))

export function Evidence({
  rows,
  props,
  mainPair,
}: {
  rows: EventRow[]
  props: Props
  mainPair?: string
}) {
  const [chosen, toggle] = useState('')
  const { list, jump } = props
  return (
    <div className="evidence">
      {rows.map((x) => {
        const s = locate.get(x.id)!,
          i = s.events.indexOf(x),
          open = chosen === x.id
        const adjacent = s.events.slice(Math.max(0, i - 1), i + 3).filter((y) => list.includes(y))
        const outside = mainPair && !connects(x, mainPair[0], mainPair[1])
        return (
          <div className="evidenceItem" key={x.id}>
            <button
              className="evidenceLine"
              aria-expanded={open}
              onClick={() => toggle(open ? '' : x.id)}
            >
              <Face id={x.who} size={30} />
              <span>
                <small>
                  {night(s.night)} · P. {range(x)} {outside ? ' · 现场背景' : ''}{' '}
                  {x.sim ? ' · 同时' : ''}
                </small>
                <b>
                  <Arrow e={x} />
                </b>
                {x.text}
              </span>
              {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {open && (
              <div className="contextLines">
                {adjacent.map((y) => (
                  <button
                    key={y.id}
                    className={x === y ? 'current' : ''}
                    onClick={() => jump(y.id, 0, { fine: true, panel: 0 })}
                  >
                    <Marker k={y.kind} />
                    <span>
                      {y.sim ? '同时 · ' : ''}
                      {nick(y.who)}　{y.text}
                    </span>
                    <ArrowUpRight size={13} />
                  </button>
                ))}
                <div className="processLinks">
                  <button
                    className="textbtn"
                    onClick={() => jump(x.id, 0, { fine: true, panel: 0 })}
                  >
                    回到这个动作 <ArrowRight size={14} />
                  </button>
                  {!!s.night && props.p.view !== 2 && (
                    <button
                      className="textbtn"
                      onClick={() => jump(x.id, 2, { study: 'flow', fine: true, panel: 0 })}
                    >
                      这一夜的团体 <ArrowRight size={14} />
                    </button>
                  )}
                  {props.p.view === 2 && tokens(x).length > 0 && (
                    <button
                      className="textbtn"
                      onClick={() => jump(x.id, 1, { relation: 'path', a: tokens(x)[0], panel: 0 })}
                    >
                      看人物画像 <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
