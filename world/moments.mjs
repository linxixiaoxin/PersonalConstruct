// Small, role-owned events. An unfinished story can be revisited from the same save.
import { fresh } from './threads.mjs'
const stories = {
  L: [
    ['买菜时我又拿了三人份。', '冰箱', '我把多的那份给楼下送去了。'],
    ['我把那把备用钥匙还给我儿子了。', '钥匙', '他接过去就揣兜里了，倒显得我很隆重。'],
    ['听见他喊妈，我还以为又是找袜子。', '袜子', '原来是问我要不要一起下楼吃宵夜。'],
    ['我去唱歌了，没给家里留饭。', '晚饭', '唱到一半，我还是看了三回手机。'],
    ['昨天我在他门外站了一会儿。', '房门', '转身的时候他开了门。我们俩都吓了一跳。'],
  ],
  H: [
    ['有人约我周末见面，我说再看看。', '周末', '其实我已经挑好了要穿的衣服。'],
    ['昨天我把写了半页的评语划掉了。', '评语', '我一直想说的就四个字，我很喜欢。'],
    ['我试着拒绝了一次代课。', '代课', '人家回了个好字，我看了十分钟。'],
    ['家长会我忘了带稿子。', '稿子', '我也没想到，偏偏那一场聊得最久。'],
    ['有人叫错了我名字。', '名字', '第三次我才纠正他。'],
  ],
  C: [
    ['我约人下棋，他说改天。', '棋', '我都把棋摆好了。'],
    ['读书会上我忍住一个反例。', '反例', '等散了场，我又追出去补了一句。'],
    ['我查了半天一个词的出处。', '出处', '等找到了，他们早聊别的去了。'],
    ['朋友说，跟我吃饭像答题。', '吃饭', '你看，我连他这话都想找个反例。'],
    ['我坐在最后一排，没带笔记本。', '笔记本', '头一次记得人家穿的什么颜色。'],
  ],
  G: [
    ['我去帮人搬家，到了才知道搬完了。', '搬家', '还好带了两瓶水，不然手都不知道往哪儿摆。'],
    ['昨天轮到我请人帮忙了。', '帮忙', '电话通了，我先问他最近忙不忙。'],
    ['我给楼下送汤去，人没在。', '汤', '回来路上洒了一半，我倒有点轻松。'],
    ['这礼拜志愿者名单里没我。', '名单', '我翻到背面又看了一遍。'],
    ['隔壁借走我一张折叠椅。', '椅子', '我还想替他摆好，他关门了。'],
  ],
  Q: [
    ['群里我发了张特别丑的自拍。', '自拍', '这回没人跟我斗图，都问我是不是没睡好。'],
    ['有个段子我讲到一半忘了结尾。', '段子', '倒是那会儿大家笑得最响。'],
    ['我把店门口那块手写牌收了。', '招牌', '第二天有人问，今天怎么没笑话看了。'],
    ['昨天有人很认真地夸我。', '夸奖', '我装没听清，让他再说一次。'],
    ['聚餐我故意迟了十分钟。', '聚餐', '隔着门就听见他们笑了，挺不是滋味。'],
  ],
  D: [
    ['我把会议提前结束了。', '散会', '屋里没人走，还以为我有事要宣布。'],
    ['我今天是坐公交来的。', '公交', '车开过两站，我居然没急。'],
    ['助理把我的安排全调了。', '安排', '我想挑个毛病，偏偏比我排得好。'],
    ['我把手机关了一下午。', '手机', '开机的时候，只有一条取件码。'],
    ['我试着把最后签字那栏空出来。', '签字', '纸转了一圈，又回到我这儿。'],
  ],
  X: [
    ['我去练舞，站到第一排了。', '第一排', '镜子里看见自己，动作全忘了。'],
    ['昨天她问我到底想不想去。', '约会', '这回我没回随便。我说想。'],
    ['我传了个没剪过的视频。', '视频', '没删。就是把评论关了。'],
    ['游戏里有人喊我带队。', '带队', '我把麦关了，结果他们真等着。'],
    ['我妈发来一段六十秒的语音。', '语音', '我听了两遍，第二遍才听见她咳嗽。'],
  ],
  Z: [
    ['小女儿画了张全家福。', '画', '我在最边上，她说那儿离窗户近。'],
    ['下雨天我带了两把伞。', '雨伞', '一路上都希望碰见个熟人。'],
    ['我订了张一个人的电影票。', '电影', '散场后坐到了字幕放完。'],
    ['我把大女儿那张纸条夹进书里了。', '纸条', '她写的是，下次先听我讲。'],
    ['我今天故意晚了一站下车。', '下车', '有人给我旁边的空位让了让，我就多坐了一会儿。'],
  ],
}
const responds = {
  L: ['我差点又要给你出主意了。', '你自己呢，吃得消吗？', '你要是愿意，我陪你坐一会儿。'],
  H: ['我不太确定我听对了。', '当时你就想这么做吗？', '我以前会把这叫懂事，现在说不好了。'],
  C: ['这一点我有异议。', '你先说后来，我的问题可以等。', '我本来在想原因。忽然觉得我也想试试。'],
  G: ['这时候我要在场就好了。', '我能帮什么？算了，你先讲。', '我老想替你把这事办了。'],
  Q: ['差点又拿这事开涮了。', '你别看我笑，我有点发毛。', '要我就找个地缝。真的。'],
  D: ['后来怎么处理的？', '换我可能当场就走了。', '我想听个结果。没有也行。'],
  X: ['啊？这也行。', '然后呢？别停在这儿啊。', '我刚才以为你会骂人。'],
  Z: ['我想听下去。', '要是我，大概还会再等一会儿。', '你停的那一下，我有点着急。'],
}
const bridges = [
  '我没想到你会记得。',
  '那我接着讲。',
  '嗯，后来还有件小事。',
  '先别笑啊。',
  '我本来不想说这个。',
  '我犹豫了好一会儿。',
  '我换个说法。',
]
export function vary(e, plan, history) {
  const { actor, last, invitation, stream, room } = plan
  const bag = stories[actor.id]
  if (!bag || invitation || e.initiative === '中途离席') return
  const used = history.some((x) => x.body === e.body)
  const stale =
    /这两个词差得可远了|答辩|这个“都”字|说得轻巧/.test(e.body) &&
    !/[“”]|都|带孩子|辩/.test(last?.body || '')
  const before = history.at(-2)
  const scene = last?.moment,
    back = before?.moment
  if (!last && used) {
    const picked = bag
      .map((s, i) => ({
        s,
        i,
        last: history.findLastIndex((x) => x.who === actor.id && x.moment === i),
      }))
      .sort((a, b) => a.last - b.last)[0]
    const [line, subject, end] = picked.s
    const again = picked.last >= 0
    const changes = [
      '后来我又想到',
      '有点丢脸，我还在惦记',
      '今天路上又想起',
      '我以为早就忘了',
      '你们可能不记得',
      '有件事我说漏了，就是',
      '我现在看得不一样了，关于',
    ]
    const options = changes.map((s) => s + subject + '那件事。')
    e.body = again ? fresh(options, history, picked.i) : line
    e.moment = picked.i
    e.initiative = again ? '重看旧事' : '带回生活里的事'
    e.recall = again ? history[picked.last].id : undefined
    e.scene = { topic: 'personal', phase: 'invite', lead: actor.id }
    e.note = stream.unspoken
    return 'share'
  }
  if (last && scene !== undefined && stories[last.who]?.[scene]) {
    const [, subject] = stories[last.who][scene]
    const pool = responds[actor.id]
    e.body = fresh(
      [
        ...pool,
        '说到' + subject + '，' + pool[0],
        subject + '？' + pool[1],
        '等一下，' + subject + '那段我没听明白。',
        '我在想你说的' + subject + '。' + pool[2],
      ],
      history,
    )
    e.scene = {
      topic: 'personal',
      phase: 'answer',
      lead: last.who,
      stance: e.body.includes('异议') ? 'guarded' : 'open',
    }
    e.recall = last.id
    e.kind = 'speech'
    e.initiative = '接住话头'
    e.note = stream.unspoken
    return 'share'
  }
  if (
    last &&
    before?.who === actor.id &&
    back !== undefined &&
    bag[back] &&
    last.scene?.phase === 'answer'
  ) {
    const [, subject, end] = bag[back]
    const endings = [
      '我当时挺得意的。',
      '其实我一直有点生气。',
      '我现在才敢承认，心里是盼着有人问的。',
      '今天再讲，倒没那么难了。',
      '我还没想好要不要再试一次。',
      '到这里就好，剩下的我想自己留着。',
    ]
    e.body = fresh(
      [end, ...endings.map((x) => subject + '那件事，' + x)],
      history,
      history.some((x) => x.body === end) ? 1 : 0,
    )
    e.kind = 'speech'
    e.scene = { topic: 'personal', phase: 'close', lead: actor.id }
    e.recall = last.id
    e.initiative = '说回自己'
    return 'share'
  }
  if (!last || (!used && !stale)) return
  if (e.kind !== 'speech') {
    const a = [
      '低头',
      '看向窗外',
      '往后靠',
      '伸手去拿杯子',
      '抬眼看了看对面',
      '转过脸',
      '往前挪了挪',
      '深吸了一口气',
    ]
    const b = [
      '，又坐直了。',
      '，轻轻摇头。',
      '，过了一会儿才抬起头。',
      '，把那句话咽了回去。',
      '，弯了弯嘴角。',
      '，眉头皱了一下。',
    ]
    e.body = fresh(
      a.flatMap((x) => b.map((y) => x + y)),
      history,
      actor.id.charCodeAt(0),
    )
    return 'pause'
  }
  if (e.scene?.topic === 'repair') return
  const reply = responds[actor.id]
  const anchors = Object.values(stories)
    .flat()
    .filter((s) => last.body.includes(s[1]))
  const key = anchors[0]?.[1]
  const short = key ? ['你说的' + key + '，我还在想。', '先等等，' + key + '怎么了？'] : []
  const pool =
    e.scene?.phase === 'close'
      ? bridges.map((x) => x + reply[2])
      : [...reply, ...bridges.map((x) => x + reply[0])]
  if (e.scene?.phase === 'invite' && e.scene.topic !== 'personal') return
  e.body = fresh([...short, ...pool], history)
  e.note = stream.unspoken
  return 'share'
}
