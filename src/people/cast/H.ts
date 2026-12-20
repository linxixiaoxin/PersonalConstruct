import type { Actor } from '../schema'

export const H: Actor<'H'> = {
  id: 'H',
  intake: {
    proof: ['ededb05358d4', 'edd2ad4d8acc', 'ebdb0b2a4fad', 'e3428fefda10'],
    need: '希望靠近重要的人，还能自己决定何时说、说多少。',
    attention: '谁能听出迟疑，谁急于把下一步定下来。',
    threat: '别人期待的好事迫近时，自己的不安没有位置。',
    habit: '先延缓决定，等确认可以停下，才把担心说出来。',
    check: '她在不同人面前的犹豫程度相同吗？也要看问题本身有多难。',
  },
  nights: [
    {
      proof: ['eccb5be8feda', 'e20d65d9ce14', 'eca6536ceff9'],
      title: '先让别人说',
      move: 'hold',
      thought: '她能带一班学生，却在这个圈里紧张。暂时让出顺序，给了她时间辨认自己愿意说什么。',
    },
    {
      proof: ['e18ee9e6a159', 'e9e994cb34fb', 'ec8f35528f18'],
      title: '迟到也让我知道自己重要',
      move: 'share',
      thought:
        '发现缺席牵动了这么多人，她在道歉中也感到了自己的分量。随后她愿意回头看自己上次的话有多重。',
    },
    {
      proof: ['e19e82c7b7b5', 'ea9d00fb4e64', 'e0c05f63a1e5', 'e8b115856616'],
      title: '让失去的担心有了听众',
      move: 'share',
      thought:
        '她把反复出现的梦说给大家。后来被直接问到感受，她从身体的疼痛说到害怕失去未婚夫，终于把婚期背后的不安说得具体。',
    },
    {
      proof: ['efd2634e8084', 'e009ced0b842', 'ed4f4ff7e0a7', 'ec8207737a1c'],
      title: '递过纸巾，又替孩子追问',
      move: 'challenge',
      thought:
        '同情母亲和想替孩子讨一个说法，在她身上交替出现。她接着提起自己小时候被送走的经历，给强烈反应添了个人背景。',
    },
    {
      proof: ['e017144a144f', 'e66df1a37d3b', 'ecbf53e8096d'],
      title: '婚姻里的自己',
      move: 'share',
      thought:
        '她起先坚持爱就应当不放弃。等张孤单讲出婚姻裂缝，她也承认害怕成为那样的妻子，原则里露出了对未来的担心。',
    },
    {
      proof: ['e0ad07ee78d2', 'e2bf5541b1fc', 'e1640f9c2f9a'],
      title: '越听越怕结婚',
      move: 'hold',
      thought:
        '她先想澄清那次相遇，听到权灵感讲另一段往来又急着知道后来。别人的选择把她对婚姻的不确定感推回了眼前。',
    },
    {
      proof: ['e60f70b8606a', 'e7f5f7f959f2', 'ea973020d42c'],
      title: '信任可以带着等待',
      move: 'care',
      thought:
        '她向曹人类表达信任，也愿意尊重他开口的时间。轮到说自己的期待时，她试着描述想遇到怎样的伴侣。',
    },
    {
      proof: ['efb32ac334ce', 'e7ed495a5b33', 'e1a2449a5205'],
      title: '说出不想失去谁',
      move: 'share',
      thought:
        '讨论人会不会重复父母的样子之后，她当面对蓝妈妈讲出失去这段关系的担心。那个曾被她追问的人已经很重要。',
    },
    {
      proof: ['e9ebe5784e93', 'e86d82c0fe80', 'e56f2794a0d7', 'e6a99d3eff95'],
      title: '同一道问题，选择向谁回答',
      move: 'hold',
      thought:
        '许不知问时她先停下，权灵感问时又愿意说。她在试着分辨哪一刻适合自己开口，也明确想更平静地享受亲密。',
    },
    {
      proof: ['e923e2ab7b21', 'e0fa1d16b33f'],
      title: '把身体的经验变成邀请',
      move: 'ask',
      thought:
        '发现自己的手臂也有反应，她先说自己是怎么缓过来的，再询问对方是否愿意尝试。同感在这里仍给彼此留了余地。',
    },
    {
      proof: ['e75e86959e7a', 'e6c3a16d42f9', 'e9316167c412'],
      title: '记住每一个人',
      move: 'share',
      thought:
        '她一一看过大家，发现自己可以把人留在心里。想念有了一个去处，结束便不再只有失去这一面。',
    },
    {
      proof: ['e3038a2cc86d', 'ee0b198a79cd', 'ec260e4f9a8e'],
      title: '平静地谈下一步',
      move: 'frame',
      thought:
        '临近散场，她发起未来计划的分享，还想同伴侣进一步了解关系。从暂时跳过自己，到能主动邀请大家说话，场合也已经不同了。',
    },
  ],
  views: {
    L: [
      {
        proof: ['ec185b872215'],
        kind: 'read',
        thought: '她先听见的是对教师责任的质疑，急着为自己的职业立场辩护。',
      },
      {
        proof: ['e009ced0b842', 'ed4f4ff7e0a7'],
        kind: 'read',
        thought: '她开始把眼前的母亲放在孩子的处境里看，追问孩子有没有选择。',
      },
      {
        proof: ['ec9b898300b5'],
        kind: 'said',
        thought: '她觉得蓝妈妈太把幸福寄托在孩子身上，自己的生活反倒失了重心。',
      },
      {
        proof: ['e1a2449a5205'],
        kind: 'said',
        thought: '她亲口告诉蓝妈妈，自己害怕失去这段关系。',
      },
      {
        proof: ['e75e86959e7a'],
        kind: 'said',
        thought: '她肯定蓝妈妈告别时的诚意和自己感受到的变化。',
      },
    ],
    C: [
      {
        proof: ['eca6536ceff9'],
        kind: 'read',
        thought: '她把课堂上的自在和这里的紧张讲给另一位教师，似乎愿意让他看到反差。',
      },
      {
        proof: ['e60f70b8606a', 'e7f5f7f959f2'],
        kind: 'said',
        thought: '她表达了对曹人类的信任，也明确尊重他的表达时机。',
      },
      {
        proof: ['ed48f2aadf77', 'e56f2794a0d7'],
        kind: 'said',
        thought: '她形容自己从远远欣赏才华，到感到对方能把她心里的话说出来。',
      },
    ],
    G: [
      {
        proof: ['e8d20224118b'],
        kind: 'said',
        thought: '她用玩笑把高热忱描绘成帮带领者说话的人。玩笑的认真程度未知。',
      },
      {
        proof: ['ebb29098d8c2'],
        kind: 'read',
        thought: '她又想知道高热忱信任别人的根据。这位热心同伴的判断对她仍是个问题。',
      },
    ],
    Q: [
      {
        proof: ['e0c05f63a1e5', 'e8b115856616'],
        kind: 'read',
        thought: '说起失去未婚夫的担忧时，她把权灵感当成能继续听下去的人。',
      },
      {
        proof: ['ebb1a6e96cf6', 'eeb7476a74ba'],
        kind: 'read',
        thought:
          '听到自己的梦让权灵感想起女友，她有点不好意思。自己也会影响这位倾听者，似乎令她意外。',
      },
      { proof: ['ec9b898300b5'], kind: 'said', thought: '她用绅士风度来形容权灵感。' },
      {
        proof: ['e2bf5541b1fc'],
        kind: 'read',
        thought: '听到他的另一段关系，她吃惊地追问后来。亲近和疑问可以同时存在。',
      },
      {
        proof: ['e6860ece564a', 'e86d82c0fe80'],
        kind: 'said',
        thought: '她明确说自己愿意回答他。这里能确定的是这一次的选择。',
      },
    ],
    D: [
      {
        proof: ['e7c0820d6ffb'],
        kind: 'read',
        thought: '她担心争吵，可能希望董英才先听到自己有一个梦要讲。',
      },
      {
        proof: ['ec9b898300b5'],
        kind: 'said',
        thought: '她曾把董英才形容得强势，即使觉得有道理也不容易听进去。',
      },
      {
        proof: ['ef03c884f170'],
        kind: 'said',
        thought: '她后来当面肯定董英才身上能同时看到智慧和力量。',
      },
    ],
    X: [
      {
        proof: ['e30bcbaefefe', 'ea6f5f7d5e46'],
        kind: 'read',
        thought: '她想知道许不知如何判断自己是否认真，像是把他当成另一种恋爱经验的提供者。',
      },
      { proof: ['ec9b898300b5'], kind: 'said', thought: '她认为他举止冷淡，内里却有热度。' },
      {
        proof: ['e6c9286a9c6c', 'e9ebe5784e93'],
        kind: 'read',
        thought: '这次她不愿接下他的追问。只能确认此刻有距离。',
      },
      {
        proof: ['e1159e23e8d3'],
        kind: 'read',
        thought: '后来她却主动想听他更真切的感受，仍有了解他的兴趣。',
      },
    ],
    Z: [
      {
        proof: ['e69122a8a752'],
        kind: 'said',
        thought: '她记得张孤单给过支持，并关心对方的不适。',
      },
      {
        proof: ['ecbf53e8096d'],
        kind: 'said',
        thought: '她坦白张孤单的婚姻让自己想到了最怕成为的那种妻子。',
      },
      { proof: ['ec9b898300b5'], kind: 'said', thought: '她在张孤单身上感到很深的忧愁。' },
      {
        proof: ['e923e2ab7b21', 'e0fa1d16b33f'],
        kind: 'read',
        thought: '她从身体的相似感靠近张孤单，也愿意由对方决定要不要继续。',
      },
      { proof: ['e0fb66bc6107'], kind: 'said', thought: '她最后看见并肯定了张孤单自己的选择。' },
    ],
    T: [
      {
        proof: ['e6a99d3eff95'],
        kind: 'read',
        thought: '她把平静享受亲密的愿望说给带领者，似乎允许他见证这件私事。',
      },
      {
        proof: ['e8efc2fdc92f', 'e3038a2cc86d'],
        kind: 'said',
        thought: '她说，感到带领者把大家放在心里，让她对结束更平静了。',
      },
    ],
  },
}
