// Interaction hypotheses and observations that complicate them. Never infer traits from counts.
export type Loop = {
  title: string
  wish: string
  strategy: string
  effect: string
  revision: string
  partner: string
  proof: string[]
}
export const loops: Record<string, Loop> = {
  L: {
    title: '我来照顾，大家就能继续',
    wish: '想有用，也想有人能看见自己的需要。',
    strategy: '别人一停住，她就组织或解释。得到赞同时，她更容易承担照料全组的责任。',
    effect: '附和让一个解释显得像是共识，被解释的人可能更难改口。',
    revision: '许不知没有认同那个比喻。后来她问游戏的意思，他能成为介绍自己生活的人。',
    partner: 'X',
    proof: [
      'ed226c51b5b3',
      'ee8028f0b402',
      'e7ffd01bb7b2',
      'e87d48df3c1f',
      'edcf6e119a0e',
      'e71f2bb19e73',
    ],
  },
  H: {
    title: '我能自己掌握距离吗',
    wish: '想靠近，又想自己选择能谈多少。',
    strategy: '在焦点转向自己时，她会推迟、挑选对象，也会通过提问转向他人。',
    effect: '同伴容易把暂时不答当成需要更多追问，或由别人替她解释。',
    revision:
      '同一轮里她不想答许不知，却愿意答权灵感。后来她问张孤单是否愿意，也听到了暂时的拒绝。',
    partner: 'Z',
    proof: [
      'e6c9286a9c6c',
      'e9ebe5784e93',
      'e6860ece564a',
      'e86d82c0fe80',
      'e0fa1d16b33f',
      'ea0a329b49df',
    ],
  },
  C: {
    title: '只谈观点，还是让我也被看见',
    wish: '想理解团体，也在意自己是否被公平理解。',
    strategy: '把张力转成一个可以争辩的问题，被别人解释时再要求依据。',
    effect: '同伴容易接着辩论或替他下结论，观察者也成了被评价的人。',
    revision: '他能直接说出压力；董英才没有接受旁人代答。结束前，两人终于重谈最早的解释。',
    partner: 'D',
    proof: [
      'e33a90c034e0',
      'e18ecfd9d65e',
      'e6fbc5afb12a',
      'e98a47cfdfea',
      'e3d56b3d4105',
      'eaf8be1975a3',
    ],
  },
  G: {
    title: '越想帮忙，对方越需要空间吗',
    wish: '想被需要，也想确认别人愿意与自己相处。',
    strategy: '听见困难就追问、建议或安慰。对方反驳时，她可能加紧说明自己的善意。',
    effect: '帮助者和被帮助者的位置被固定，第三人开始争论应不应该安慰。',
    revision:
      '问对方希望怎样被对待，她听见少问一点。后来许不知也能提醒她保护自己，照顾的方向发生互换。',
    partner: 'X',
    proof: [
      'e7285cb85127',
      'e6b65bb9d206',
      'eea315acedc3',
      'e4d1e0abc733',
      'ed0008f388cb',
      'ebb6d139563d',
    ],
  },
  Q: {
    title: '被欣赏，也被追问',
    wish: '渴望被理解，对被质疑和被冒犯的界限很敏感。',
    strategy: '用幽默、共鸣建立连接，受到质疑时又会反问或喝止。',
    effect: '有人被吸引，有人要求他说明责任。旁观者容易把几段关系放在一起审视。',
    revision: '他可以说自己并没有那么好，也愿意就自己的吼叫道歉。坦白之后有没有被接住仍需另看。',
    partner: 'X',
    proof: ['e68d6c275ecb', 'ea1be9bad616', 'ea49dbef5bd7', 'e536a3011904', 'e0dd067ad3c9'],
  },
  D: {
    title: '能解决问题的人也需要回应',
    wish: '希望被尊重，同时担心请求帮助意味着失去力量。',
    strategy: '遇到不确定时先组织、推动表态或追问责任，难受时也能继续承担组织者的位置。',
    effect: '其他人既会依赖她给出结构，也会反过来评价她太强、太远。',
    revision: '高热忱讲起她的坚强，她说出流泪后的后悔。最后，她借组织反馈的能力为自己提出请求。',
    partner: 'G',
    proof: [
      'e49cf4b84b51',
      'eb3175a7362e',
      'e9a0884107de',
      'ead254a218af',
      'e6a525494d00',
      'ee9c43a85f87',
    ],
  },
  X: {
    title: '当别人替我解释，我怎样保留选择',
    wish: '想被认真理解，又不想被怜悯或代作决定。',
    strategy: '以玩笑、反问或叫停抵抗被定义。别人越想弄清他，追问可能越密。',
    effect: '同伴既想靠近，又会在拒绝之后转而求助带领者。谁能替他说明感受成了全组的问题。',
    revision:
      '回来后他仍拒绝被救，却能为自己的言语道歉，最终主动提出延长。离开不能概括他对关系的全部态度。',
    partner: 'L',
    proof: [
      'e6b65bb9d206',
      'ed226c51b5b3',
      'e7ffd01bb7b2',
      'e87d48df3c1f',
      'ec112d777620',
      'e7a564dcc11d',
      'e899ac0b1ce2',
    ],
  },
  Z: {
    title: '顾及别人时，我的意愿在哪里',
    wish: '想保有联结，又在寻找清晰表达不同选择的办法。',
    strategy: '先肯定别人，或以追问别人的处境接近自己的疑惑。',
    effect: '他人可能急于回答和保护，她自己的判断反而需要再一次被邀请。',
    revision:
      '她会感谢对方并拒绝当下的建议，也会明确同意别人进入自己的梦。这两次选择方向不同，决定权都在她手里。',
    partner: 'H',
    proof: [
      'e6e2fd3f32f8',
      'e8232f348bb4',
      'e1d56207ad8c',
      'ea0a329b49df',
      'e79ba3b32f3c',
      'e562c1f11ec9',
    ],
  },
  T: {
    title: '被期待给出答案时，如何让成员彼此回应',
    wish: '需要维护约定，也希望成员能共同处理分歧。',
    strategy: '面对请求时有时解释边界，有时反问、等待，或请成员直接问当事人。',
    effect: '等待可能激起更多质疑；如果问题始终回到他这里，成员之间可协商的空间也会变小。',
    revision:
      '他有时直接参与，承认自己的不安；也可以把授权交给梦主。参与得多不一定意味着替人决定得更多。',
    partner: 'D',
    proof: [
      'e07e0fff4a46',
      'edeb8454fe52',
      'e9668ace564b',
      'eec0b32b046a',
      'ee1be31203fd',
      'e742bc38a255',
    ],
  },
}
