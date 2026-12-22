import type { Beat, World } from './engine.ts'
type Link = { from: string; to: string; v: number[] }
const traits: Record<string, string[]> = {
  L: [
    '我只是多问一句',
    '如果不管，怕他出事',
    '怕有一天他们不需要我',
    '反向形成',
    '转移',
    '把话留给对方',
  ],
  H: [
    '我得先想清楚',
    '我怕把事情讲错',
    '害怕答错以后失去尊重',
    '合理化',
    '被动攻击',
    '直接拒绝一次',
  ],
  C: [
    '这要看怎么定义',
    '先弄清楚总没错',
    '我想加入，又怕被否定',
    '理智化',
    '贬低',
    '说出自己的偏好',
  ],
  G: [
    '我顺手就能帮',
    '大家别闹僵了',
    '他们自己和好了，我会多余吗',
    '反向形成',
    '转移',
    '让他们自己谈',
  ],
  Q: [
    '我就随口一说',
    '总得有人活跃气氛',
    '我想知道不逗笑时还有没有人喜欢我',
    '幽默化',
    '自我贬低',
    '不笑着收场',
  ],
  D: ['先把事情办好', '总要有人负责任', '我害怕失去决定权', '合理化', '投射', '承认不知道'],
  X: [
    '随便，都行',
    '我真的不在乎',
    '很想被当回事，又怕被看穿',
    '否认',
    '被动攻击',
    '认真作一次选择',
  ],
  Z: [
    '我没什么事',
    '大家想说的更重要',
    '我也希望有人专门为我留下',
    '自我贬低',
    '理想化与贬低',
    '把要说的话说完',
  ],
  T: ['我先听听', '需要给他们时间', '想介入，也怕过早下结论', '理智化', '合理化', '再等一会儿'],
}
const cap = (n: number) => Math.max(0, Math.min(100, Math.round(n)))
const hard = /你总|烦死|别替|算了吧|不赞成|不同意|闭嘴|凭什么|你必须|少管|受够|讨厌|拒绝/
const soft = /我愿意|慢慢来|谢谢|支持|我在听|接着说|我站你|愿意听/
const repair = /误会|抱歉|对不起|我收回|说重了|我弄错/
const wait = /可以答|没说完|等我说|让我想想|没讲完|还想说|待会儿说|我先想|后半句/
const topic = (s: string) =>
  [
    '孩子',
    '工作',
    '沉默',
    '家里',
    '害怕',
    '钱',
    '时间',
    '笑',
    '等',
    '忍',
    '听',
    '说错',
    '迟到',
    '离开',
  ].find((x) => s.includes(x))
