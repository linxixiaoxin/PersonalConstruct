import type { Actor } from '../schema'

export const G: Actor<'G'> = {
  id: 'G',
  intake: {
    proof: ['eac7cfb2d1da', 'e6cddb167465', 'e3dd0dd21c9f'],
    need: '希望帮助真的有用，也想弄清自己在多人关系中的位置。',
    attention: '谁没有被照顾到，沉默是不是需要有人接手。',
    threat: '自己努力靠近，对方却感到被干涉，或者根本没有看见这份努力。',
    habit: '借社区工作的经验给建议，用安慰、调停或追问加入。',
    check: '当别人明确说不需要帮忙，她会怎样继续参与？',
  },
  nights: [
    {
      proof: ['e25586a48efe', 'e0c29a72a4c1', 'e0ad4afd4c9c'],
      title: '先找大家能合作的办法',
      move: 'frame',
      thought:
        '她试着协调顺序和自愿，也肯定先开口的人。让大家还能一起往下走，可能正是她熟悉的参与方式。',
    },
    {
      proof: ['ec2c614085c5', 'e826cf9afbaa', 'e3ae51347c59'],
      title: '从担心安危到强调责任',
      move: 'challenge',
      thought:
        '迟到者没有出现时，她惦记安全。人回来了，她又要求道歉。她想让对方知道，留下来等的人也受了影响。',
    },
    {
      proof: ['e44ef3785b1a', 'eb7bc4e83c2c'],
      title: '说出自己没被看见',
      move: 'share',
      thought:
        '刚开始她还在解释梦。借着被抛下的感受，她说起自己在这里也没被看到，助人者有了自己的请求。',
    },
    {
      proof: ['e6c83ed03178', 'eb393a653279', 'e7285cb85127'],
      title: '问问我的话有没有伤你',
      move: 'ask',
      thought:
        '她一度质疑许不知怎样区分关心和窥探，后来又回头询问影响。她容许自己的好意和对方的感受有出入。',
    },
    {
      proof: ['e077512ed637', 'e880a7258192', 'e58619f93685', 'ea07901fe0c3'],
      title: '是谁需要这份帮助',
      move: 'ask',
      thought:
        '张孤单的讲述触动了她。她开始反问自己会不会主动寻找需要帮助的人，曹人类也在问她能从付出里获得什么。',
    },
    {
      proof: ['e2c33d8370a3', 'e14eb198ff54', 'e8d8340e15fd'],
      title: '想听真话，也忍不住出主意',
      move: 'care',
      thought:
        '她一开始就邀请真实反馈，还追问关心是否一视同仁。说到权灵感的困扰时，又很自然地给了解决办法。',
    },
    {
      proof: ['e4cd554d31e1', 'e2e8c60a4f52', 'ee8028f0b402'],
      title: '相信大家能接住',
      move: 'care',
      thought:
        '她向曹人类保证小组能听。许不知讲完后，她认同了蓝妈妈的比喻。确信自己理解对方，也有可能让她少问一句。',
    },
    {
      proof: ['e1de734f8d03', 'ec112d777620', 'eda1c2d2e2a0'],
      title: '热心碰到拒绝',
      move: 'hold',
      thought:
        '追问为什么离开，听见对方不想被当成需要拯救的人，她一时语塞。暂时没话说，也给两人的老习惯留了一个停顿。',
    },
    {
      proof: ['e9a0884107de', 'e6f6f781ba69', 'edb8e67d7982'],
      title: '把兴趣放回自己',
      move: 'share',
      thought:
        '她从别人坚强的样子谈到自己的成长经历，终于提出想更多关注自己。她也在寻找除了帮忙以外留在这里的方式。',
    },
    {
      proof: ['e59fa17f9cb5', 'e0e36335f674', 'e15499daa459'],
      title: '先等她说完',
      move: 'hold',
      thought:
        '她认出了自己的好奇。面对众人急着反应，她请大家安静，再确认讲述的人是否已经说完。帮助这次表现为留出时间。',
    },
    {
      proof: ['e4ca15a06028', 'e04c5491ea0c', 'e30ff1343d0d', 'eead8b599a52'],
      title: '在进入别人故事前先问',
      move: 'ask',
      thought:
        '她能接受许不知对自己的回应，也在尝试参与梦境前转向梦主征得许可。她依然主动，决定权却可以交出去。',
    },
    {
      proof: ['ebefa10b98e8', 'ebbd99a2cf0b', 'eff66d28d5ee'],
      title: '把经历留下来',
      move: 'share',
      thought:
        '关心蓝妈妈时她愿意改换问法。谈到下一步，她想写下自己的团体经历。她有了一个不需要别人先求助也能做的选择。',
    },
  ],
  views: {
    L: [
      { proof: ['e0c29a72a4c1'], kind: 'said', thought: '她肯定蓝妈妈带头开场的贡献。' },
      {
        proof: ['ea07901fe0c3'],
        kind: 'said',
        thought: '她觉得蓝妈妈虽有焦虑却有自己的想法，只是太想做一个好人。',
      },
      {
        proof: ['e4ddea8087c5'],
        kind: 'said',
        thought: '她直接说出喜欢蓝妈妈，回应了对方关于无人问津的担心。',
      },
    ],
    H: [
      {
        proof: ['e826cf9afbaa'],
        kind: 'read',
        thought: '她认为韩教育需要回应让大家等待的影响，要求她道歉。',
      },
      { proof: ['e971e375c23e'], kind: 'said', thought: '她也直接肯定韩教育分享的勇气。' },
      {
        proof: ['ea07901fe0c3'],
        kind: 'said',
        thought: '她曾把韩教育显露脆弱理解为会影响甚至控制别人。这只是高热忱的解释。',
      },
    ],
    C: [
      { proof: ['ec42336f3980'], kind: 'said', thought: '她指出曹人类在此刻影响了整个小组。' },
      {
        proof: ['e5ea39f8a843'],
        kind: 'read',
        thought: '当他的玩笑打断了情绪，她又担心这份影响会伤人。',
      },
      {
        proof: ['ea07901fe0c3'],
        kind: 'said',
        thought: '她用皇帝作比，听出了曹人类分派角色时居于中心的口吻。',
      },
      {
        proof: ['e4cd554d31e1'],
        kind: 'read',
        thought: '她向他表示大家可以承接，似乎也看见了这个人开口前的迟疑。',
      },
    ],
    Q: [
      { proof: ['eb0505b261f1'], kind: 'read', thought: '她先把他放在可以去安慰伴侣的位置上。' },
      {
        proof: ['ea07901fe0c3', 'ec9b898300b5'],
        kind: 'said',
        thought: '她觉得权灵感显得温暖，同时还记得他起初的不耐烦，对变化怎样发生很感兴趣。',
      },
      {
        proof: ['e14eb198ff54'],
        kind: 'read',
        thought: '她又想确认，这种关心会不会因对象而有区别。',
      },
    ],
    D: [
      { proof: ['ef9dd9333e30'], kind: 'said', thought: '她曾直言董英才的回应显得太冷。' },
      {
        proof: ['ea00f9df3f06'],
        kind: 'read',
        thought: '她开始猜想，对方是否难以承受浓烈的情感。这是她提出的问题。',
      },
      { proof: ['e9a0884107de'], kind: 'said', thought: '她向董英才说出一直以来对她坚强的印象。' },
      {
        proof: ['e812a459ecc6'],
        kind: 'read',
        thought: '她甚至想邀请董英才到社区讲课，似乎愿意把同伴的能力带到自己的工作场合。',
      },
    ],
    X: [
      { proof: ['e4ee9b0fa2f9'], kind: 'said', thought: '她曾直接用不可靠评价他。' },
      {
        proof: ['eb393a653279', 'e7285cb85127'],
        kind: 'read',
        thought: '她开始考虑自己的询问也许会让他不舒服，把尺度交给他说明。',
      },
      {
        proof: ['ea07901fe0c3'],
        kind: 'said',
        thought: '她看到尖锐言辞下柔软、排斥虚假的一面，也说自己并不讨厌他。',
      },
      {
        proof: ['e1de734f8d03', 'ec112d777620', 'eda1c2d2e2a0'],
        kind: 'read',
        thought: '许不知拒绝被拯救让她一时语塞。她以为的关心，对方可能感到压力。',
      },
      {
        proof: ['e4ca15a06028', 'e6f1cbd5b172', 'e04c5491ea0c'],
        kind: 'read',
        thought: '她接纳他对两人相互映照的说法。这个常反驳她的人，也可能让她感到被理解。',
      },
    ],
    Z: [
      {
        proof: ['e7993ebd463e'],
        kind: 'read',
        thought: '她先把张孤单当作能一起讨论安全感和职业经验的同伴。',
      },
      {
        proof: ['ea07901fe0c3', 'ec9b898300b5'],
        kind: 'said',
        thought: '她曾觉得张孤单像还没完全醒来，婚姻和育儿的痕迹没有想象中明显。',
      },
      {
        proof: ['e15499daa459', 'e5a63f4a9d16'],
        kind: 'read',
        thought: '她此时更在意张孤单独自承受的辛苦，也想确认对方有机会说完。',
      },
      { proof: ['eead8b599a52'], kind: 'read', thought: '她把是否改写梦的决定交给了张孤单本人。' },
    ],
    T: [
      { proof: ['e38860ac2c8e'], kind: 'said', thought: '她把带领者的提问理解成请大家共同决定。' },
      { proof: ['ee4c3bbee4a4'], kind: 'read', thought: '她也期待他提供更明确的安排。' },
      {
        proof: ['eb7bc4e83c2c'],
        kind: 'read',
        thought: '她能向他讲出自己没有被看见的体验，似乎盼望得到他个人的回应。',
      },
      {
        proof: ['e30ff1343d0d', 'ee1be31203fd', 'eead8b599a52'],
        kind: 'read',
        thought: '她仍会去请教方法，也能接受他提醒自己先征求梦主的许可。',
      },
    ],
  },
}
