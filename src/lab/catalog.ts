import { theories } from '../study/theories'
import { methods } from '../study/methods'
import { sources } from '../study/library'

export const references = {
  ...sources,
  safety: {
    name: '工作团队的心理安全与学习行为',
    author: 'Amy C. Edmondson · 1999',
    note: '对一家制造企业 51 个工作团队的研究。团队心理安全与学习行为存在关联。',
    url: 'https://doi.org/10.2307/2666999',
  },
  hidden: {
    name: '决策中未共享信息的汇集',
    author: 'Garold Stasser、William Titus · 1985',
    note: '在候选人选择任务里操纵信息分布，看讨论能否把最初分散在成员手里的信息拼起来。',
    url: 'https://doi.org/10.1037/0022-3514.48.6.1467',
  },
  ignorance: {
    name: '多元无知与校园饮酒规范',
    author: 'Deborah Prentice、Dale Miller · 1993',
    note: '分别询问自己的态度和对同伴态度的估计，发现学生可能把自己的不适看成少数。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/8433272/',
  },
  minority: {
    name: '少数派影响的元分析',
    author: 'Wendy Wood 等 · 1994',
    note: '综合 97 项实验。影响在不面对倡议者、间接相关的测量上尤其明显。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/8016284/',
  },
  conflict: {
    name: '任务冲突、关系冲突与团队绩效',
    author: 'Carsten De Dreu、Laurie Weingart · 2003',
    note: '元分析提醒我们，两类冲突都可能伴随较差表现，任务复杂程度和两类冲突的纠缠值得注意。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/12940412/',
  },
  voice: {
    name: '发言权、控制与程序公平',
    author: 'E. Allan Lind、Ruth Kanfer、P. Christopher Earley · 1990',
    note: '比较没有发言、事后表达、决定前表达三种安排，考察公平感。',
    url: 'https://scholars.duke.edu/publication/784529',
  },
  debrief: {
    name: '个人和团队复盘能改善表现吗',
    author: 'Scott Tannenbaum、Christopher Cerasoli · 2013',
    note: '综合 46 个样本的复盘研究。关注练习目标、复盘对象和测量是否一致。',
    url: 'https://pubmed.ncbi.nlm.nih.gov/23516804/',
  },
}
export type Ref = keyof typeof references
type Card = {
  name: string
  by: string
  question: string
  idea: string
  cues: string[][]
  limit: string
  refs: Ref[]
}
export const catalog = {
  ...theories,
  safety: {
    name: '团队心理安全',
    by: '埃德蒙森 · 组织行为',
    question: '一个人说出坏消息以后，下一位还敢说吗？',
    idea: '团队心理安全是一种对人际风险的共同预期。承认错误、提出疑问或请求帮助，会不会换来羞辱或惩罚？与其数会上有几次笑声，可以跟住一次冒险发言的下半场。',
    cues: [
      ['风险', '新人是否先加上“可能是我没搞懂”，才敢报告故障？'],
      ['回应', '负责人追问信息，还是追究说话人的资格？'],
      ['余波', '第二个人也说出问题，还是改在散会后私下说？'],
    ],
    limit:
      '一次沉默可能源于信息不足。单个成员感到放松也不足以代表全组。研究发现的关联不保证某一句话一定能改变氛围。',
    refs: ['safety'],
  },
  hidden: {
    name: '共享信息偏差与隐藏信息',
    by: '斯塔瑟与泰特斯 · 群体决策',
    question: '大家已经讨论了很久，为何关键证据还没上桌？',
    idea: '共同知道的事实有更多机会被提起，也更容易得到附和。有些任务中，只有把不同成员手上的独有信息合起来，才看得出哪一个选择更好。讨论时间变长不一定能补上这个缺口。',
    cues: [
      ['事前分布', '给每条信息标注谁在会前就知道。重复次数不能充当独立来源数。'],
      ['进入讨论', '有人第一次说出新线索时，后面的人追问了吗？'],
      ['进入决策', '新线索有没有改写选项、门槛或行动？'],
    ],
    limit:
      '事后知道答案才发现遗漏，容易低估当时的不确定性。只有先知道信息怎样分布，才能检验是否真的发生了共享偏差。',
    refs: ['hidden'],
  },
  ignorance: {
    name: '多元无知',
    by: '普伦蒂斯与米勒 · 规范知觉',
    question: '会不会每个人都以为只有自己有保留？',
    idea: '几个人可能私下都不赞成一件事，却各自以为别人赞成，并在公开场合顺着那个想象中的多数。大家互相观察，谨慎的表态就成了下一位误读的证据。',
    cues: [
      ['第一层', '我自己希望怎样？'],
      ['第二层', '我以为其他人大多希望怎样？'],
      ['第三层', '把彼此独立的原始回答汇总后，我对多数的估计还成立吗？'],
    ],
    limit:
      '怕惩罚而附和的人可能很清楚别人也不同意。只有比较真实分布与各自估计，才分得清误判和策略性沉默。校园研究不能直接替每个家庭下结论。',
    refs: ['ignorance'],
  },
  minority: {
    name: '少数派影响',
    by: '伍德等 · 社会影响',
    question: '没人当场改口，异议还可能留下什么？',
    idea: '观察少数意见的影响，可以把公开站队、私人判断、后来采用的标准分开看。一个人嘴上没有赞成异议者，下一次却沿用了对方提出的检验方式。',
    cues: [
      ['当下', '谁公开附议？谁只是要求再看一次资料？'],
      ['迁移', '有没有人把异议中的标准带进另一个议题？'],
      ['延迟', '下一次碰面时，谁主动重提这个疑问？'],
    ],
    limit: '相同想法可能独立出现。一致坚持不保证观点正确，少数本身也不代表道德优势。',
    refs: ['minority', 'groups'],
  },
  conflict: {
    name: '任务冲突与关系冲突',
    by: '德德鲁与温加特 · 团队研究',
    question: '哪一句话把对方案的分歧变成了对人的判断？',
    idea: '任务冲突涉及做什么、依据是什么。关系冲突涉及彼此的敌意或不相容。讨论从“谁承担损失”滑向“你一向自私”之后，证据可能仍然是原来的证据，发言的代价却改变了。',
    cues: [
      ['对象', '两边在反驳数字、解释流程，还是评价对方的品性？'],
      ['转折', '标出第一次人身归因，以及另一方下一句在保卫什么。'],
      ['再合作', '两人能否一起约定一项可能推翻自己主张的观察？'],
    ],
    limit: '不能把争吵自动视为建设性。也要防止用“回到事实”跳过确实发生的冒犯。',
    refs: ['conflict', 'repair'],
  },
  voice: {
    name: '程序公平与发言权',
    by: '林德等 · 社会心理学',
    question: '被允许说话时，还有什么能被改变？',
    idea: '公平感会受决定如何形成的影响。让人表达可能有助于公平感，即使发言并不直接决定结果。实验中，决定前得到表达机会和决定后再表达也有差别。',
    cues: [
      ['时机', '先把决定作出的时间标在纸上，再放上征求意见的时间。'],
      ['权限', '谁能改选项、定规则、暂停或提出申诉？'],
      ['回应', '没有采纳的意见有没有得到具体解释？'],
    ],
    limit: '感到公平不代表资源分布一定合理。表达、决定、执行和承担后果可能落在四个不同的人身上。',
    refs: ['voice', 'groups'],
  },
  debrief: {
    name: '团队复盘与学习',
    by: '坦嫩鲍姆与塞拉索利 · 团队训练',
    question: '下次遇到同一个信号，谁会做一件不同的事？',
    idea: '结构化复盘把事前预期、实际经过、可能解释和下一次试验连起来。按当时可获得的信息重建选择，能让后来才知道的事留在它应该出现的时间点。',
    cues: [
      ['预期', '先各自写当时以为会发生什么，保留原始版本。'],
      ['落差', '在时间线上定位第一次意外，不急着问责任归谁。'],
      ['行动', '确定一个信号、一个可执行动作，以及复查时间。'],
    ],
    limit: '练习中的表现变化不等同于长期改变。复盘不要求成员交出私人感受，允许跳过。',
    refs: ['debrief'],
  },
} satisfies Record<string, Card>
export type Topic = keyof typeof catalog
export const topics = Object.keys(catalog) as Topic[]
export const tools = {
  ...methods,
  split: {
    name: '两面纸条',
    theory: 'ignorance',
    use: '当一群人看起来都很赞成，分离自己的选择和对多数的估计。',
    steps: [
      '先独立写赞成、保留或反对，可以不交。',
      '在背面猜全组会有几人保留，不能先互看。',
      '只公布汇总，比较估计与真实分布，再讨论是否要重开决定。',
    ],
    prompt: '哪一种意见被我们估计得太少了？',
    caution: '极小团体里匿名很脆弱，不要用敏感议题或追查是谁写的。',
  },
  inventory: {
    name: '独有信息轮',
    theory: 'hidden',
    use: '把收集事实和宣布立场分成两轮。',
    steps: [
      '先写每个人独立掌握的事实和来源。',
      '第一轮只补充未出现的事实，重复来源只记一次。',
      '第二轮逐条询问它会改变哪个选项，最后再表态。',
    ],
    prompt: '哪条信息只有你在会前见过？',
    caution: '别强求每人必须贡献新消息，可以说没有。',
  },
  rights: {
    name: '决定权时间线',
    theory: 'voice',
    use: '当有人抱怨走过场时，核对表达与决定的先后。',
    steps: [
      '标记提出备选、锁定决定和开始执行的时刻。',
      '把每个人实际得到的表达机会画上去。',
      '说明仍能改什么，哪些意见需要事后答复。',
    ],
    prompt: '这次讨论结束前，谁有权改动哪一项？',
    caution: '不能更改的事项要预先明确。',
  },
  rewind: {
    name: '退回分歧前一句',
    theory: 'conflict',
    use: '让两种解释都有机会被证据改变。',
    steps: [
      '各挑一句仍在谈事情的发言。',
      '标出第一句关于人品或动机的判断。',
      '重说那句话，只保留可见行动、自己受的影响和一个请求。',
    ],
    prompt: '什么观察会让我们都愿意修改原来的判断？',
    caution: '如果当事人想暂停，先尊重暂停。',
  },
  test: {
    name: '记录下一次意外',
    theory: 'debrief',
    use: '在记忆改写之前留下一条事前判断。',
    steps: [
      '写一个具体可见的预测，标记把握程度。',
      '回看接下来的三次动作，记下支持和反例。',
      '再写一种不同解释，并明确下次怎样分辨。',
    ],
    prompt: '我把什么当成理所当然，实际发生了什么？',
    caution: '没有出现的事可能只是还没轮到。',
  },
}
export type ToolId = keyof typeof tools
export const paths: { name: string; ask: string; ids: Topic[] }[] = [
  {
    name: '入组与秩序',
    ask: '一群人怎样成为一个团体？',
    ids: ['field', 'stages', 'norms', 'bion'],
  },
  {
    name: '归属与表达',
    ask: '说出不同想法要付什么代价？',
    ids: ['cohesion', 'safety', 'ignorance'],
  },
  { name: '影响与决策', ask: '哪些声音真正改变了决定？', ids: ['voice', 'hidden', 'minority'] },
  {
    name: '反馈与修复',
    ask: '关系怎样在对话中改变？',
    ids: ['matrix', 'here', 'conflict', 'repair'],
  },
  { name: '结束与迁移', ask: '散场以后可以带走什么？', ids: ['existence', 'debrief'] },
]
export const transfer: Record<Topic, [number, ToolId, Topic, string]> = {
  field: [1, 'map', 'norms', '若大家同时低头记录，还能用同样的眼神交出发言权吗？'],
  stages: [12, 'closing', 'existence', '结束时重新商量是否续组，是否也像刚认识时一样在试探规则？'],
  norms: [11, 'boundary', 'voice', '谁能提议改变一个梦，谁有权拒绝改动？'],
  bion: [2, 'process', 'voice', '如果先讲清表决规则，大家还会齐刷刷转向带领者吗？'],
  matrix: [3, 'echo', 'here', '同一种形象传到第二个人那里，留下了谁的处境？'],
  here: [5, 'feedback', 'repair', '把“你在开玩笑”换成“我注意到你刚才停了一下”，下一句会怎样？'],
  cohesion: [6, 'echo', 'ignorance', '几个人更亲近以后，谁发现自己在圈外？'],
  repair: [8, 'mend', 'conflict', '道歉让哪两人重新开口，旁观者的顾虑又由谁承接？'],
  existence: [12, 'closing', 'cohesion', '如果只剩一次见面，哪些话你想亲自说，哪些愿望需要放下？'],
  safety: [4, 'feedback', 'norms', '一次明确说停，下一轮提问有没有跟着改变？'],
  hidden: [2, 'inventory', 'minority', '表决前，联系的时机和是否联系这两件事都已说清了吗？'],
  ignorance: [9, 'split', 'cohesion', '若只看公开肯定，能不能推知接受肯定的人也觉得轻松？'],
  minority: [2, 'map', 'voice', '那句反对有没有改变大家随后要回答的问题？'],
  conflict: [7, 'rewind', 'repair', '对一个比喻的分歧，何时成为对当事人处境的定义？'],
  voice: [2, 'rights', 'bion', '五个人举手之前，谁同意过采用多数表决？'],
  debrief: [8, 'test', 'here', '拿第七夜的猜测和第八夜本人实际说出的理由逐项比较。'],
}
export const libraryLink = (id: Topic, mode = 'concept') =>
  '#world=library&topic=' + id + '&mode=' + mode
export const stageLink = (id = '') => '#world=cases' + (id ? '&story=' + id : '')
