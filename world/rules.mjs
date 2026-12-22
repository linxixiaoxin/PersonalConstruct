import { enrichNight } from '../src/world/offstage.ts'
import { tuning } from '../src/world/interior.ts'
const randomUUID = () => crypto.randomUUID()
import { nightPages } from '../src/world/minds.ts'
import { listen, socialBeat } from './encounter.mjs'
import { ensure } from './errors.mjs'
import { stateOf, change } from '../src/world/engine.ts'
function checkText(s, max = 600, required = false) {
  ensure(
    typeof s === 'string' && s.length <= max && (!required || s.trim()),
    '请检查必填内容及字数。',
  )
  return s.trim()
}
function validate(s) {
  checkText(s.title, 45, true)
  checkText(s.context, 1200, true)
  checkText(s.source, 80)
  ensure(Array.isArray(s.people) && s.people.length <= 11)
  const ids = new Set(),
    names = new Set()
  for (const p of s.people) {
    ensure(['me', 'pal', ...'LHCGQDXZT'].includes(p.id) && !ids.has(p.id))
    ensure(!!p.player === ['me', 'pal'].includes(p.id))
    const name = checkText(p.name, 18, true)
    ensure(!names.has(name), '请给每位成员不同的名字。')
    ids.add(p.id)
    names.add(name)
    for (const key of ['role', 'persona', 'need', 'guard', 'secret']) checkText(p[key])
  }
  ensure(ids.has('me') && s.people.filter((p) => !p.player).length >= 2, '请至少选择两位模拟成员。')
  ensure(Array.isArray(s.ties) && s.ties.length <= 110)
  for (const t of s.ties) {
    ensure(ids.has(t.from) && ids.has(t.to) && t.from !== t.to)
    checkText(t.view)
    ensure(
      Array.isArray(t.scores) &&
        t.scores.length === 4 &&
        t.scores.every((x) => Number.isInteger(x) && x >= 0 && x <= 100),
    )
  }
  return {
    title: s.title.trim(),
    context: s.context.trim(),
    source: s.source,
    people: s.people,
    ties: s.ties,
  }
}
function demo(w) {
  ensure(['Z', 'X', 'L'].every((id) => w.people.some((p) => p.id === id)))
  const first = {
    who: 'Z',
    to: '*',
    gaze: 'X',
    body: '每次轮到我，大家就突然很安静。我有点想知道，你们在等什么？',
    notice: '我一开口，屋里就静了。',
    note: '我怕大家只是在礼貌地等我说完。',
    wish: '想听到一点真实的反应。',
  }
  const second = {
    who: 'L',
    to: 'Z',
    gaze: 'Z',
    body: '我刚才差点就接话了，又怕打断你。',
    notice: '她看向了许不知。',
    note: '原来我忍住不说，也会让她难受。',
    wish: '我希望她知道我在听。',
    impact: change(w, 'L', 'Z', [2, 3, -1, 4], '她愿意直接问我们，我才知道沉默给她的感觉。'),
  }
  const third = {
    who: 'X',
    to: 'L',
    gaze: 'Z',
    body: '我跟你正好相反。我怕一开口，就得说点特别有用的话。',
    notice: '蓝妈妈说自己怕打断人。',
    note: '我也有点紧张，终于有人先说了。',
    wish: '能不能说一句没什么用的话？',
    impact: change(w, 'X', 'L', [4, 2, -3, 1], '她先说出顾虑，我也敢承认自己的紧张。'),
  }
  const fourth = {
    who: 'Z',
    to: 'X',
    gaze: 'X',
    body: '你刚刚这句就够了。刚才我还以为，你是不想听我说。',
    notice: '他刚才也怕说错。',
    note: '我好像把他的为难当成了拒绝。',
    wish: '想靠近一点，听听其他人的感觉。',
    impact: change(w, 'Z', 'X', [4, 3, -4, 5], '听到他也会为难，我对刚才的沉默有了另一种理解。'),
  }
  for (const item of [first, second, third, fourth])
    w.log.push({
      ...item,
      kind: 'speech',
      id: randomUUID(),
      sample: true,
      recall: w.log.at(-1)?.id,
    })
}
const describe = (w) => ({
  id: w.id,
  title: w.title,
  origin: w.origin,
  updated: w.updated,
  count: w.log.length,
  meetings: stateOf(w).meeting,
})
export { validate, demo, describe }
export function stage(w, p) {
  if (p.tuning)
    Object.defineProperty(w, 'tuning', {
      value: tuning(p.tuning),
      configurable: true,
      enumerable: false,
    })
  if (!p.pilot) return
  ensure(
    w.people.some((x) => x.player && x.id === p.seat) &&
      w.people.some((x) => !x.player && x.id === p.pilot),
  )
  Object.defineProperty(w, 'pilot', { value: p.pilot, configurable: true, enumerable: false })
}
export function advance(w, op, p, generated) {
  if (op === 'fork') {
    ensure(Number.isInteger(p.at) && p.at >= 0 && p.at <= w.log.length)
    return {
      ...w,
      id: randomUUID(),
      origin: { id: w.id, at: p.at },
      title: checkText(p.title, 45, true),
      log: w.log.slice(0, p.at),
      diaries: undefined,
    }
  }
  const id = randomUUID()
  if (op === 'listen') {
    w.log.push(listen(w))
  } else if (op === 'meet') {
    const days = p.days ?? 7
    ensure([1, 7, 30].includes(days))
    if (p.letter)
      ensure(
        w.people.some(
          (x) => !x.player && x.id === p.letter.id && x.id !== 'T' && x.id !== w.pilot,
        ) &&
          ['me', 'pal'].includes(p.seat) &&
          checkText(p.letter.body, 180, true),
      )
    w.log.push({
      days,
      id,
      who: '*',
      to: '*',
      kind: 'meet',
      body: checkText(p.context, 1200, true),
      ...generated,
      night: generated?.night ? enrichNight(w, generated.night, true, p) : nightPages(w, p),
    })
  } else {
    ensure(w.people.some((x) => x.player && x.id === p.seat))
    const who = op === 'say' && w.pilot ? w.pilot : p.seat
    ensure(p.to !== who && (p.to === '*' || w.people.some((x) => x.id === p.to)))
    const common = { id, who, to: p.to, ...(who !== p.seat ? { performed: true } : {}) }
    if (op === 'rating') {
      ensure(
        p.to !== '*' &&
          Array.isArray(p.delta) &&
          p.delta.length === 4 &&
          p.delta.every(Number.isFinite),
      )
      const body = checkText(p.body, 120, true)
      const impact = change(w, p.seat, p.to, p.delta, body, p.major === true)
      ensure(
        impact.delta.some((x) => x),
        '请至少改变一项分值。',
      )
      w.log.push({ ...common, kind: 'rating', body, impact })
    } else {
      ensure(op === 'say' && ['silent', 'gesture', 'speech'].includes(p.kind))
      if (p.recipients !== undefined) {
        const list = p.recipients
        ensure(
          Array.isArray(list) &&
            list.length > 1 &&
            list.length < w.people.length &&
            list[0] === p.to &&
            new Set(list).size === list.length &&
            list.every((id) => id !== who && w.people.some((person) => person.id === id)),
          '请选择不同的在场成员。',
        )
        common.recipients = [...list]
      }
      if (p.reply) ensure(w.log.some((e) => e.kind !== 'rating' && e.id === p.reply))
      w.log.push(
        socialBeat(w, {
          ...common,
          kind: p.kind,
          body: p.kind === 'silent' ? '沉默了一会儿。' : checkText(p.body, 600, true),
          gaze: p.to === '*' || common.recipients ? undefined : p.to,
          reply: p.reply,
        }),
      )
    }
  }
  return w
}