type Thread = {
  at: number
  night: number
  owner: string
  to: string
  words: string
  cue?: string
  deferred: boolean
  lost: boolean
}
function init(id: string) {
  return {
    id,
    anger: 0,
    shame: 0,
    debt: 0,
    fatigue: 0,
    miss: 0,
    disappointment: 0,
    relief: 0,
    limit: 50 + (id.charCodeAt(0) % 19),
    promise: '',
    promiseNight: 0,
    broken: 0,
    kept: 0,
    respect: 0,
    distrust: 0,
    noticed: '',
    hurtBy: '',
    spoken: 0,
    first: 0,
    away: false,
    lastPlayer: 0,
    cut: 0,
    back: 0,
    absence: 0,
    attention: [] as { text: string; share: number }[],
    threads: [] as Thread[],
    pressure: 0,
    urge: 0,
    mode: '',
    surface: '',
    reason: '',
    motive: '',
    unspoken: '',
    image: '',
    action: '',
    focus: '',
    delayed: undefined as Thread | undefined,
  }
}
export function currents(
  w: World,
  at: number,
  edges: Link[],
  practice: Record<string, { practice: number; held: number; heat: number }>,
) {
  const cast = w.people.filter((p) => !p.player)
  const by = Object.fromEntries(cast.map((p) => [p.id, init(p.id)]))
  const ids = Object.keys(by)
  const players = new Set(w.people.filter((p) => p.player).map((p) => p.id))
  const queue: Thread[] = [],
    rules: Record<string, number> = {},
    picked: Record<string, number> = {},
    blame: Record<string, Set<string>> = {}
  let night = 1,
    elapsed = 0,
    arrivals: Record<string, number> = {},
    last: Beat | undefined,
    avoid = 0,
    silence = 0,
    day = 0
  const events: { at: number; what: string }[] = []
  for (let i = 0; i < at; i++) {
    const e = w.log[i]
    if (e.kind === 'rating' || e.after) continue
    if (e.kind === 'meet') {
      night++
      elapsed = 0
      last = undefined
      arrivals = {}
      silence = 0
      avoid *= 0.6
      day += e.days || 7
      for (const id of ids) {
        const m = by[id],
          page = e.night?.[id]
        if (m.lastPlayer) m.absence++
        arrivals[id] = page?.outside?.arrival || 0
        if (m.away && night > m.back) m.away = false
        if (m.away && night === m.back) arrivals[id] = 999
        m.spoken = 0
        m.first = 0
        m.cut = 0
        m.anger *= 0.79
        m.shame *= 0.76
        m.fatigue = cap(m.fatigue * 0.6 + (page?.outside?.load || 0) * 0.2)
        m.disappointment *= 0.85
        m.relief *= 0.5
        if (m.promise && night > m.promiseNight + 1) {
          m.broken++
          m.distrust += 9
          m.disappointment += 9
          m.promise = ''
        }
        if (page?.stance === '和解') {
          m.anger *= 0.45
          m.relief += 14
        }
        for (const c of page?.calendar || []) {
          if (c.channel === '玩家' && c.from === 'me') {
            m.respect += c.state === '拒绝' ? -3 : 6
            m.lastPlayer = i + 1
            m.relief += c.state === '回复' ? 9 : 0
          }
          if (c.state === '爽约') m.disappointment += 6
          if (c.state === '见面') m.relief += 5
        }
      }
      continue
    }
    const src = by[e.who],
      user = players.has(e.who) || e.performed,
      targets = e.recipients || [e.to]
    const clash = hard.test(e.body) || e.scene?.stance === 'guarded',
      fix = repair.test(e.body) || e.scene?.topic === 'repair',
      warm = soft.test(e.body) || fix
    const cue = topic(e.body)
    if (src) {
      src.spoken++
      src.first ||= i + 1
      src.anger *= clash ? 0.84 : 0.94
      if (
        e.initiative === '中途离席' ||
        (e.kind === 'gesture' && /离开房间|离席|走出门/.test(e.body))
      ) {
        src.away = true
        src.back = night + (src.anger > 55 ? 1 : 0)
        arrivals[e.who] = 999
        events.push({ at: i + 1, what: '离席' })
      }
      if (fix) {
        src.relief += 12
        src.debt = Math.max(0, src.debt - 7)
      }
    }
    silence = e.kind === 'speech' ? 0 : silence + 1
    for (let k = queue.length - 1; k >= 0; k--) {
      const q = queue[k]
      if (night - q.night > 3 || i - q.at > 54) {
        queue.splice(k, 1)
        continue
      }
      const owner = by[q.owner]
      if (!owner) continue
      if (
        e.who === q.owner &&
        e.kind === 'speech' &&
        !wait.test(e.body) &&
        (e.to === q.to || e.recall === w.log[q.at - 1].id || q.deferred || i - q.at < 2)
      ) {
        if (q.lost) events.push({ at: i + 1, what: '接回被打断的话' })
        queue.splice(k, 1)
        continue
      }
      if (!q.lost && i + 1 - q.at >= 2 && e.who !== q.owner && !targets.includes(q.owner)) {
        q.lost = true
        owner.cut++
        owner.miss += 8
        owner.anger += 5
        owner.disappointment += 4
        if (q.cue) rules[q.cue] = (rules[q.cue] || 0) + 1
        avoid += 1
      }
    }
    const deferred = wait.test(e.body) && !/[?？]/.test(e.body),
      owner = deferred ? e.who : e.to
    if (
      by[owner] &&
      (deferred || /[?？]/.test(e.body)) &&
      !queue.some((q) => q.owner === owner && q.words === e.body)
    ) {
      queue.push({
        at: i + 1,
        night,
        owner,
        to: deferred ? e.to : e.who,
        words: e.body.slice(0, 62),
        cue,
        deferred,
        lost: false,
      })
    }
    if (clash && by[e.to] && !fix) (blame[e.to] ??= new Set()).add(e.who)
    if (fix) blame[e.to]?.delete(e.who)
    if (user && warm && by[e.to]) picked[e.to] = (picked[e.to] || 0) + 1
    for (const id of ids) {
      const m = by[id]
      if (arrivals[id] > elapsed || m.away || id === e.who) continue
      const direct = targets.includes(id)
      if (direct) {
        m.miss *= 0.55
        if (clash && !fix) {
          m.anger += 19
          m.shame += 13
          m.fatigue += 8
          m.hurtBy = e.who
        }
        if (warm) {
          m.relief += 6
          m.anger *= fix ? 0.45 : 0.85
          m.shame *= 0.72
          m.debt += fix ? 0 : 3
        }
        if (user) {
          m.lastPlayer = i + 1
          m.absence = 0
          m.respect += warm ? 8 : clash ? -6 : 2
          m.distrust = cap(m.distrust + (clash ? 10 : fix ? -12 : 0))
          if (m.promise && /答应|上次|记得|来听|接着说|带来/.test(e.body)) {
            m.kept++
            m.promise = ''
            m.respect += 9
          }
          if (/我保证|我答应|下次我|明天我|我一定/.test(e.body)) {
            m.promise = e.body.slice(0, 48)
            m.promiseNight = night
          }
        }
      } else {
        if (clash) m.shame += 1
        if (user && warm && by[e.to] && picked[e.to] >= 2) {
          m.noticed = e.to
          m.distrust += id === 'G' || id === 'Z' ? 4 : 2
        }
      }
    }
    elapsed++
    last = e
  }
  const dominant = Object.entries(picked).sort((a, b) => b[1] - a[1])[0]
  const risk = ids.find((id) => blame[id]?.size >= 3)
  const camps = edges.filter((e) => by[e.from] && by[e.to] && e.v[8] >= 51 && e.v[7] < 14)
  const taboo = Object.entries(rules)
    .sort((a, b) => b[1] - a[1])
    .find((x) => x[1] >= 2)?.[0]
  const tension = edges.filter((e) => e.v[7] > 16).length
  const center = ids.sort(
    (a, b) => camps.filter((e) => e.to === b).length - camps.filter((e) => e.to === a).length,
  )[0]
  const atmosphere = risk
    ? '替罪羊风险'
    : silence >= 2
      ? '一起沉默'
      : taboo
        ? '反复绕开「' + taboo + '」'
        : tension >= 3 && camps.length >= 3
          ? '阵营分化'
          : dominant?.[1] >= 3
            ? '偏袒被看见'
            : avoid >= 3
              ? '话被岔开'
              : camps.length >= 3
                ? '私下靠拢'
                : '自由流动'
  const guide = risk
    ? '一圈目光落下去，只有一把椅子在响。'
    : taboo
      ? '每次快走到那扇门，脚步就拐了个弯。'
      : silence >= 2
        ? '雨声进来了。'
        : tension >= 3
          ? '水面平了，底下的石头还在。'
          : avoid >= 3
            ? '有几句话还在半路上。'
            : ''
  for (const id of ids) {
    const m = by[id],
      s = practice[id],
      t = traits[id] || traits.H
    m.away = m.away || arrivals[id] > elapsed
    m.threads = queue.filter((x) => x.owner === id).slice(-3)
    const old =
      m.threads.find((x) => x.lost && x.cue && last?.body.includes(x.cue)) || m.threads.at(-1)
    m.delayed = old
    const peer = old?.to || m.hurtBy || last?.who
    const tie = edges.find((e) => e.from === id && e.to === peer)
    const safety = tie?.v[8] || 38
    for (const key of [
      'anger',
      'debt',
      'miss',
      'fatigue',
      'disappointment',
      'shame',
      'relief',
      'distrust',
    ] as const)
      m[key] = cap(m[key])
    m.pressure = cap(
      0.58 * m.anger +
        0.32 * m.shame +
        0.4 * m.miss +
        0.24 * m.disappointment +
        0.2 * m.fatigue +
        s.heat * 0.25 -
        m.relief * 0.35,
    )
    m.mode = m.pressure > 36 || safety < 28 ? t[4] : s.practice >= 2 && safety >= 44 ? t[5] : t[3]
    m.surface = t[0]
    m.reason = t[1]
    m.motive = t[2]
    m.image =
      m.broken > m.kept
        ? '说过的事没下文，我得留个心眼。'
        : m.kept
          ? '答应的事还真记得。'
          : m.distrust > 18
            ? '我不确定说了会不会被顶回来。'
            : m.respect >= 10
              ? '愿意给我留时间。'
              : m.noticed
                ? '好像总向着' + w.people.find((p) => p.id === m.noticed)?.name + '。'
                : m.lastPlayer
                  ? '还想再看一看。'
                  : '还不太熟。'
    m.action = m.away
      ? '不在场'
      : id === 'T'
        ? '观察'
        : m.pressure >= m.limit + 18
          ? '中途离席'
          : m.pressure >= m.limit
            ? '说出积怨'
            : old?.deferred && !old.lost
              ? '说完后半句'
              : old?.lost
                ? '接回旧线'
                : m.distrust > 20
                  ? '试探玩家'
                  : m.relief >= 15 && m.hurtBy
                    ? '尝试和解'
                    : m.miss > 15
                      ? '抢话'
                      : '听着'
    m.focus = peer || ''
    m.unspoken = old
      ? old.words
      : m.pressure > 36
        ? '再这么说下去，我会忍不住。'
        : m.noticed
          ? m.image
          : t[2]
    m.urge =
      m.away || id === 'T'
        ? 0
        : m.action === '中途离席' || m.action === '说出积怨'
          ? 26
          : old?.deferred && !old.lost
            ? 16
            : old?.lost
              ? 6
              : Math.min(6, m.miss / 5)
    const parts: [string, number][] = [
      ['刚才那句话', last ? 42 : 15],
      ['没说完的事', old ? 36 : 2],
      ['留意身边的人', m.noticed ? 24 : 8 + s.held],
      ['压住情绪', m.pressure + 3],
      ['惦记场外', m.fatigue + 6],
    ]
    const total = parts.reduce((n, p) => n + p[1], 0)
    let rest = 100
    m.attention = parts.map(([text, n], i) => {
      const share = i === 4 ? rest : Math.round((n * 100) / total)
      rest -= share
      return { text, share }
    })
  }
  return {
    by,
    queue,
    events,
    guide,
    atmosphere,
    risk,
    taboo,
    center: camps.length ? center : undefined,
    camps,
    day,
  }
}
