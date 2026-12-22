import type { Beat, Role } from './engine.ts'
export function returnTo(log: Beat[], who: string, options: Role[]) {
  const recent = log.filter((e) => e.kind === 'speech' && !e.after).slice(-36)
  const paired = recent.filter((e) => e.who === who || e.to === who)
  const tried = new Set<string>()
  for (const e of paired.reverse()) {
    const peer = e.who === who ? e.to : e.who
    if (tried.has(peer) || !options.some((p) => p.id === peer)) continue
    tried.add(peer)
    const age = recent.length - 1 - recent.indexOf(e)
    if (e.reconciliation === '试探' && e.to === who && age < 6)
      return { peer, stage: '回应', source: e }
    if (age < 2 || e.reconciliation || recent.slice(-5).some((x) => x.reconciliation)) continue
    if (
      e.scene?.stance === 'guarded' ||
      /别替我|不同意|不认同|你就|你一直|你根本|说得轻巧|闭嘴|我反对|你必须|还用你|别问|不喜欢|不信你|你又|你倒|你凭|替谁|别催|你怕|你是怕|别拿|我不想|你干嘛/.test(
        e.body,
      ) ||
      [e.impact, ...(e.reactions || [])].some(
        (c) => c && c.delta[0] < 0 && [who, peer].includes(c.from) && [who, peer].includes(c.to),
      )
    ) {
      return {
        peer,
        stage: e.who === who ? '重新斟酌' : '核对误解',
        source: e,
      }
    }
  }
}
