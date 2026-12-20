// A branch is an ordered list of player inputs. Replaying a different prefix
// changes the simulated conversation, never the evidence in a source scenario.
export type Action = 'invite' | 'press' | 'wait'
export type Voice = { [K in Action]: string } & { repair: string; repeat: string; join: string }
export type Seat = { name: string; context: string; voice: Voice; tone: string; source: string[] }
export type Belief = { summary: string; source: string[]; reply?: string }
export type Scenario = {
  key: string
  players: readonly string[]
  seats: ReadonlyMap<string, Seat>
  perception: (observer: string, target: string) => Belief | undefined
}
export type Input = { to: string; other: string; action: Action }
export type Response = { by: string; line: string; why: string; source: string[] }
export type Turn = Input & { player: string; replies: Response[] }
export function respond(scene: Scenario, turns: readonly Turn[], input: Input): Turn {
  const { to, other, action } = input
  const target = scene.seats.get(to)
  const peer = scene.seats.get(other)
  if (!target || !scene.players.length || other === to) throw Error('请检查参与席位')
  const previous = turns.filter((t) => t.to === to).at(-1)
  const next =
    previous?.action === action ? 'repeat' : previous?.action === 'press' ? 'repair' : action
  const reason =
    next === 'repair'
      ? '上次被要求立刻表态，这次对方给了余地。'
      : next === 'repeat'
        ? '同一个人又收到同样的邀请或要求。'
        : ''
  const replies: Response[] = [
    {
      by: to,
      line: target.tone + target.voice[next],
      why: reason + target.context,
      source: target.source,
    },
  ]
  // Only the observer's own view is available here. No access to the other
  // seat's private intake, reciprocal view or the rest of the source text.
  const view = scene.perception(other, to)
  const answered = turns.some(
    (t) => t.to === to && t.replies.some((r) => r.by === other && r.line === view?.reply),
  )
  if (peer && view)
    replies.push({
      by: other,
      line: answered ? peer.voice.join : view.reply || peer.voice.join,
      why: view.summary + ' ' + peer.context,
      source: [...new Set([...view.source, ...peer.source])],
    })
  return { ...input, player: scene.players[turns.length % scene.players.length], replies }
}
export function replay(scene: Scenario, inputs: readonly Input[]) {
  const turns: Turn[] = []
  for (const input of inputs) turns.push(respond(scene, turns, input))
  return turns
}
