// The path is the event log. Replay only the selected prefix, with no random or wall-clock input.
export const cast = 'LHCGQDXZT'.split('')
export const threads = [
  {
    start: 2,
    owner: 'X',
    title: '伞柄上的名字',
    fact: '另一把伞是蓝妈妈借给我的，我想亲手还她。',
    echo: '听说许不知还留着蓝妈妈的伞。',
  },
  {
    start: 4,
    owner: 'H',
    title: '纸条的背面',
    fact: '背面还有半句，写的是“赶末班车”。',
    echo: '那张纸背面，好像有个发车时间。',
  },
  {
    start: 7,
    owner: 'Z',
    title: '没递出去的钥匙',
    fact: '我想把备用钥匙交给韩教育，让她随时能回来。',
    echo: '张孤单好像给韩教育留了钥匙。',
  },
  {
    start: 10,
    owner: 'T',
    title: '最后的合照',
    fact: '我想画一张合照，给没来的人也留个位置。',
    echo: '听说带领者要画下最后一晚。',
  },
]
const friends: Record<string, string> = {
  X: 'GQL',
  G: 'LDX',
  L: 'ZHG',
  Z: 'XHL',
  H: 'ZCQ',
  C: 'DTQ',
  D: 'QCG',
  Q: 'GCD',
  T: 'HCZ',
}
export const manner: Record<string, [string, string, string]> = {
  L: ['弯起眼睛，轻轻颔首。', '把纸巾推到桌子中间。', '捏着杯沿，望向门口。'],
  H: ['松开抱在胸前的包。', '抬眼看了看表。', '嘴唇动了一下，没出声。'],
  C: ['摘下眼镜，笑了一下。', '低头把一句话圈了起来。', '眉心皱起，笔尖停住。'],
  G: ['笑着往前探了探身。', '挪动椅子，给身旁让出位置。', '收起笑容，靠回椅背。'],
  Q: ['眼睛一亮，翻开了本子。', '指尖在手机边缘打转。', '抿住嘴，把屏幕朝下放好。'],
  D: ['舒展眉头，解开外套扣子。', '慢慢转动手中的笔。', '咬紧后槽牙，扣上笔盖。'],
  X: ['露出一点笑意，放松了肩。', '脚尖在地上打拍子。', '移开目光，攥住衣角。'],
  Z: ['嘴角微微扬起。', '指尖轻敲杯沿，像在弹琴。', '垂下眼睛，双手交叠。'],
  T: ['点头，露出很浅的笑容。', '视线缓缓扫过一圈。', '眉头微蹙，合上记录本。'],
}
export type Visit = {
  night: number
  from: string
  to: string
  topic: number
  line: string
  reason: string
}
export function afterHours(path: string) {
  const logs: Visit[] = []
  const known = threads.map(() => new Set<string>())
  const close: Record<string, number> = {}
  const restrained = new Set<number>()
  for (let n = 1; n <= path.length; n++) {
    const choice = Number(path[n - 1])
    // A promise of discretion or a request to stop forwarding applies to that thread alone.
    if ((n === 2 || n === 4) && choice === 0) restrained.add(n === 2 ? 0 : 1)
    if (n === 5 && choice === 1) restrained.add(1)
    if (n === 7 && choice === 2) restrained.add(2)
    const active = new Set<string>()
    threads.forEach(({ start, owner, fact, echo }, topic) => {
      if (start > n || n - start >= 3) return
      const listeners = known[topic]
      if (n === start) listeners.add(owner)
      // A promise closes the thread. Don't replay the same deletion on later nights.
      if (logs.some((l) => l.topic === topic && l.reason === '守住约定')) return
      // Each new listener can only retell on a later night.
      const from = Array.from(listeners).at(-1)!
      if (active.has(from)) return
      const hold =
        restrained.has(topic) ||
        (from === 'T' && n > start) ||
        (choice === 2 && n > start && from !== 'Q')
      const contacts = [...friends[from]].filter((id) => !listeners.has(id) && !active.has(id))
      contacts.sort((a, b) => (close[from + b] || 0) - (close[from + a] || 0))
      const to =
        hold || !contacts.length
          ? ''
          : contacts[close[from + contacts[0]] ? 0 : choice % contacts.length]
      active.add(from)
      if (to) {
        listeners.add(to)
        active.add(to)
        close[from + to] = close[to + from] = (close[from + to] || 0) + 1
      }
      logs.push({
        night: n,
        from,
        to,
        topic,
        line: to ? (from === owner ? fact : echo) : '把写好的消息删掉了。',
        reason: to
          ? from === owner
            ? '亲口告诉'
            : '转述听来的话'
          : restrained.has(topic)
            ? '守住约定'
            : '没有转述',
      })
    })
  }
  return { logs, known }
}
