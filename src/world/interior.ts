import type { Role, World, Beat } from './engine.ts'

export const facets = [
  '依赖',
  '欣赏',
  '嫉妒',
  '羞耻',
  '权威感',
  '竞争',
  '愧疚',
  '排斥',
  '安全感',
  '投射',
] as const
export const masks: Record<string, string[]> = {
  蓝妈妈: ['能把大家照顾好的人', '多做一点就能让家里安稳', '其实我也想有人接我的班', '替人安排'],
  韩教育: ['有分寸的老师', '想清楚了再做才负责', '我不想每次都让人满意', '延缓决定'],
  曹人类: ['讲道理的同伴', '把问题弄准确才有用', '我想被选中，哪怕我说错了', '转向概念'],
  高热忱: ['随叫随到的帮手', '我能让气氛好一点', '没人来找我时，我会生气', '忙着调停'],
  权灵感: ['随时能逗笑大家的人', '我只是在开玩笑', '有时候我也希望有人认真追问', '用笑挡开'],
  董英才: ['有办法的负责人', '我可以把事情理顺', '真想坐在后面，什么也不决定', '把感受变成任务'],
  许不知: ['满不在乎的年轻人', '我有我自己的节奏', '我怕认真之后还是不够好', '故意没听懂'],
  张孤单: ['不给别人添麻烦的人', '我总能再等一会儿', '我也想让别人等我一次', '借别人的事试探'],
  带领者: ['安静的见证者', '空白也可以被分享', '我也有想替人回答的时候', '暂缓干预'],
}
export const bounded = (v: number) => Math.min(100, Math.max(0, Math.round(v)))
export type Weights = { space: number; echo: number; friction: number; seed: number }
export const defaultWeights: Weights = { space: 3, echo: 3, friction: 3, seed: 0 }
export function tuning(obj?: Partial<Weights>): Weights {
  const take = (key: keyof Weights, max = 6) =>
    Number.isInteger(obj?.[key])
      ? Math.max(0, Math.min(max, Number(obj![key])))
      : defaultWeights[key]
  return {
    space: take('space'),
    echo: take('echo'),
    friction: take('friction'),
    seed: take('seed', 10000),
  }
}
export function hash(s: string) {
  let n = 7
  for (const ch of s) n = (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0
  return n
}
export type Lens = {
  at: number
  night: number
  from: string
  words: string
  read: string
  certainty: number
  revised?: string
  cause?: number
}
type Edge = { from: string; to: string; v: number[]; at: number; times: number }
export type Echo = {
  root: number
  at: number
  from: string
  to: string
  why: string
  night: number
  via?: number
}
function self(p: Role) {
  const [mask, story, buried, defense] = Object.hasOwn(masks, p.name)
    ? masks[p.name]
    : [p.role, p.persona, p.need, '暂时保留']
  return {
    id: p.id,
    mask,
    story,
    buried,
    defense,
    need: p.need,
    fear: p.guard,
    beliefs: [] as Lens[],
    urge: 30,
    held: 0,
    heat: 0,
    practice: 0,
    falls: 0,
    act: '倾听',
    target: '',
    why: '还在听',
    ready: 0,
    cut: 0,
    spoken: 0,
    avoid: 0,
    watch: 0,
    last: 0,
    nightStep: 0,
    grudge: '',
    skills: [] as { at: number; night: number; what: string }[],
  }
}
const read: Record<string, string[]> = {
  蓝妈妈: ['他是不是不需要我了？', '我大概又多管了。', '他能自己拿主意了。'],
  韩教育: ['这是催我表态吗？', '我是不是被考了？', '我还可以慢一点。'],
  曹人类: ['这个“我们”包括我吗？', '我的话听起来很荒唐？', '这里容得下不同答案。'],
  高热忱: ['他们俩好像用不着我。', '我又插手了？', '原来不帮忙也能留下。'],
  权灵感: ['他们在等我救场？', '是在笑我吧？', '不用把它变成笑话。'],
  董英才: ['是不是等我拿主意？', '我的办法不管用？', '不用一直撑着。'],
  许不知: ['是不是又要教我？', '在等我出丑吗？', '不用证明什么也行。'],
  张孤单: ['我是不是又被忘了？', '我说多了吧？', '原来有人还记得。'],
  带领者: ['这里有人想进来。', '有句话停在半路。', '有人在彼此等待。'],
}
export function dynamics(w: World, at = w.log.length) {
  const people = w.people.filter((p) => !p.player)
  const by = Object.fromEntries(people.map((p) => [p.id, self(p)]))
  const human = new Set(w.people.filter((p) => p.player).map((p) => p.id))
  const links = new Map<string, Edge>(),
    echoes: Echo[] = []
  const edge = (a: string, b: string) => {
    const k = a + '>' + b
    if (!links.has(k))
      links.set(k, {
        from: a,
        to: b,
        v: [6, 10, 0, 4, by[b]?.defense === '暂缓干预' ? 48 : 8, 0, 0, 0, 38, 5],
        times: 0,
        at: 0,
      })
    return links.get(k)!
  }
  const update = (e: Edge, i: number, d: number) => {
    e.v[i] = bounded(e.v[i] + d)
  }
  let night = 1,
    stress = 16,
    trust = 55,
    avoid = 0,
    dissent = 0,
    harmony = 0,
    silence = 0,
    authority = 0,
    joined = 0
  let arrivals: Record<string, number> = {}
  const recent: Beat[] = [],
    triggers = new Map<string, Echo>(),
    blame: Record<string, Set<string>> = {}
  const activity: { at: number; stress: number; safety: number; night: number }[] = []
  const W = tuning(w.tuning)
  for (let i = 0; i < at; i++) {
    const e = w.log[i],
      pos = i + 1
    if (e.kind === 'rating' || e.after) continue
    if (e.kind === 'meet') {
      arrivals = Object.fromEntries(
        Object.entries(e.night || {}).map(([id, page]) => [id, page.outside?.arrival || 0]),
      )
      trust = 55 + (trust - 55) * 0.8
      joined *= 0.7
      night++
      stress *= 0.72
      avoid *= 0.6
      harmony *= 0.6
      recent.length = 0
      silence = 0
      for (const s of Object.values(by)) {
        const page = e.night?.[s.id]
        s.heat = bounded(s.heat * 0.6 + (page?.outside?.load || 0) * 0.19)
        s.held = Math.round(s.held * 0.6)
        s.nightStep = 0
        s.spoken = 0
        for (const mem of s.beliefs)
          if (!mem.revised)
            mem.certainty = Math.max(12, mem.certainty - (mem.from === s.grudge ? 2 : 11))
        if (page?.peer) {
          const r = edge(s.id, page.peer)
          r.at = pos
          update(r, 8, page.stance === '退缩' ? -10 : page.stance === '和解' ? 10 : 3)
          if (page.stance === '和解') {
            update(r, 6, -9)
            update(r, 7, -10)
          }
        }
        for (const mail of page?.mail || [])
          if (mail.to === s.id) {
            const r = edge(s.id, mail.from)
            update(r, 0, 4)
            update(r, 1, 5)
            r.at = pos
          }
      }
      continue
    }
    if (
      e.initiative === '中途离席' ||
      (e.kind === 'gesture' && /离开房间|离席|走出门/.test(e.body))
    )
      arrivals[e.who] = 999
    const here = (id: string) => id === w.pilot || !(arrivals[id] > recent.length)
    const targets = (e.recipients ?? (e.to === '*' ? [] : [e.to])).filter(
      (id) => id !== e.who && here(id),
    )
    const src = by[e.who],
      player = human.has(e.who) || e.performed
    const hostile = /闭嘴|别替|烦死|你必须|凭什么|讨厌|滚开|都怪|不许|算我多事/.test(e.body)
    const clash =
      hostile ||
      e.scene?.stance === 'guarded' ||
      /不同意|反对|不赞成|不对吧|别再|你总是|少管/.test(e.body)
    const fix =
      /误会|对不起|抱歉|我收回|说重了|不是这个意思|没在笑你|不是在笑|我弄错了/.test(e.body) ||
      e.scene?.topic === 'repair'
    const warm =
      fix ||
      (/谢谢|我在听|慢慢来|支持|我懂|我愿意|同意你|我站你|没关系|你说得对/.test(e.body) && !clash)
    const tender = /怕|难受|孤单|难过|伤心|丢脸|委屈|没人|不敢|不舒服/.test(e.body)
    const joke = /笑|哈哈|玩笑|打趣/.test(e.body)
    const last = recent.at(-1)
    const dodged =
      last &&
      /怕|难过|丢脸|伤心|委屈/.test(last.body) &&
      e.who !== last.who &&
      !targets.includes(last.who) &&
      !warm
    const ignored = recent.at(-3)
    if (
      ignored &&
      by[ignored.who] &&
      !recent.slice(-2).some((x) => x.to === ignored.who) &&
      !targets.includes(ignored.who)
    ) {
      by[ignored.who].held = Math.min(7, by[ignored.who].held + 1)
    }
    stress = bounded(
      stress * 0.9 +
        2 +
        (hostile ? 21 : clash ? 13 : tender ? 5 : 0) +
        (dodged ? 7 : 0) -
        (warm ? 6 : 0),
    )
    trust = bounded(
      trust + (warm ? 4 : clash ? -4 : 0) + (tender && !dodged ? 1 : 0) - (dodged ? 4 : 0),
    )
    avoid = bounded(avoid * 0.93 + (dodged ? 22 : e.kind !== 'speech' ? 7 : 0) - (fix ? 13 : 0))
    silence = e.kind !== 'speech' ? silence + 1 : 0
    dissent = bounded(dissent * 0.92 + (clash ? 17 : 0))
    harmony = bounded(harmony * 0.86 + (warm && !fix ? 15 : 0))
    authority = bounded(authority * 0.94 + (/老师|带领者|您定|听你的/.test(e.body) ? 12 : 0))
    if (src) {
      src.last = pos
      src.spoken++
      src.held = Math.max(0, src.held - 1)
    }
    for (const id of targets) {
      const r = edge(e.who, id),
        back = edge(id, e.who)
      r.at = back.at = pos
      r.times++
      if (
        people.some((p) => p.id === id && p.name === '带领者') ||
        /你来定|听你的|按你说/.test(e.body)
      )
        update(r, 4, 7)
      if (warm || tender) {
        update(r, 0, 5)
        update(r, 1, warm ? 8 : 3)
        update(back, 8, 7)
        update(back, 7, -4)
        update(back, 3, -3)
      }
      if (clash && !fix) {
        update(r, 5, 9)
        update(r, 7, 7)
        update(back, 3, 10)
        update(back, 7, 8)
        update(back, 8, -12)
        update(back, 9, 6)
        if (hostile) update(r, 6, 5)
        ;(blame[id] ??= new Set()).add(e.who)
        if (by[id]) by[id].grudge = e.who
      }
      if (fix) {
        update(r, 6, -14)
        update(back, 8, 12)
        update(back, 7, -13)
        update(back, 9, -7)
        blame[id]?.delete(e.who)
      }
      if (/像我|我妈|我爸|小时候|老师一样/.test(e.body)) update(r, 9, 10)
      if (/怪我|我不该|对不起|内疚/.test(e.body)) update(r, 6, 12)
      if (recent.slice(-4).some((x) => x.who === id && x.to === e.who)) {
        update(r, 8, 3)
        update(back, 1, 3)
        joined++
      }
      if (player) {
        const root = {
          root: pos,
          at: pos,
          from: e.who,
          to: id,
          why: clash ? '受到质疑' : warm ? '得到支持' : '被你点到',
          night,
        }
        triggers.set(id, root)
        echoes.push(root)
      }
      for (const p of people) {
        if (!here(p.id) || p.id === id || p.id === e.who || p.name === '带领者') continue
        const admirer = links.get(p.id + '>' + e.who)
        const ally = links.get(p.id + '>' + id)
        if (
          (warm || r.times >= 3) &&
          admirer &&
          (admirer.v[0] >= 11 || admirer.v[1] >= 16 || (admirer.times >= 2 && by[p.id].held >= 2))
        ) {
          const rival = edge(p.id, id)
          update(rival, 2, admirer.v[0] >= 11 ? 12 : 6)
          update(rival, 5, 4)
          rival.at = pos
          by[p.id].heat = bounded(by[p.id].heat + 4)
        }
        if (clash && ally && ally.v[8] >= 46) {
          const stranger = edge(p.id, e.who)
          update(stranger, 7, 8)
          stranger.at = pos
          by[p.id].watch = pos
        }
      }
    }
    const source = triggers.get(e.who)
    if (
      !player &&
      source &&
      source.at < pos &&
      pos - source.root < 55 &&
      night - source.night <= 4
    ) {
      const dest = targets[0]
      if (
        dest &&
        dest !== e.who &&
        (dest === source.from ||
          fix ||
          clash ||
          warm ||
          e.recall === w.log[source.at - 1]?.id ||
          e.initiative === '回应余波')
      ) {
        const step = {
          root: source.root,
          via: source.at,
          at: pos,
          from: e.who,
          to: dest,
          night,
          why: fix ? '尝试修复' : clash ? '分歧传到另一人' : warm ? '转而支持' : '再次回应',
        }
        if (
          !echoes.some(
            (x) => x.root === step.root && x.night === night && x.from === e.who && x.to === dest,
          )
        )
          echoes.push(step)
        if (!human.has(dest) || night > source.night) triggers.delete(e.who)
        if (by[dest] && dest !== source.from) triggers.set(dest, step)
      }
    }
    for (const p of people) {
      if (!here(p.id)) continue
      const s = by[p.id],
        mine = p.id === e.who,
        direct = targets.includes(p.id)
      const threat = direct && clash && !fix
      const relation = links.get(p.id + '>' + e.who)
      const notice =
        direct || joke || tender || e.kind === 'silent' || clash || warm || e.to === '*'
      if (!mine) {
        s.heat = bounded(
          s.heat * 0.93 +
            stress * 0.035 +
            (threat ? 23 : clash ? 4 : 0) -
            (direct && warm ? 15 : 0),
        )
        if (direct) {
          s.held = 0
          if (threat) s.cut++
        }
        if (fix || e.reply || e.recall) {
          for (const mem of [...s.beliefs].reverse()) {
            const answers = w.log[mem.at - 1]?.id
            if (
              mem.from === e.who &&
              !mem.revised &&
              (e.reply === answers ||
                e.recall === answers ||
                (fix && (direct || e.to === '*') && pos - mem.at <= 12))
            ) {
              mem.revised = fix
                ? '听到解释后，原先的猜测可能不对。'
                : '对方又提起这件事，我需要重新听。'
              mem.cause = pos
              mem.certainty = bounded(mem.certainty * 0.5)
              if (s.grudge === e.who && fix) s.grudge = ''
              if (fix) break
            }
          }
        }
        if (notice) {
          const index = warm ? 2 : joke || clash ? 1 : 0
          const view = Object.hasOwn(read, p.name) ? read[p.name][index] : p.guard
          const meaning =
            direct && threat
              ? '这句像是冲着我来的。' + view
              : fix
                ? '也许我听错了。'
                : direct && warm
                  ? view
                  : !direct && warm
                    ? '他们靠近了，我现在插话合适吗？'
                    : view
          s.beliefs.push({
            at: pos,
            from: e.who,
            night,
            words: e.body.slice(0, 95),
            read: meaning,
            certainty: bounded(29 + (direct ? 18 : 0) + (relation?.v[9] || 0) + s.heat / 4),
          })
          if (s.beliefs.length > 18) s.beliefs.shift()
        }
      } else {
        const trial =
          fix || tender || /我不同意|我想试|我需要|我不想|能不能帮|我没想好|我先听/.test(e.body)
        if (trial && !s.nightStep) {
          s.practice++
          s.nightStep = 1
          s.skills.push({
            at: pos,
            night,
            what: fix ? '主动修复' : tender ? '透露难处' : '说出自己的选择',
          })
        } else if (
          (hostile ||
            e.initiative === '护住自己' ||
            e.initiative === '中途离席' ||
            (e.scene?.stance === 'guarded' && s.grudge) ||
            (e.initiative === '欲言又止' && s.heat >= 16)) &&
          s.practice > 0
        ) {
          s.practice--
          s.falls++
          s.skills.push({ at: pos, night, what: '压力之下又退回老办法' })
        }
        if (e.kind !== 'speech' || e.initiative === '护住自己') s.avoid++
      }
    }
    activity.push({ at: pos, stress: bounded(stress), safety: bounded(trust), night })
    recent.push(e)
    if (recent.length > 10) recent.shift()
  }
  const edges = [...links.values()]
  const isolated = Object.keys(blame).find((id) => blame[id].size >= 3)
  const group = {
    安全感: bounded(trust),
    焦虑: bounded(stress),
    表达自由: bounded(60 - stress * 0.45 + trust * 0.3 - avoid * 0.3),
    权威依赖: bounded(authority),
    冲突容忍: bounded(45 + trust * 0.4 - stress * 0.35),
    集体回避: bounded(avoid),
    情绪感染: bounded(stress * 0.6 + avoid * 0.4),
    凝聚力: bounded(30 + joined * 2 + trust * 0.3 - stress * 0.35),
  }
  const alliances = edges.filter((e) => e.v[8] >= 50 && links.get(e.to + '>' + e.from)?.v[8]! >= 45)
  const phase =
    silence >= 2
      ? '集体沉默'
      : isolated
        ? '压力集中'
        : avoid >= 27
          ? '绕开难处'
          : harmony >= 24 && dissent < 8
            ? '表面和气'
            : authority > 32
              ? '等待权威'
              : stress >= 45
                ? '彼此戒备'
                : alliances.length >= 4
                  ? '小圈子靠近'
                  : '自由交谈'
  const flow = currents(w, at, edges, by)
  const intents = people.map((p) => {
    const stream = flow.by[p.id]
    const s = by[p.id],
      observer = p.name === '带领者'
    const rival = edges
      .filter((e) => e.from === p.id && e.v[2] >= 10)
      .sort((a, b) => b.v[2] - a.v[2])[0]
    const mem = s.beliefs
      .slice()
      .reverse()
      .find((x) => !x.revised && x.certainty >= 55)
    const echo = triggers.get(p.id)
    const due = echo && at - echo.root < 55 && night > echo.night && night - echo.night <= 4
    const back = recent.at(-1)
    const page = w.log
      .slice(0, at)
      .reverse()
      .find((x) => x.kind === 'meet')?.night?.[p.id]
    const outside = page?.outside
    const present = !stream.away || p.id === w.pilot
    const rest = s.heat + (outside?.load || 0) * 0.35
    const invite = page?.mail.find(
      (m) =>
        m.to === p.id &&
        /坐我旁边|找我|等你|一起走/.test(m.body) &&
        !s.spoken &&
        page.stance !== '退缩' &&
        !(arrivals[m.from] > recent.length),
    )
    const act = !present
      ? (outside?.arrival || 999) > 10
        ? '请假'
        : '迟到'
      : observer
        ? '观察'
        : due
          ? '回应余波'
          : invite
            ? '赴约'
            : s.watch && at - s.watch <= 2
              ? '替人解围'
              : back?.to === p.id && rest > 47
                ? '暂时回避'
                : rival && at - rival.at <= 6
                  ? '争取关注'
                  : s.held >= 2
                    ? '争取发言'
                    : mem && at - mem.at <= 4
                      ? '核实猜测'
                      : rest > 55
                        ? '保持沉默'
                        : s.practice >= 2 && s.heat < 30
                          ? '换个回应'
                          : '倾听'
    const target =
      act === '赴约'
        ? invite?.from
        : due
          ? echo.from
          : act === '争取关注'
            ? rival?.to
            : act === '核实猜测'
              ? mem?.from
              : act === '替人解围'
                ? w.log[s.watch - 1]?.to
                : back?.who
    const why =
      act === '赴约'
        ? '还记得散场后的约定'
        : due
          ? '上次那句话还留在心里'
          : act === '争取关注'
            ? '在意的人正靠近别人'
            : act === '替人解围'
              ? '熟悉的人刚受到质疑'
              : act === '核实猜测'
                ? mem!.read
                : s.held
                  ? '话没被接住'
                  : rest > 55
                    ? '压力还没有过去'
                    : s.practice >= 2
                      ? '试着放下旧习惯'
                      : '等待合适的空隙'
    const jitter = W.seed ? (hash(W.seed + ':' + p.id + ':' + at) % 11) - 5 : 0
    const boost = observer
      ? 0
      : stream.urge +
        s.held * W.space * 0.6 +
        (due ? W.echo * 3 : invite ? W.echo * 4 : 0) +
        (act === '替人解围' || act === '争取关注' ? W.friction * 2 : 0) -
        rest * 0.09 +
        jitter
    const ready = bounded(40 + boost * 2 + (back?.to === p.id ? 22 : 0) - (s.last === at ? 50 : 0))
    Object.assign(s, { act, target: target || '', why, ready })
    return { id: p.id, act, target, why, ready, boost, present, echo: due ? echo : undefined }
  })
  return { flow, by, edges, group, phase, isolated, alliances, intents, activity, echoes, night }
}
import { currents } from './currents.ts'
