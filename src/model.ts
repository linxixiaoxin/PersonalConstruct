import data from './data/book.json'
export type Scene = (typeof data.scenes)[number]
export type EventRow = Scene['events'][number]
export type Position = {
  id: string
  view: number
  fine: boolean
  a: string
  b: string
  tag: string
  panel: number
  playing?: boolean
  study?: string
  desk?: 'mind' | 'pair' | 'trial' | 'library'
  relation?: 'path' | 'network' | 'dyad'
  scope?: 'group' | 'intake' | 'all'
  compare?: number
  cumulative?: boolean
  col?: number
  metric?: 'listen' | 'moves'
}
export type Entry = {
  at: string
  id: string
  text: string
  until: number
  reply: string
  name: string
  time: number
  mine?: boolean
  deleted?: boolean
}
export type Room = {
  code: string
  owner: boolean
  host: string
  active: boolean
  people: string[]
  comments: Entry[]
  rev: number
  pos: Position
  poll?: Poll
  reports?: Poll[]
}
export type Poll = {
  id: string
  question: string
  total: number
  counts?: number[]
  choice?: number
  time: number
}
export const { scenes, seats, charts } = data
export const names: Record<string, string> = {
  L: '蓝妈妈',
  H: '韩教育',
  C: '曹人类',
  G: '高热忱',
  Q: '权灵感',
  D: '董英才',
  X: '许不知',
  Z: '张孤单',
  T: '带领者',
  A: '全组',
  U: '部分成员',
  O: '场外',
}
export const ids = 'LHCGQDXZT'
export const nick = (s: string) => [...s].map((i) => names[i]).join('、')
export const interviews = [12, 18, 22, 25, 28, 31, 34, 37, 11]
export const roles = [
  '工程师，44 岁',
  '初中教师，26 岁',
  '大学教师，38 岁',
  '社区工作者，35 岁',
  '自媒体编辑，25 岁',
  '企业培训主管，40 岁',
  '街舞老师，22 岁',
  '钢琴老师，30 岁',
  '团体咨询师',
]
export const titles = [
  '入组访谈',
  '初见与试探',
  '空椅与规则',
  '梦里的位置',
  '靠近与刺痛',
  '彼此的镜子',
  '边界与信任',
  '旧事与离席',
  '重新靠近',
  '共鸣与独立',
  '思念与回声',
  '未完的告别',
  '最后的相聚',
]
export const nums = '〇 一 二 三 四 五 六 七 八 九 十 十一 十二'.split(' ')
export const night = (i: number) => (i ? '第' + nums[i] + '夜' : '入组访谈')
export const kind: Record<string, string> = {
  '>': '发言',
  ':': '目光',
  '+': '动作',
  '-': '沉默',
  '!': '出入',
}
export const all = scenes.flatMap((s) => s.events)
export const locate = new Map(scenes.flatMap((s) => s.events.map((e) => [e.id, s] as const)))
export const events = new Map(all.map((e) => [e.id, e]))
export const first = scenes.find((s) => s.title === '目光里的交接')!
export const start: Position = {
  id: first.events[2].id,
  view: 0,
  fine: false,
  a: 'X',
  b: '',
  panel: 0,
  tag: first.tag,
}
export const tags = Array.from(new Set(scenes.map((s) => s.tag)))
export const byNight = titles.map((_, i) => scenes.filter((s) => s.night === i))
export const startPages = byNight.map((ss) => ss[0].page)
export const range = (x: { page: number; end: number }) =>
  x.page === x.end ? x.page : x.page + '–' + x.end
export const tokens = (e: EventRow) => [
  ...new Set((e.who + e.to).split('').filter((c) => ids.includes(c))),
]
export const whoAt = (s: Scene, e: EventRow) =>
  s.night > 0 ? seats[s.night] : s === scenes[0] ? 'T' : 'T' + ids[scenes.indexOf(s) - 1]
