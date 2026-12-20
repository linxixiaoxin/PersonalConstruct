export type VoteMode = 'open' | 'last' | 'blind'
export const orders: Record<VoteMode, string> = {
  open: '负责人先说',
  last: '负责人最后说',
  blind: '同时写票',
}
export const participants = [
  { id: 'C', name: '向南', role: '负责人', yes: true, resist: 20, reason: '场地已付定金。' },
  {
    id: 'H',
    name: '青柠',
    role: '策划',
    yes: false,
    resist: 2,
    reason: '还没给新人留出安静的地方。',
  },
  { id: 'X', name: '阿树', role: '志愿者', yes: false, resist: 3, reason: '那天刚好要上课。' },
  { id: 'L', name: '玲姐', role: '联络人', yes: true, resist: 20, reason: '已向社区发出邀请。' },
  { id: 'D', name: '许岸', role: '后勤', yes: false, resist: 2, reason: '散场的车还没谈好。' },
  { id: 'G', name: '知夏', role: '记录员', yes: false, resist: 4, reason: '上次复盘还没做完。' },
]
export const ballot = (own: boolean, mode: VoteMode, chance: number, weight: number) => {
  const order = mode === 'last' ? [1, 2, 3, 4, 5, 0] : [0, 1, 2, 3, 4, 5]
  order.splice(chance, 0, 6)
  const voters = [
    ...participants,
    { id: 'me', name: '我', role: '召集人', yes: own, resist: 20, reason: '我的选择' },
  ]
  let balance = 0
  const rows = order.map((id, i) => {
    const member = voters[id],
      before = balance
    const changed =
      mode !== 'blind' && Math.abs(balance) >= member.resist && member.yes !== balance > 0
    const yes = changed ? balance > 0 : member.yes
    if (mode !== 'blind') balance += (yes ? 1 : -1) * (id === 0 ? weight : 1)
    return { ...member, changed, before, publicVote: yes, sequence: i + 1 }
  })
  return {
    rows,
    yes: rows.filter((r) => r.publicVote).length,
    initial: voters.filter((r) => r.yes).length,
    changes: rows.filter((r) => r.changed),
  }
}
