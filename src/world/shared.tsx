import { ArrowRight, UserRound, UsersRound } from 'lucide-react'
import { Face } from '../Views'
import { factors } from './engine'
import type { World, Role, Change, SaveInfo } from './engine'
export type Account = {
  id: string
  label: string
  signed: boolean
  enabled: boolean
  uses: number
  tokens: number
}
export type Choice = { id: string; label: string }
export type Seat = 'me' | 'pal'
export type Both = Record<Seat, string>
export type Data = {
  world: World
  saves: SaveInfo[]
  accounts: Account[]
  url: string
  models: Choice[]
  confirmed: boolean
}
export type Action = (op: string, p?: object) => Promise<World | undefined>
export async function api(op: string, p: object = {}, signal?: AbortSignal): Promise<Data> {
  const r = await fetch('/world/' + op, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(p),
    signal,
  })
  const data = await r.json().catch(() => ({ error: '请从完整工程的启动网页程序打开互动现场。' }))
  if (!r.ok || data.error) throw Error(data.error || '请检查本机服务。')
  return data
}
export const nameOf = (w: World, id?: string) => w.people.find((p) => p.id === id)?.name || '全组'
export function Portrait({ person, size = 36 }: { person?: Role; size?: number }) {
  if (!person) return <UsersRound size={20} />
  return person.player ? (
    <span style={{ width: size, height: size }} className={'cwPlayer ' + person.id}>
      <UserRound size={size * 0.55} />
    </span>
  ) : (
    <Face id={person.id} size={size} />
  )
}
export const signed = (d: number) => (d > 0 ? '+' : '') + d
export function Effect({ change }: { change: Change }) {
  return (
    <span className="cwEffect">
      {change.delta.map(
        (d, i) =>
          d !== 0 && (
            <span className={d > 0 === (i !== 2) ? 'pos' : 'neg'} key={i}>
              {factors[i]} {signed(d)}
            </span>
          ),
      )}
    </span>
  )
}
export function Pair({ w, from, to }: { w: World; from: string; to: string }) {
  return (
    <b className="cwPair">
      {nameOf(w, from)}
      <ArrowRight size={13} />
      {nameOf(w, to)}
    </b>
  )
}
export function Roster({
  w,
  value,
  onChange,
  exclude,
  all,
  label,
}: {
  w: Pick<World, 'people'>
  value: string
  onChange: (v: string) => void
  exclude?: string
  all?: boolean
  label: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {all && <option value="*">全组</option>}
      {w.people
        .filter((x) => x.id !== exclude)
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
    </select>
  )
}
export function Proof({ ids }: { ids?: string[] }) {
  return ids?.length ? (
    <div className="cwProof">
      原书依据{' '}
      {ids.map((id, i) => (
        <a key={id} href={'/#at=' + id + '&v=0'} target="_blank" rel="noreferrer">
          {i + 1}
        </a>
      ))}
    </div>
  ) : null
}
