import type { EventRow } from '../model'

// One speech record has one count in the speaker lane. A joint question also
// appears once in each named recipient lane. General addresses have no named target.
export function countRows(rows: EventRow[], who: string, metric?: string) {
  return rows.filter((e) => e.kind === '>' && (metric === 'listen' ? e.to : e.who).includes(who))
    .length
}

export function ribbon(data: number[], maximum: number) {
  const mid = 20
  const half = (value: number) => Math.max(0.65, (value / Math.max(maximum, 1)) * 18)
  const points = data.map((value, i) => ({ x: i * 80 + 40, y: half(value) }))
  const trace = (sign: number, list: typeof points) =>
    list
      .map(({ x, y }, i) => {
        if (!i) return 'L' + x + ',' + (mid + y * sign)
        const prev = list[i - 1],
          c = (prev.x + x) / 2
        return (
          'C' +
          c +
          ',' +
          (mid + prev.y * sign) +
          ' ' +
          c +
          ',' +
          (mid + y * sign) +
          ' ' +
          x +
          ',' +
          (mid + y * sign)
        )
      })
      .join(' ')
  const end = points.at(-1)!
  return (
    'M0,' +
    (mid - points[0].y) +
    trace(-1, points) +
    'L' +
    (end.x + 40) +
    ',' +
    (mid - end.y) +
    'V' +
    (mid + end.y) +
    trace(1, points.reverse()) +
    'L0,' +
    (mid + points[0].y) +
    'Z'
  )
}
export const colors = [
  '#2b8072',
  '#bc643f',
  '#4976a2',
  '#ac8543',
  '#7770a1',
  '#407a84',
  '#bb5550',
  '#658445',
  '#344e5e',
]
export const behavior = {
  frame: ['定', '说明立场', '#6a6b97'],
  challenge: ['辩', '提出异议', '#ac5039'],
  ask: ['问', '试着询问', '#426d96'],
  care: ['应', '回应他人', '#257265'],
  share: ['述', '说出自己', '#936420'],
  hold: ['停', '留出停顿', '#737874'],
}
export const columnLabels = ['谁先开口', '怎样靠近', '如何相处', '怎样告别']
