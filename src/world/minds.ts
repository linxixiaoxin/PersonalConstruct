import type { World, Beat, Role } from './engine.ts'

export type NightPage = {
  calendar?: import('./calendar.ts').Day[]
  outside?: import('./offstage.ts').Outside
  diary: string
  feeling?: string
  peer?: string
  stance?: string
  life: string
  wish: string
  mail: { from: string; to: string; body: string }[]
}
type Link = {
  a: string
  b: string
  support: number
  back: number
  strain: number
  contest: number
  hurt: boolean
  healed: boolean
  at: number
  target: string
}
const clamp = (n: number) => Math.max(0, Math.min(100, n))
const home: Record<string, string[]> = {
  蓝妈妈: ['儿子把空碗拿到水池边，问我累不累。', '我把给孩子写的长消息删成了晚安。'],
  韩教育: ['家里又来问日期了，我给自己留了一天再答复。', '我终于把周末的一格日历空了出来。'],
  曹人类: [
    '散步时碰见几个老同学，我站在圈外犹豫了一阵。',
    '我把一段长篇解释删掉，只发了一句想见面。',
  ],
  高热忱: ['邻居来敲门，我忍住了替她打电话的冲动。', '有件事我自己没办下来，头一次开口请人帮忙。'],
  权灵感: [
    '饭桌上没一个人接我的笑话，我居然没补第二个。',
    '我给朋友发了句对不起，没在后面加表情。',
  ],
  董英才: ['会上我合起本子，等同事把话讲完。', '下班时有人问我还好吗，我没说进度。'],
  许不知: ['我把新做的东西拍了张照，留给自己看。', '家里又问起工作，这回我说想自己试试。'],
  张孤单: [
    '女儿叫了第二声妈妈，我放下手里的活走了过去。',
    '我在通讯录里选了一个名字，真的拨了出去。',
  ],
  带领者: ['我翻看记录，圈出了几个没说完的句子。', '我给下一次聚会留出一段没有安排的时间。'],
}
function newMind(p: Role) {
  const quick = /追问|辩论|调停|玩笑|分析/.test(p.persona)
  return {
    id: p.id,
    energy: quick ? 78 : 64,
    heat: 15,
    warm: 15,
    miss: 0,
    drive: quick ? 50 : 34,
    said: 0,
    heard: 0,
    mood: '平静',
    felt: '',
    feltAt: -10,
    desire: p.need || '希望被认真听见。',
    memory: [] as {
      id: string
      at: number
      words: string
      meaning: string
      meeting: number
    }[],
    night: undefined as NightPage | undefined,
    insight: 0,
  }
}
export function minds(w: World) {
  const bots = w.people.filter((p) => !p.player)
  const by = Object.fromEntries(bots.map((p) => [p.id, newMind(p)]))
  const links = new Map<string, Link>()
  const pair = (a: string, b: string) => {
    const [x, y] = [a, b].sort(),
      key = x + '>' + y
    if (!links.has(key))
      links.set(key, {
        a: x,
        b: y,
        support: 0,
        back: 0,
        strain: 0,
        contest: 0,
        hurt: false,
        healed: false,
        at: 0,
        target: '',
      })
    return links.get(key)!
  }
  const departed = new Set<string>()
  let elapsed = 0
  let meeting = 1
  const recent: Beat[] = []
  w.log.forEach((e, i) => {
    if (e.kind === 'rating' || e.after) return
    if (e.kind === 'meet') {
      meeting++
      elapsed = 0
      departed.clear()
      recent.length = 0
      for (const m of Object.values(by)) {
        m.energy = clamp(m.energy + 38)
        m.heat = Math.round(m.heat * 0.65)
        m.miss = 0
        m.said = 0
        m.heard = 0
        m.felt = ''
        m.night = e.night?.[m.id]
        const page = m.night
        if (page?.outside)
          m.energy = clamp(
            m.energy + (page.outside.sleep - 7) * 6 + (page.outside.health - 70) * 0.18,
          )
        if (page?.feeling) {
          const feeling = page.feeling
          m.energy = feeling === '疲惫' ? 24 : clamp(m.energy + (feeling === '好奇' ? 16 : -8))
          m.heat = clamp(
            m.heat * 0.4 +
              (['委屈', '恼火'].includes(feeling)
                ? 46
                : ['紧张', '心虚', '难堪'].includes(feeling)
                  ? 29
                  : feeling === '犹豫'
                    ? 16
                    : 0),
          )
          m.warm = clamp(
            m.warm + (['安心', '放松'].includes(feeling) ? 36 : feeling === '失落' ? -20 : 0),
          )
          if (feeling === '失落') m.miss = 2
          m.memory.push({
            id: e.id,
            at: i + 1,
            words: page.life,
            meaning: page.diary,
            meeting: meeting - 1,
          })
          if (m.memory.length > 12) m.memory.shift()
          if (page.peer) {
            const link = pair(m.id, page.peer)
            link.at = i + 1
            if (page.stance === '退缩') {
              link.strain += 3
              link.healed = false
            }
            if (page.stance === '靠近') {
              if (link.a === m.id) link.support++
              else link.back++
            }
          }
        }
      }
      for (const c of e.reactions || []) {
        const l = pair(c.from, c.to)
        if (e.night?.[c.from]?.stance === '和解') l.strain = Math.max(0, l.strain - 3)
        if (l.strain >= 5) l.hurt = true
        if (l.hurt && l.strain === 0) {
          l.healed = true
          l.hurt = false
        }
      }
      for (const l of links.values()) {
        l.contest = Math.max(0, l.contest - 1)
        l.strain = Math.max(0, l.strain - 1)
      }
      return
    }
    const away = (id: string) =>
      id !== w.pilot && (departed.has(id) || (by[id]?.night?.outside?.arrival || 0) > elapsed)
    const targets = (
      e.recipients ?? (e.to === '*' ? (e.reactions || []).map((c) => c.from) : [e.to])
    ).filter((x) => !away(x))
    const effects = [e.impact, ...(e.reactions || [])].filter((x) => !!x)
    const harsh = /闭嘴|你必须|少废话|滚开|烦死|打断你说|我反对|我不同意/.test(e.body)
    const mend = e.reconciliation
      ? e.reconciliation === '接纳'
      : /对不起|抱歉|我错了|我收回|误会你|重新开始/.test(e.body) || e.scene?.topic === 'repair'
    const care = /谢谢|我在听|支持你|我愿意听|慢慢来|我也愿意|同意你|我懂/.test(e.body)
    for (const id of targets) {
      if (id === e.who) continue
      const l = pair(e.who, id)
      const deltas = effects.filter(
        (x) => [e.who, id].includes(x.from) && [e.who, id].includes(x.to),
      )
      const friction =
        harsh ||
        e.scene?.stance === 'guarded' ||
        deltas.some((x) => x.delta[0] < 0 || x.delta[2] >= 3 || x.delta[1] < 0)
      const support = care || deltas.some((x) => x.delta[0] + x.delta[1] >= 2 && x.delta[2] <= 0)
      l.at = i + 1
      if (mend || (!e.reconciliation && !friction && support && l.strain > 0)) {
        l.strain = Math.max(0, l.strain - (e.scene?.topic === 'repair' ? 2 : mend ? 4 : 1))
        l.contest = Math.max(0, l.contest - 1)
        if (l.hurt && l.strain === 0) {
          l.healed = true
          l.hurt = false
        }
      } else if (friction) {
        l.strain = Math.min(8, l.strain + (harsh ? 4 : 2))
        l.healed = false
        if (l.strain >= 4) l.hurt = true
      }
      if (!friction && (support || mend)) {
        if (l.a === e.who) l.support++
        else l.back++
      }
      if (friction) {
        l.support = Math.max(0, l.support - 1)
        l.back = Math.max(0, l.back - 1)
      }
      const rival = recent
        .slice(-4)
        .reverse()
        .find((x) => x.to === id && x.who !== e.who && by[x.who])
      if (
        rival &&
        by[e.who] &&
        !mend &&
        !care &&
        (e.scene?.phase === 'aside' ||
          !recent.slice(recent.indexOf(rival) + 1).some((x) => x.who === id))
      ) {
        const r = pair(e.who, rival.who)
        const bid = e.scene?.phase === 'aside' && recent.at(-1)?.scene?.stance === 'guarded' ? 2 : 1
        r.contest = r.target === id ? r.contest + bid : bid
        r.target = id
        r.at = i + 1
      }
    }
    for (const p of bots) {
      if (away(p.id)) continue
      const m = by[p.id],
        mine = e.who === p.id,
        direct = targets.includes(p.id)
      const shy = /延缓|犹豫|害怕|试探|担心/.test(p.persona + p.guard)
      const delta = effects.find((x) => x.from === p.id)
      m.energy = clamp(m.energy + (mine ? -12 : 2))
      m.heat = clamp(
        m.heat -
          1 +
          (harsh ? (direct ? (shy ? 27 : 20) : 4) : 0) +
          (delta?.delta[2] || 0) * 3 -
          (mend && direct ? 16 : 0),
      )
      m.warm = clamp(
        m.warm +
          (direct ? (care || mend ? 15 : harsh ? -16 : 3) : 0) +
          (delta?.delta[1] || 0) * 2 -
          (i % 5 === 0 ? 1 : 0),
      )
      if (mine && e.affect) {
        m.felt = e.affect
        m.feltAt = i
        const hot = ['恼火', '难堪', '心虚', '委屈'].includes(e.affect)
        m.heat = clamp(m.heat + (hot ? 15 : e.affect === '放松' ? -15 : 0))
        if (hot) m.energy = clamp(m.energy - 4)
      } else if (direct && (care || mend || harsh)) m.felt = ''
      if (mine) m.said++
      if (direct) {
        m.heard++
        m.miss = 0
      }
      const waiting = recent.at(-3)
      if (waiting?.who === p.id && !recent.slice(-2).some((x) => x.to === p.id) && !direct) m.miss++
      if (mine || direct || delta || e.to === '*') {
        const meaning =
          mine && e.note
            ? e.note
            : delta?.why ||
              (mine
                ? harsh
                  ? '我刚才说得很重，不知道对方怎么想。'
                  : care
                    ? '我想给对方一点支持。'
                    : p.need
                : harsh
                  ? shy
                    ? '我很想躲开这句话。'
                    : '我想把不同意见说出来。'
                  : care
                    ? '我觉得有人站在我这边。'
                    : shy
                      ? '我还在想自己能不能接这句话。'
                      : '我想知道还有谁也这样想。')
        m.memory.push({
          id: e.id,
          at: i + 1,
          words: e.body.slice(0, 100),
          meaning,
          meeting,
        })
        if (m.memory.length > 12) m.memory.shift()
      }
    }
    if (
      e.initiative === '中途离席' ||
      (e.kind === 'gesture' && /离开房间|离席|走出门/.test(e.body))
    )
      departed.add(e.who)
    elapsed++
    recent.push(e)
    if (recent.length > 10) recent.shift()
  })
  const bonds = [...links.values()]
    .map((l) => ({
      ...l,
      state: l.hurt
        ? '冲突'
        : l.healed
          ? '修复'
          : l.contest >= 3
            ? '竞争'
            : l.support && l.back && l.support + l.back >= 3
              ? '联盟'
              : l.strain >= 2
                ? '分歧'
                : '',
    }))
    .filter((l) => l.state)
    .sort((a, b) => b.at - a.at)
  for (const p of bots) {
    const m = by[p.id]
    const close = bonds.filter((l) => l.a === p.id || l.b === p.id)
    m.insight = close.filter((l) => l.healed).length
    m.mood =
      m.heat >= 44
        ? '委屈'
        : m.energy < 32
          ? '疲惫'
          : m.miss >= 2
            ? '失落'
            : m.heat >= 24
              ? '紧张'
              : m.warm > 45
                ? '安心'
                : m.energy >= 78
                  ? '好奇'
                  : '平静'
    if (m.felt && w.log.length - m.feltAt <= 5) m.mood = m.felt
    const hard = close.find((l) => l.hurt)
    const other = hard && w.people.find((x) => x.id === (hard.a === p.id ? hard.b : hard.a))
    m.desire = other
      ? '想和' + other.name + '把没说开的那件事谈清楚。'
      : m.miss >= 2
        ? '想有人主动接住我没说完的话。'
        : m.energy < 32
          ? '想歇一会儿，不急着表态。'
          : m.insight
            ? '想试试有分歧时也能待在一起。'
            : p.need || m.desire
    if (m.night?.feeling && m.said === 0 && m.heard === 0) {
      m.desire = m.night.wish
      if (recent.length < 4) m.mood = m.night.feeling
    }
    m.drive = clamp(
      Math.round(
        m.drive +
          (m.energy - 65) * 0.55 +
          m.miss * 8 +
          m.warm * 0.15 -
          m.heat * (/辩论|反问|追问/.test(p.persona) ? -0.45 : 0.5),
      ),
    )
  }
  return { by, bonds, meeting }
}
import { enrichNight } from './offstage.ts'
export function nightPages(w: World, opts: import('./calendar.ts').Gap = {}) {
  const { by, bonds, meeting } = minds(w)
  const pages: Record<string, NightPage> = {}
  const people = w.people.filter((p) => !p.player)
  for (const p of people) {
    const m = by[p.id],
      moment = m.memory.filter((x) => x.meeting === meeting).at(-1)
    const life = Object.hasOwn(home, p.name)
      ? home[p.name]
      : ['回去的路上我想起一个熟人，给他发了条消息。', '我把一直没说出口的事写在纸上。']
    pages[p.id] = {
      diary: moment ? '「' + moment.words + '」 ' + moment.meaning : '我今天听得多，开口少。',
      life: life[(meeting - 1) % life.length],
      wish: m.desire,
      mail: [],
    }
  }
  const present = (id: string) => by[id] && id !== w.pilot
  const since = w.log.map((e) => e.kind).lastIndexOf('meet') + 1
  const link = bonds.find((l) => l.at > since && present(l.a) && present(l.b))
  const last = w.log
    .slice(since)
    .reverse()
    .find((e) => !e.after && e.kind === 'speech' && present(e.who) && present(e.to))
  const a = link?.a || last?.who,
    b = link?.b || last?.to
  if (a && b && a !== b && a !== w.pilot && b !== w.pilot) {
    const hard = link?.hurt || link?.state === '竞争'
    const mail = [
      {
        from: a,
        to: b,
        body: hard
          ? '我回去还惦记着咱们那点别扭。下次能单独听听你的意思吗？'
          : '散场后还想和你多走一段。你接我话的时候我心里挺暖。',
      },
      {
        from: b,
        to: a,
        body: hard ? '可以。我还没完全想通，咱们慢慢说。' : '我也记住了。下次见面我先来找你。',
      },
    ]
    pages[a].mail = mail
    pages[b].mail = mail
  }
  return enrichNight(w, pages, false, opts)
}
