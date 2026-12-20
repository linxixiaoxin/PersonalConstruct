export const cast = ['L', 'H', 'C', 'G', 'Q', 'D', 'X', 'Z', 'T'] as const
export type Person = (typeof cast)[number]
export type Move = 'frame' | 'challenge' | 'ask' | 'hold' | 'care' | 'share'
export type Reading = { proof: string[]; kind: 'said' | 'read'; thought: string }
export type State = { proof: string[]; title: string; move: Move; thought: string }
export type Intake = {
  proof: string[]
  need: string
  attention: string
  threat: string
  habit: string
  check: string
}
export type Actor<K extends Person> = {
  id: K
  intake: Intake
  nights: State[]
  views: Record<Exclude<Person, K>, Reading[]>
}
