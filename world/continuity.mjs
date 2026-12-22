import { randomUUID } from 'node:crypto'
import { addressedTo, change, stateOf } from '../src/world/engine.ts'
import { ensure } from './errors.mjs'

// Membership pointers are separate from credentials and solo game revisions.
export async function directory(db, uid, entry, remove = false) {
  const key = 'directory/' + uid
  for (let n = 0; n < 6; n++) {
    const row = await db.getWithMetadata(key, { type: 'json' })
    const list = row?.data || []
    if (!entry) return list
    const next = list.filter((x) => x.code !== entry.code)
    if (!remove) next.unshift(entry)
    if (
      (await db.setJSON(key, next, row ? { onlyIfMatch: row.etag } : { onlyIfNew: true })).modified
    )
      return
  }
  ensure(false, '房间目录繁忙，请通过房间码重新进入。')
}

// Only timestamps and seat numbers are shared. Never send draft text.
export async function presence(db, code, seat, typing, away = false) {
  const key = 'presence/' + code
  const now = Date.now()
  for (let i = 0; i < 4; i++) {
    const row = await db.getWithMetadata(key, { type: 'json' })
    const data = row?.data || {}
    const old = data[seat]
    if (!away && old && now - old.at < 5500 && old.typing === typing) return data
    if (away) delete data[seat]
    else data[seat] = { at: now, typing }
    if (
      (await db.setJSON(key, data, row ? { onlyIfMatch: row.etag } : { onlyIfNew: true })).modified
    )
      return data
  }
  return {}
}

// Retain the first encounter and significant changes for each member separately.
export function remember(w, beat) {
  w.diaries ??= {}
  const meeting = stateOf(w).meeting
  for (const person of w.people.filter((x) => !x.player)) {
    const id = person.id
    const direct = beat.who === id || addressedTo(beat).includes(id) || beat.impact?.to === id
    if (!direct && beat.to !== '*') continue
    const journal = (w.diaries[id] ??= [])
    const peer = beat.who === id ? beat.to : beat.who
    const first = !journal.some((x) => x.peer === peer)
    const why = beat.who === id ? beat.impact?.why || beat.note : ''
    journal.push({
      id: beat.id,
      meeting,
      peer,
      from: beat.who,
      to: beat.to,
      words: beat.body.slice(0, 120),
      why: why?.slice(0, 90),
      weight:
        (first ? 5 : 0) + (direct ? 2 : 0) + (beat.impact?.major ? 6 : 0) + (beat.after ? 3 : 0),
    })
    if (journal.length > 80) {
      const eligible = journal.slice(0, -12)
      journal.splice(
        eligible.findIndex((x) => x.weight === Math.min(...eligible.map((y) => y.weight))),
        1,
      )
    }
  }
}

export function afterMeeting(w) {
  const state = stateOf(w)
  const events = w.log.slice(w.log.findLastIndex((x) => x.kind === 'meet') + 1)
  ensure(events.length, '至少发言一次再散场。')
  const bots = w.people.filter((x) => !x.player)
  const focus = events.findLast((x) => x.impact) || events.at(-1)
  const a =
    bots.find((p) => p.id === focus.who) ||
    bots.find((p) => addressedTo(focus).includes(p.id)) ||
    bots[(state.meeting - 1) % bots.length]
  const others = bots.filter((p) => p !== a)
  const b =
    others.find((p) => focus.impact?.to === p.id) ||
    others.sort((x, y) => state.get(a.id, y.id).scores[0] - state.get(a.id, x.id).scores[0])[0]
  const tense =
    focus.impact?.delta[2] > 0 ||
    state.get(a.id, b.id).scores[2] > 45 ||
    /[?？]|担心|害怕|不安|生气/.test(focus.body)
  const quote = focus.body.slice(0, 36)
  const prior = w.log.filter((x) => x.after && x.who === a.id && x.to === b.id).at(-1)
  const distance = state.get(a.id, b.id).scores[0] < 44 || focus.impact?.delta[0] < -2
  const exchange = distance
    ? [
        [
          '我没能接住那句「' + quote + '」。我想先留点距离，今晚就不聊这个了。',
          [-2, -1, 3, 1],
          '谈话触到了防备，暂时不想拉近距离。',
        ],
        [
          '好，我先不追问。等你愿意说的时候再谈。',
          [1, -1, -2, 3],
          '听到了对方的界限，决定不再追问。',
        ],
      ]
    : prior && state.meeting % 2 === 0
      ? [
          [
            '上次走出门的时候我们也一起聊过。今天听见「' + quote + '」，我想知道你后来怎么想。',
            [3, 2, -1, 2],
            '还记得上一次单独交流，主动来找对方。',
          ],
          [
            tense
              ? '原来你还记得。那天有句话我一直没说完，下次能给我一点时间吗？'
              : '今天我比上次放松了。下次我想先听听平时没怎么说话的人。',
            [2, 3, tense ? 1 : -2, 2],
            '感到自己被记住，愿意约定下一次交流。',
          ],
        ]
      : tense
        ? [
            [
              '走到门口，我还在想「' + quote + '」。我没敢当面问，你也觉得有点紧张吗？',
              [1, 1, 2, 1],
              '愿意说出顾虑，但还在试探。',
            ],
            [
              '我注意到了。下次我想先听听对方怎么说，不急着猜。',
              [2, 1, -2, 3],
              '听见了对方的犹豫，愿意一起澄清。',
            ],
          ]
        : [
            [
              '刚才那句「' + quote + '」让我停了一下。下次能不能和我一起把这件事聊完？',
              [2, 2, -1, 1],
              '愿意邀请对方延续话题。',
            ],
            [
              '可以。下次你开个头，我接着说说我自己的经历。',
              [3, 2, -1, 2],
              '约定下次主动分享，彼此更熟悉了。',
            ],
          ]
  for (const [i, [body, delta, why]] of exchange.entries()) {
    const who = i ? b.id : a.id,
      to = i ? a.id : b.id
    const beat = {
      kind: 'speech',
      id: randomUUID(),
      who,
      to,
      body,
      after: true,
      time: Date.now(),
      recall: focus.id,
      impact: change(w, who, to, delta, why),
    }
    w.log.push(beat)
    remember(w, beat)
  }
}