export function present(n: number, c: string, e: EventRow) {
  if (
    n === 2 &&
    c === 'H' &&
    all.indexOf(e) < all.findIndex((x) => x.who === 'H' && x.kind === '!')
  )
    return '未到'
  if (
    n === 7 &&
    c === 'X' &&
    all.indexOf(e) >= all.findIndex((x) => x.who === 'X' && x.kind === '!')
  )
    return '离席'
  return ''
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('twelve-' + key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('twelve-' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function clean(v: Partial<Position> | undefined): Position {
  if (!v || !events.has(v.id || '')) return start
  const allowed = (id?: string) =>
    typeof id === 'string' &&
    (v.view === 6 ? /^([1-9]|1[012])$/.test(id) : id.length === 1 && ids.includes(id))
      ? id
      : ''
  const a = allowed(v.a)
  const study =
    v.view === 2 &&
    v.study &&
    /^(flow|guide|books|topics|(?:theory|method)(?:\/[a-z]{1,16})?)$/.test(v.study)
      ? v.study
      : undefined
  return {
    id: v.id!,
    view: [0, 1, 2, 3, 4, 5, 6].includes(v.view!) ? v.view! : 0,
    col:
      (v.view === 5 || v.view === 6) &&
      Number.isInteger(v.col) &&
      v.col! >= 1 &&
      v.col! <= (v.view === 6 ? 8 : 12)
        ? v.col
        : undefined,
    metric: v.view === 5 && (v.metric === 'listen' || v.metric === 'moves') ? v.metric : undefined,
    desk:
      v.view === 4 && v.desk && ['pair', 'trial', 'library'].includes(v.desk) ? v.desk : undefined,
    fine: !!v.fine,
    a,
    b: a && v.b !== a ? allowed(v.b) : '',
    panel: v.panel === 1 ? 1 : 0,
    tag: tags.includes(v.tag!) ? v.tag! : locate.get(v.id!)!.tag,
    study,
    ...(v.view === 1
      ? {
          relation:
            v.relation === 'path' || v.relation === 'network' || v.relation === 'dyad'
              ? v.relation
              : undefined,
          scope:
            v.scope === 'group' || v.scope === 'intake' || v.scope === 'all' ? v.scope : undefined,
          compare:
            Number.isInteger(v.compare) && v.compare! >= 1 && v.compare! <= 12
              ? v.compare
              : undefined,
          cumulative: v.cumulative === true || undefined,
        }
      : {}),
  }
}
export function fromLink(q: URLSearchParams) {
  return clean({
    id: q.get('at') || '',
    view: +(q.get('v') || '0'),
    desk: q.get('desk') as Position['desk'],
    a: q.get('a') || '',
    b: q.get('b') || '',
    fine: q.get('step') === '1',
    tag: q.has('topic') ? tags[Number(q.get('topic'))] : '',
    study: q.get('study') || (q.has('topic') ? 'topics' : 'guide'),
    relation: q.get('rel') as Position['relation'],
    scope: q.get('range') as Position['scope'],
    compare: Number(q.get('vs')),
    cumulative: q.get('sum') === '1',
  })
}
export function urlFor(p: Position) {
  if (p.view === 5 || p.view === 6) {
    const data = new URLSearchParams({
      atlas: p.view === 5 ? 'nights' : 'jury',
      n: String(p.col ?? (p.view === 5 ? locate.get(p.id)?.night || 1 : 1)),
    })
    if (p.a) data.set('a', p.a)
    if (p.b) data.set('b', p.b)
    if (p.metric) data.set('metric', p.metric)
    return location.href.split('#')[0] + '#' + data
  }
  const q = new URLSearchParams({ at: p.id, v: String(p.view), pg: String(events.get(p.id)!.page) })
  if (p.fine) q.set('step', '1')
  if (p.view === 3) q.set('a', p.a)
  if (p.view === 4) {
    q.set('a', p.a)
    if (p.b) q.set('b', p.b)
    if (p.desk) q.set('desk', p.desk)
  }
  if (p.view === 1) {
    q.set('a', p.a)
    if (p.b) q.set('b', p.b)
    if (p.relation) q.set('rel', p.relation)
    if (p.scope) q.set('range', p.scope)
    if (p.compare) q.set('vs', String(p.compare))
    if (p.cumulative) q.set('sum', '1')
  }
  if (p.view === 2) {
    if (p.study === 'topics') q.set('topic', String(tags.indexOf(p.tag)))
    q.set('study', p.study || 'guide')
  }
  return location.href.split('#')[0] + '#' + q
}
export function makeToken() {
  const a = new Uint8Array(24)
  crypto.getRandomValues(a)
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('')
}
let token = read('identity', '') || makeToken()
save('identity', token)
export async function request(
  op: string,
  code: string,
  name: string,
  extra: object = {},
): Promise<Room> {
  const r = await fetch('/api/' + op, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, name, token, ...extra }),
    signal: AbortSignal.timeout(6000),
  })
  const data = await r.json().catch(() => ({ error: '请在读书会服务器中打开网页' }))
  if (!r.ok || data.error) throw new Error(data.error || '暂时无法连接读书会')
  return data
}
export const searchable = (e: EventRow) =>
  nick(e.who) +
  ' ' +
  nick(e.to) +
  ' ' +
  e.text +
  ' ' +
  kind[e.kind] +
  ' ' +
  (e.reply ? '接话' : '') +
  ' ' +
  e.page
