import { all, names, night, roles } from '../model'
import { cast } from '../people/schema'
import { actors, snapshot } from '../people/model'
import { baseScores } from './engine'
import type { Role, Setup, Tie } from './engine'

function player(id: string, name: string): Role {
  return {
    id,
    name,
    role: '新加入的成员',
    persona: '',
    need: '',
    guard: '',
    secret: '',
    player: true,
  }
}
export function setup(n = 0, dual = false): Setup {
  const lens = snapshot(all, n)
  const people: Role[] = cast.map((id, i) => {
    const a = actors[id].intake,
      state = lens.at(id)
    return {
      id,
      name: names[id],
      role: roles[i],
      persona: a.habit + '留意' + a.attention + (state ? ' 上次的状态是' + state.thought : ''),
      need: a.need,
      guard: a.threat,
      secret: '',
      source: [...a.proof, ...(state?.proof || [])],
    }
  })
  const ties: Tie[] = []
  for (const from of cast)
    for (const to of cast) {
      const v = lens.history(from, to).at(-1)
      if (v && n) ties.push({ from, to, scores: baseScores(), view: v.thought, source: v.proof })
    }
  people.push(player('me', '我'))
  if (dual) people.push(player('pal', '伙伴'))
  return {
    title: n ? night(n) + '之后' : '第一次围坐',
    source: n ? '忘忧十二夜 · 截至' + night(n) : '忘忧十二夜 · 初识',
    context:
      (n ? '前几次聚会后，有新成员加入。' : '第一次见面，大家围坐成一圈。') +
      '有人想先听听，有人急着打破沉默。今天，你愿意让别人怎样认识你？',
    people,
    ties,
  }
}
export function office(dual = false): Setup {
  const s = setup(0, dual)
  const team = [
    [
      '舒宁',
      '财务总监',
      '拿数字追问，常常最后才说自己的担忧。',
      '保住现金流',
      '承担失控的成本',
      '下季度融资有变数。',
    ],
    [
      '任岩',
      '销售负责人',
      '爱讲大客户的具体承诺。',
      '拿到足够资源',
      '在客户面前失信',
      '曾私下承诺月底交付。',
    ],
    [
      '林澈',
      '技术负责人',
      '听到不确定的目标就追问边界。',
      '让成员能按时休息',
      '团队再次透支',
      '两位骨干刚刚提出离职。',
    ],
    [
      '程心',
      '客户成功负责人',
      '从被忽略的客户说起。',
      '修复老客户信任',
      '只看签约金额',
      '一个老客户想解约。',
    ],
    [
      '沈岚',
      '总经理',
      '先听不同意见，再要一个能执行的决定。',
      '形成共同优先级',
      '分歧演变成站队',
      '董事会要求两天内回复。',
    ],
  ]
  const people: Role[] = team.map(([name, role, persona, need, guard, secret], i) => ({
    name,
    role,
    persona,
    need,
    guard,
    secret,
    id: cast[i],
  }))
  return {
    ...s,
    people: [
      ...people,
      ...s.people
        .filter((p) => p.player)
        .map((p) => ({ ...p, role: p.id === 'me' ? '产品负责人' : '运营负责人' })),
    ],
    source: '原创 · 经营会议',
    title: '只剩一支团队',
    context:
      '月底前只够做一件事。接大客户的定制单，还是先解决老客户反复投诉的稳定性问题？散会前需要确定优先级和责任人。',
  }
}
