import { fresh } from './threads.mjs'
const turns = {
  蓝妈妈: [
    '凉了就别吃了。我儿子倒好，宁可半夜叫外卖。',
    '昨晚他把门反锁了。我手里那碟水果，端着进也不是，退也不是。',
    '你们都说别管，真出了事谁替我去？',
  ],
  韩教育: [
    '迟到五分钟，算迟到。可上回拖堂二十分钟，怎么没人算？',
    '这话要写在学生评语里，家长第二天就得来找我。',
    '这个我保留意见。还有一件事，上次改时间，有人问过我吗？',
  ],
  曹人类: [
    '这里头有个偷换。刚才明明只有两个人点头，怎么就成了全体？',
    '我插一句，缺席的人算不算有表决权？',
    '少数服从多数。那少数下次索性不来了呢？',
  ],
  高热忱: [
    '给我个号码，我来打。哎，电话一通，什么都好说。',
    '等会儿，我包里有纸。谁把水杯往里挪挪。',
    '那就约个时间嘛。干吗非得在这儿猜来猜去？',
  ],
  权灵感: [
    '照这么说咱们散场得交份心得，还得查重。',
    '先声明，我笑是免费的。负责逗笑，另算。',
    '要给沉默也算工钱，今晚我可亏大了。',
  ],
  董英才: [
    '上回说好十点散，最后十点二十。多出来那二十分钟谁的？',
    '我就问一句，谁拍的板？',
    '说好要做的事，回去就没下文了。下回我不签这个字。',
  ],
  许不知: [
    '昨天打游戏，有个人一直不说话，快散队了他才说他是我同学。',
    '我手机刚震了一下，还以为是我女朋友。是外卖。',
    '门口那把伞是谁的？我来的时候就看它一直往下滴水。',
  ],
  张孤单: [
    '散场你们俩一起走了。我在电梯里按着开门，按了好久。',
    '多订了一双筷子，服务员问还等谁。我说撤了吧。',
    '那天合照，我也是后来才看见。群里没发过吧？',
  ],
}
const edges = {
  蓝妈妈: ['说得轻巧。那你来带两天试试。', '我就问一声，怎么又成管了？', '行，我多事。'],
  韩教育: ['这两个词差得可远了。', '抱歉，私事我不在这儿讲。', '您让我把句子说完。'],
  曹人类: ['这个“都”字，证据呢？', '举一个反例就够了吧。', '我不同意你这个前提。'],
  高热忱: ['得，算我白忙。', '你先别急着摇头，我还有个法子。', '那到底帮不帮嘛？'],
  权灵感: ['哟，今天还带答辩的。', '这句我可不敢接，接了又算我开玩笑。', '好，算你赢。奖品自备。'],
  董英才: ['具体点。', '这事不归我。', '说到底，谁来负责？'],
  许不知: ['啊？刚才说到哪儿了？', '也许吧。反正我没试过。', '不知道，真不知道。'],
  张孤单: ['哦。那算了。', '你那天可没这么说。', '我还以为这回能轮到我。'],
}
export function edge(actor, recent) {
  const pool = edges[actor.name]
  if (!Array.isArray(pool)) return
  const line = fresh(pool, recent)
  if (!recent.slice(-96).some((e) => e.body === line)) return line
}
const hooks = [
  [/笑|聪明|有用/, '聪明话我没有，冷笑话按斤卖。', '那可别卖给我，我今天不想笑。'],
  [
    /时间|分钟|迟到|开会|约好|答应/,
    '上回就多了二十分钟。我停车费多交了一小时。',
    '你倒算得细，提前走也没人拦你。',
  ],
  [
    /我们|大家|别人|谁也|一定|都说/,
    '等会儿，刚才有几个人点头？我只数到两个。',
    '我点头是听见了，可没说同意。',
  ],
  [
    /没人|空位|忘了|先走|一个人/,
    '上次散场我在电梯口等了半天。你们走的楼梯？',
    '我走的楼梯。原来你还在等。',
  ],
  [
    /孩子|儿子|女儿|照顾|家里|妈妈/,
    '我儿子最近管我叫室友。昨天还在冰箱上贴了分界线。',
    '那另一半他自己买菜吗？',
  ],
  [
    /电话|联系|办法|帮|没来/,
    '把号码给我，我现在就打，开免提。',
    '别打！人家同意让一屋子人听了吗？',
  ],
  [
    /规矩|老师|上课|学生|要求|应该/,
    '要按这规矩，我班里有个孩子得天天站走廊。',
    '那规矩到底谁定的？',
  ],
  [/游戏|手机|电脑|名字|钟/, '我手机里有个闹钟，叫“不要再按稍后提醒”。', '管用吗？'],
  [/声音|门口|椅子|照片/, '你们听，门外那个人又走回来了。', '是楼上吧，我刚也听见了。'],
]
export function detourReply(line) {
  if (line.includes('讲给家里人')) return '我只说自己的。别人那份，我可没问过能不能讲。'
  if (line.includes('平常打电话')) return '打电话还糟，我得来回说好几声“你先说”。'
  if (line.includes('有个朋友给我发')) return '要是我，我倒想收到一句“还在生气”。'
  if (line.includes('宁可多走两站')) return '走起来就好像时间归自己了。'
  return hooks.find((x) => x[1] === line)?.[2]
}
export function detour(plan, recent) {
  const pool = turns[plan.actor.name],
    d = plan.voice.detail
  if (
    !Array.isArray(pool) ||
    !plan.last ||
    plan.invitation ||
    !(plan.third || plan.opening) ||
    plan.relation?.hurt
  )
    return
  if (recent.slice(-4).some((e) => ['抓住细节', '另起话头'].includes(e.initiative))) return
  if (
    !d &&
    !plan.opening &&
    plan.voice.move !== '另起话头' &&
    (!plan.third || recent.length % 3 !== 0)
  )
    return
  const available = pool.filter((line) => !recent.slice(-80).some((e) => e.body.includes(line)))
  if (!available.length) return
  const owners = [
    '权灵感',
    '董英才',
    '曹人类',
    '张孤单',
    '蓝妈妈',
    '高热忱',
    '韩教育',
    '许不知',
    '许不知',
  ]
  const hook =
    d &&
    hooks.find(
      ([test, line], i) =>
        owners[i] === plan.actor.name && test.test(d.word) && !recent.some((x) => x.body === line),
    )
  if (hook) return { body: hook[1], recall: d.id, initiative: '抓住细节' }
  // If a question is still hanging, don't replace the answer with an unrelated anecdote.
  if (!plan.opening || /[？?]/.test(plan.last.body)) return
  const bridge = [
    [/等|迟到|时间|下次|钟|约|先走|散场/, /时间|迟|分钟|电梯|等/],
    [/电话|联系|消息|手机|没来|没回/, /手机|号码|电话/],
    [/家里|妈妈|孩子|父母|儿子|女儿|吃饭/, /饭|吃|家|儿子|水果|孩子/],
    [/说笑|玩笑|笑话|冷场|沉默/, /笑|沉默/],
    [/意见|同意|大家|决定|选择|规矩/, /表决|多数|同意|点头|签|规矩/],
  ]
  const link = bridge.find(([cue]) => cue.test(plan.last.body))
  const line = link && available.find((x) => link[1].test(x))
  if (line) return { body: line, recall: plan.last.id, initiative: '另起话头' }
  const thread = [
    [/先听|听我说|说完|填了/, '我刚才忙着想怎么答，漏听了半截。咱们平常打电话也这样吗？'],
    [/记得|记住|记一笔/, '我倒想问问，散场以后你们会把这里说过的话讲给家里人听吗？'],
    [/和好|解释|说开/, '昨天有个朋友给我发了句对不起。我到现在还没回，回个没事又太假了。'],
    [/等|费劲|先走/, '我有时候宁可多走两站，也不想站在车站干等。'],
  ].find(([cue, text]) => cue.test(plan.last.body) && !recent.some((x) => x.body === text))
  if (thread) return { body: thread[1], recall: plan.last.id, initiative: '另起话头' }
}
