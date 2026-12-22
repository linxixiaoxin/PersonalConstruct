import { byNight, ids, present, read, type EventRow } from '../model'

// Each row is one night. Use the original recorded interactions and page ranges,
// never the invented dialogue of the separate interactive story.
const stops: [number, number, string][][] = [
  [
    [1, 1, '一段很长的安静之后，谁愿意先说自己的事？'],
    [5, 2, '当评价被当面追问，回应会来自谁？'],
    [9, 1, '第二次打破沉默的人，和第一次一样吗？'],
  ],
  [
    [0, 2, '大家都看见了空位。谁先把它说出来？'],
    [3, 1, '是谁把眼前的比较，带回了过去的关系？'],
    [6, 1, '谁接过了“理想社会”这个说法？'],
  ],
  [
    [0, 4, '目光绕了一圈，谁把问题抛给了带领者？'],
    [3, 2, '梦醒了，谁先说出自己听梦时的感受？'],
    [6, 1, '谁站出来，为还没讲完的故事留一点时间？'],
  ],
  [
    [0, 2, '目光聚在一个人身上，接下来谁先说话？'],
    [3, 1, '从一个孩子到两个女儿，谁想起了自己的家？'],
    [5, 3, '哭声渐渐停下来，谁把困惑交给带领者？'],
  ],
  [
    [0, 7, '有人被理解了。谁把两个人的回应连在一起？'],
    [2, 1, '痛苦还在，谁想多听一会儿？'],
    [4, 1, '谁先注意到说话时的距离感？'],
  ],
  [
    [0, 1, '谁愿意先听听别人眼中的自己？'],
    [2, 1, '有人再一次被点名，谁接了话？'],
    [4, 2, '沉默之后，谁谈起了自己对婚姻的担心？'],
  ],
  [
    [0, 1, '谁带着上一周未完的话回到这里？'],
    [2, 1, '关于选择的讨论，让谁想到自己被排斥的经历？'],
    [4, 1, '几分钟过去了，谁说自己还没消化这些话？'],
  ],
  [
    [0, 1, '重新围坐后，谁说了第一句话？'],
    [2, 1, '谁选择当面回应，而没有继续谈论别人？'],
    [4, 1, '谁接过了邀请别人说话的任务？'],
  ],
  [
    [0, 1, '这一次，谁还挂念着上周别人说过的话？'],
    [2, 1, '肯定之后，谁忽然提到了分别？'],
    [4, 4, '谁把同一个问题交给了下一个人？'],
  ],
  [
    [0, 3, '倒数第三次见面，谁提议从歌开始？'],
    [2, 1, '谁在听完感受之后，再一次提起无助？'],
    [4, 1, '谁回应了这次请求，也提醒大家留意压力？'],
  ],
  [
    [0, 4, '被关心的人会接话，还是有其他人加入？'],
    [2, 2, '眼泪落下来以后，谁说起自己动不了的感觉？'],
    [4, 1, '谁把这次告别说给了过去的家人？'],
  ],
  [
    [0, 2, '最后一次聚会，谁先回望自己的变化？'],
    [3, 3, '大家看着同一个人，谁先请求分享自己的观察？'],
    [5, 11, '手牵起来之后，谁起头唱了歌？'],
  ],
]
export const moments = stops.flatMap((row, i) =>
  row.map(([index, step, question], j) => {
    const scene = byNight[i + 1][index]
    const answer = scene.events[step]
    const candidates = [...ids].filter((c) => !present(i + 1, c, answer) && c !== answer.who)
    const options = [
      candidates[(i + j) % candidates.length],
      candidates[(i + j + 4) % candidates.length],
    ]
    options.splice((i * 2 + j + 1) % 3, 0, answer.who)
    return {
      scene,
      answer,
      question,
      options,
      context: scene.events.slice(Math.max(0, step - 3), step),
      index: i * 3 + j,
    }
  }),
)
export type Guess = { first: string; last: string; tries: number }
export type Scores = Record<string, Guess>
export function scores() {
  const raw = read<Scores>('firstVoice', {})
  const valid: Scores = {}
  for (const { options, answer } of moments) {
    const g = raw?.[answer.id]
    if (
      g &&
      options.includes(g.first) &&
      options.includes(g.last) &&
      Number.isInteger(g.tries) &&
      g.tries > 0
    )
      valid[answer.id] = g
  }
  return valid
}
export const link = (event: EventRow) => '/#at=' + event.id + '&v=0'
