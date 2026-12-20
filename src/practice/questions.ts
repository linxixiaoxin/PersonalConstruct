import { byNight, ids, names, scenes, locate, type EventRow, type Scene } from '../model'
import { chapters } from '../study/links'

export type Deck = 'night' | 'gaze' | 'pause'
export const decks = { night: '逐夜推演', gaze: '目光接话', pause: '沉默之后' }
export type Question = {
  id: string
  deck: Deck
  scene: Scene
  cue: EventRow
  next: EventRow
  options: string[]
  answer: number
  ask: string
  until: number
}
// The second guided moment is the pause. Check the very next action, not an inferred motive.
const cases: [string, string[], number][] = [
  ['谁会先打破这段目光往来？', ['张孤单回应目光', '许不知向大家介绍来意', '韩教育请下一位先说'], 1],
  [
    '有人明确反对打电话。下一条记录是什么？',
    ['带领者解释规则', '小组重新表决', '蓝妈妈质疑曹人类的意图'],
    2,
  ],
  [
    '韩教育流泪后，接下来发生了什么？',
    ['全组安静了几分钟', '曹人类立刻谈起国王', '权灵感追问梦境'],
    0,
  ],
  [
    '高热忱问他希望怎样被对待。下一步呢？',
    ['带领者提出暂停', '许不知表示希望少被追问', '张孤单转向其他成员'],
    1,
  ],
  [
    '大家收起笑容后，下一条记录落在谁身上？',
    ['许不知开始评价', '韩教育继续玩笑', '高热忱显得尴尬'],
    2,
  ],
  [
    '听到蓝妈妈说羡慕被关注，谁先回应？',
    ['高热忱表达喜欢', '董英才谈到小团体', '曹人类讨论结盟'],
    0,
  ],
  ['门关上时，先出现的是什么？', ['带领者解释离席的原因', '大家看向门口', '一名成员追出门去'], 1],
  ['权灵感道歉后，许不知的下一步是什么？', ['点头致谢', '追问他的用意', '攥拳轻拍胸口'], 2],
  [
    '张孤单抢先回答，下一条记录是什么？',
    ['董英才把问题还给曹人类', '带领者宣布换话题', '曹人类立刻补充原因'],
    0,
  ],
  [
    '玩笑过后，张孤单把头垂得更低。接下来呢？',
    ['有人继续讲笑话', '张孤单立刻解释', '带领者提醒大家不要施压'],
    2,
  ],
  [
    '高热忱转头征求许可，接下来发生了什么？',
    ['张孤单同意', '带领者替她回答', '其他人先开始改写'],
    0,
  ],
  [
    '带领者谈起相遇的意义，紧接着发生了什么？',
    ['韩教育谈平静', '许不知含泪停顿', '全组一起鼓掌'],
    1,
  ],
]

const guided: Question[] = chapters.slice(1).map((ch) => {
  const cue = ch.steps[1].event,
    next = ch.scene.events[ch.scene.events.indexOf(cue) + 1]
  const [ask, options, answer] = cases[ch.n - 1]
  return {
    id: 'night/' + cue.id,
    deck: 'night',
    scene: ch.scene,
    cue,
    next,
    ask,
    options,
    answer,
    until: ch.scene.end,
  }
})
const individual = (c: string) => c.length === 1 && ids.includes(c)
const sequence: Question[] = scenes
  .filter((s) => s.night > 0)
  .flatMap((scene) =>
    scene.events.flatMap((cue, i) => {
      const next = scene.events[i + 1]
      if (!next || next.kind !== '>' || next.sim || !individual(next.who)) return []
      const gaze =
        cue.kind === ':' && individual(cue.who) && individual(cue.to) && cue.who !== cue.to
      if (!gaze && cue.kind !== '-') return []
      const deck: Deck = gaze ? 'gaze' : 'pause'
      return [
        {
          id: deck + '/' + cue.id,
          deck,
          scene,
          cue,
          next,
          until: next.end,
          ask: gaze ? '这一眼之后，紧接着发言的是谁？' : '停顿或无人回应之后，谁先开口？',
          options: [...ids].map((k) => names[k]),
          answer: ids.indexOf(next.who),
        },
      ]
    }),
  )

export const questions = [...guided, ...sequence]
export const bank = new Map(questions.map((q) => [q.id, q]))
export const allowed = (q: Question, base: number, current: Scene, limit: number) =>
  q.until <= (q.scene === current ? limit : base)
export function reviewFor(q: Question, base: number) {
  const rows = byNight[q.scene.night]
  return rows
    .slice(rows.indexOf(q.scene))
    .flatMap((s) => s.reviews)
    .find((r) => r.end <= base && r.end >= q.next.end)
}
export const contextFor = (q: Question) => {
  const i = q.scene.events.indexOf(q.cue)
  return q.scene.events.slice(Math.max(0, i - 2), i + 1)
}
export type Attempt = {
  id: string
  choice: number
  reason: string
  reflection: string
  time: number
}
export const stamp = (q: Question) =>
  decks[q.deck] + ' · 第 ' + q.scene.night + ' 夜 · P. ' + q.cue.page
export function download(filename: string, lines: string[]) {
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = filename + '.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
