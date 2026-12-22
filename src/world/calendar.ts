import type { World } from './engine.ts'
import type { NightPage } from './minds.ts'
import { bounded, hash, dynamics } from './interior.ts'
export type Day = {
  day: number
  from: string
  to: string
  channel: string
  state: string
  body: string
}
export type Gap = { days?: number; letter?: { id: string; body: string }; seat?: string }
export function calendar(
  w: World,
  pages: Record<string, NightPage>,
  opts: Gap = {},
  state = dynamics(w),
) {
  const span = opts.days || 7,
    start = state.flow.day
  const ids = Object.keys(pages)
  const add = (
    list: string[],
    day: number,
    from: string,
    to: string,
    channel: string,
    status: string,
    body: string,
  ) => {
    for (const id of list)
      pages[id].calendar!.push({ day: start + day, from, to, channel, state: status, body })
  }
  for (const id of ids) pages[id].calendar = []
  for (const [i, id] of ids.entries()) {
    const page = pages[id],
      o = page.outside!,
      m = state.flow.by[id],
      partner = page.peer || page.mail.find((x) => x.from !== id)?.from
    let setback = false
    for (let d = 1; d <= span; d++) {
      const die = hash([id, w.tuning?.seed || 0, d + start, 'life'].join('.')) % 101
      if (d === 1) add([id], d, o.contact, id, '家人朋友', '收到', o.message)
      if (d === span || d % 4 === 0 || die < 9) {
        const event =
          die < 9
            ? '临时多一笔开销，取消了周末安排。'
            : setback
              ? '把搁下的计划重新排进日历。'
              : d === span
                ? page.life
                : o.progress >= 70
                  ? '把进展告诉了' + o.contact + '。'
                  : o.load > 58
                    ? '没精力出门，推掉了饭局。'
                    : '为「' + o.plot + '」留了半小时。'
        add([id], d, id, id, '生活', die < 9 ? '意外' : setback ? '重启' : '日程', event)
        setback = die < 9
        o.money = bounded(o.money + (setback ? -7 : die % 4))
        o.load = bounded(o.load + (setback ? 11 : (die % 8) - 5))
        o.progress = bounded(o.progress + (setback ? -4 : o.load > 70 ? -1 : 2))
      }
    }
    o.sleep = Math.max(4, Math.min(9, o.sleep + (o.load > 65 ? -1 : o.load < 28 ? 1 : 0)))
    if (
      m.disappointment > 42 &&
      m.pressure > 44 &&
      ids.length > 3 &&
      id !== 'T' &&
      !ids.some((k) => pages[k].outside?.arrival)
    ) {
      o.arrival = 999
      o.reason = '想先离开这个圈子一晚'
    }
    if (partner && pages[partner] && id < partner && span > 1) {
      const canceled = o.load > 63 || pages[partner].outside!.load > 63
      add(
        [id, partner],
        2,
        id,
        partner,
        '私聊',
        canceled ? '爽约' : '见面',
        canceled ? '今天赶不过去了，改天我约你。' : '到楼下了。走一段再回去？',
      )
      if (!canceled) o.meeting = pages[partner].outside!.meeting = '一起走过两个街口'
    }
    if (o.news && o.news.from !== id)
      add(
        [id],
        1,
        o.news.from,
        id,
        '转述',
        '听说',
        i % 2 ? '我听说，' + o.news.body.split('，')[0] + '，好像已经办得差不多了？' : o.news.body,
      )
    if (id === 'T' || id === w.pilot) continue
    if (opts.letter?.id === id) {
      const from = opts.seat || 'me'
      const reply = m.distrust >= 20 || m.pressure > 50 ? '拒绝' : o.load > 65 ? '已读未回' : '回复'
      add([id], 1, from, id, '玩家', reply, opts.letter.body)
      if (reply !== '已读未回')
        add(
          [id],
          1,
          id,
          from,
          '玩家',
          reply,
          reply === '拒绝' ? '我现在不想单独谈。' : '我看到了。下次坐下来再慢慢说。',
        )
      if (reply === '回复') {
        o.load = bounded(o.load - 7)
        page.feeling = '放松'
      }
    } else if (m.lastPlayer && m.absence < 2 && (m.respect >= 6 || m.distrust > 15 || m.promise)) {
      add(
        [id],
        span,
        id,
        'me',
        '玩家',
        '主动联系',
        m.promise
          ? '上次说好的那件事，还算数吗？'
          : m.distrust > 15
            ? '你那天那句话，我还是有点介意。'
            : '散场后还有十分钟吗？我有件事想跟你说。',
      )
    }
  }
  const trio = ids
    .filter((k) => k !== 'T' && k !== w.pilot)
    .sort((a, b) => state.flow.by[b].respect - state.flow.by[a].respect)
    .slice(0, 3)
  if (trio.length === 3 && span > 1) {
    const [a, b, c] = trio,
      impression = state.flow.by[a]
    add(
      trio,
      2,
      a,
      b,
      '三人小群',
      '发出',
      impression.lastPlayer ? '新来的那位，' + impression.image : '下次还是原来的时间？',
    )
    add(
      trio,
      2,
      b,
      a,
      '三人小群',
      '回复',
      impression.lastPlayer ? '我跟你的感觉可能不一样。' : '我尽量赶到。',
    )
    add(
      trio,
      2,
      c,
      a,
      '三人小群',
      '隐瞒',
      pages[c].outside!.load > 45 ? '我没事，挺好的。' : '嗯，知道了。',
    )
  }
  for (const [id, page] of Object.entries(pages)) {
    page.calendar = page
      .calendar!.map((x) =>
        x.state === '隐瞒'
          ? {
              ...x,
              state: x.from === id ? '隐瞒' : '回复',
              body: x.from === id ? x.body + '（没说自己真正的状态。）' : x.body,
            }
          : x,
      )
      .sort((a, b) => a.day - b.day)
  }
  return pages
}