export const groups: Record<string, string[]> = {
  沉默与表达: ['沉默', '目光', '自主'],
  亲密与疏离: ['亲密', '家庭', '分离'],
  权力与规范: ['权威', '角色', '边界'],
  团体如何回应: ['冲突', '支持', '修复', '梦境'],
}
export const questions: Record<string, string> = {
  沉默: '谁先打破安静？那一刻，谁获得了表达的机会？',
  目光: '目光落在谁身上？对方有怎样的回应？',
  家庭: '过去的家庭角色如何在眼前的关系里重现？',
  冲突: '当分歧出现，谁在旁观，谁加入了争论？',
  权威: '此刻谁被期待给出答案，谁在挑战这个期待？',
  角色: '同一个人在不同的关系中承担哪些角色？',
  自主: '谁正在替谁作决定？当事人能否拒绝？',
  亲密: '试着靠近别人时，成员在担心什么？',
  分离: '结束将近时，谁选择靠近，谁想先离开？',
  修复: '谁重新提起了之前的伤害，回应有什么不同？',
  支持: '给予帮助的方式，和收到的感受一致吗？',
  边界: '什么约定受到挑战，决定权在谁手中？',
  梦境: '同一个意象，为不同的人唤起了什么？',
}

export const lenses: Record<string, [string, string, string]> = {
  目光: [
    '人际沟通',
    '留意谁在说话结束前就开始寻找下一位发言者。',
    '移开视线也可能是为了思考。若被注视者没有开口，邀请发言的解释就需要重新考虑。',
  ],
  沉默: [
    '团体规范',
    '观察谁先打破停顿，以及新话题是否沿用此前的规则。',
    '安静也可能是共同消化情绪。若稍后的话题仍紧扣原来的感受，未必是在回避。',
  ],
  边界: [
    '团体契约',
    '把提出规则的人和受到规则影响的人放在一起看。',
    '遵守约定与感到安全并不总是同时出现。听听受影响者能否说出不同意见。',
  ],
  权威: [
    '角色与权力',
    '比较成员向带领者提问和直接向同伴提问时，谁拥有决定权。',
    '向带领者求助也可能只是需要信息。先看对方得到说明后是否还要求代为决定。',
  ],
  支持: [
    '共情与回应',
    '留意帮助到来之前，当事人有没有表达自己需要什么。',
    '被帮助的人可能更需要安静或自主。观察他是否接着讲、打断，或明确拒绝。',
  ],
  冲突: [
    '小组互动',
    '争执中谁被邀请站队，谁又在尝试让不同意见同时存在？',
    '争执可能只针对一件具体的事。若双方随后能自由合作，不宜认定形成了固定阵营。',
  ],
  修复: [
    '关系修复',
    '辨认道歉、接收与重新协商分别发生在何时。',
    '只有一方表达歉意时，关系是否改变仍不确定。找找另一方的语言和行动。',
  ],
  亲密: [
    '依恋与自主',
    '注意成员表达想靠近的愿望时，有没有同时保留拒绝的空间。',
    '保持距离也可能是在照顾自己的节奏。一次犹豫不足以确定一个人的依恋方式。',
  ],
  自主: [
    '存在主义',
    '比较别人替当事人设定的目标和他自己愿意承担的选择。',
    '一个选择也可能受到现场压力影响。能否改口或暂缓决定，是值得看的线索。',
  ],
  角色: [
    '角色期待',
    '把成员自述的角色和别人请他扮演的角色分开记录。',
    '熟悉某项工作并不意味着总愿意承担这个位置。留意他何时提出不同的需要。',
  ],
  家庭: [
    '家庭系统',
    '把过去家庭关系里的分工和当下请求帮助的方式并列观察。',
    '相似措辞也可能来自眼前的情境。若本人没有建立关联，就暂时保留这条疑问。',
  ],
  梦境: [
    '自由联想',
    '分清做梦者自己的联想与其他成员受到触动后的联想。',
    '意象可以有多种含义。如果做梦者没有认同某个解释，先保留分歧。',
  ],
  分离: [
    '存在主义',
    '注意成员如何同时谈论失去与自己今后想做的事。',
    '沉默、玩笑或提前离开各有情境。只有当事人确认时，才把这些行动和告别联系起来。',
  ],
}
export function isHere(n: number, c: string, e: EventRow) {
  return n > 0 && !present(n, c, e)
}
export function contextKind(e: EventRow) {
  const s = locate.get(e.id)!
  return s.night === 0
    ? e.kind === '+' && e.who === 'T'
      ? '访谈小结'
      : '私下访谈'
    : e.kind === '>'
      ? e.who === 'T'
        ? '带领者发言'
        : '成员发言'
      : '现场观察'
}
