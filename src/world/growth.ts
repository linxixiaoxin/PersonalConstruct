import type { World, Role } from './engine.ts'

// Reconstruct what this person learned on this branch. Silence alone never earns trust.
const practice: Record<string, string> = {
  蓝妈妈: '问一句对方需不需要，忍住第二次追问',
  韩教育: '直接说出自己愿意或不愿意，不必先讲道理',
  曹人类: '说自己想不想加入，允许一个词暂时没有定义',
  高热忱: '等别人开口求助，或开口请别人帮自己',
  权灵感: '玩笑没被接住时，留在原话题上说一句认真的话',
  董英才: '允许一句不知道，也让同伴决定一次',
  许不知: '不靠打岔守住选择，说清楚这次自己要什么',
  张孤单: '给自己的话留位置，不必先借家人的故事试水',
  带领者: '把等待的时间留给成员',
}
type Trace = { id: string; night: number; from: string; to: string; words: string }
export function growth(w: World, p: Role, peer?: string) {
  let night = 1,
    repairs = 0
  const history = new Map<
    string,
    { safe: Set<number>; strain: number; repaired: number; trace?: Trace }
  >()
  const participation = new Set<number>(),
    learning = new Set<number>()
  const events: Trace[] = []
  for (const e of w.log) {
    if (e.after || e.kind === 'rating') continue
    if (e.kind === 'meet') {
      night++
      continue
    }
    const mine = e.who === p.id
    if (mine) participation.add(night)
    const audience = e.recipients ?? [e.to]
    if (!mine && !audience.includes(p.id)) continue
    for (const other of mine ? audience : [e.who]) {
      if (other === '*' || other === p.id) continue
      const pair = history.get(other) ?? { safe: new Set<number>(), strain: 0, repaired: 0 }
      history.set(other, pair)
      const effects = [e.impact, ...(e.reactions || [])].filter(
        (c) => c && ((c.from === other && c.to === p.id) || (c.from === p.id && c.to === other)),
      )
      const cut =
        /闭嘴|滚开|别替我|烦死|凭什么|你必须/.test(e.body) ||
        effects.some((c) => c && (c.delta[0] < 0 || c.delta[2] >= 3))
      const amends = /对不起|抱歉|误会你|我收回|我错了/.test(e.body) || e.scene?.topic === 'repair'
      const safe =
        amends ||
        (!cut && effects.some((c) => c && (c.delta[2] < 0 || c.delta[0] + c.delta[1] >= 2)))
      const trace = {
        id: e.id,
        night,
        from: e.who,
        to: other === e.who ? p.id : other,
        words: e.body.slice(0, 85),
      }
      if (cut && !amends) pair.strain = Math.min(5, pair.strain + 2)
      if (safe) {
        const held = pair.strain
        pair.strain = Math.max(0, held - (amends ? 3 : 1))
        if (held && !pair.strain) {
          pair.repaired++
          repairs++
        }
        if (!pair.strain) {
          pair.safe.add(night)
          learning.add(night)
        }
      }
      if (cut || safe || e.recall) {
        pair.trace = trace
        events.push(trace)
      }
    }
  }
  const links = Array.from(history, ([id, h]) => ({
    id,
    nights: h.safe.size,
    repairs: h.repaired,
    strain: h.strain,
    trace: h.trace,
  })).sort((a, b) => b.nights - a.nights || b.repairs - a.repairs)
  const link = peer ? links.find((x) => x.id === peer) : links[0]
  const guarded = !!link?.strain
  const trust = link ? link.nights + link.repairs : 0
  const phase = guarded
    ? '重新试探'
    : trust >= 4
      ? '相处自如'
      : trust >= 2
        ? '可以冒险'
        : learning.size >= 3
          ? '尝试改变'
          : '彼此试探'
  const experiment = Object.hasOwn(practice, p.name) ? practice[p.name] : '换一种说法试试'
  const attempt = guarded
    ? '前面的不愉快仍在，先保护自己的界限。'
    : trust >= 2 || learning.size >= 3
      ? experiment
      : '留意对方怎样回应自己，不用急着交底。'
  const prior = events.filter((x) => x.night < night).reverse()
  return {
    night,
    active: participation.size,
    learning: learning.size,
    repairs,
    phase,
    attempt,
    link,
    links,
    earlier: prior.find((x) => x.from === peer || x.to === peer) ?? prior[0],
  }
}
