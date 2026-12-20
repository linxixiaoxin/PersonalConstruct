import { L } from './cast/L'
import { H } from './cast/H'
import { C } from './cast/C'
import { G } from './cast/G'
import { Q } from './cast/Q'
import { D } from './cast/D'
import { X } from './cast/X'
import { Z } from './cast/Z'
import { T } from './cast/T'
import type { Actor, Person, Reading, State } from './schema'
import type { EventRow } from '../model'
import { locate } from '../model'
import { cast } from './schema'

export const actors = { L, H, C, G, Q, D, X, Z, T } satisfies { [K in Person]: Actor<K> }
export const moves = {
  frame: '说明立场',
  challenge: '提出异议',
  ask: '试着询问',
  hold: '留出停顿',
  care: '回应他人',
  share: '说出自己',
}

// Check membership, not just the last page. A one-scene preview leaves gaps in the book.
export function snapshot(rows: EventRow[], through: number) {
  const seen = new Set(rows.map((x) => x.id))
  const knows = (proof: string[]) => proof.every((id) => seen.has(id))
  const when = (item: { proof: string[] }) => locate.get(item.proof.at(-1)!)!.night
  const available = (item: { proof: string[] }) => when(item) <= through && knows(item.proof)
  const history = (from: Person, to: Person) => {
    const views: Partial<Record<Person, Reading[]>> = actors[from].views
    return (views[to] ?? []).filter(available)
  }
  const at = (id: Person, index = through): State | undefined => {
    const state = actors[id].nights[index - 1]
    return state && knows(state.proof) ? state : undefined
  }
  const people = cast.filter((id) => rows.some((e) => e.who.includes(id) || e.to.includes(id)))
  return { knows, when, available, history, at, people }
}
export type Lens = ReturnType<typeof snapshot>
