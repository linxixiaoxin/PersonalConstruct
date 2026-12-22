import type { World } from './engine.ts'
import type { NightPage } from './minds.ts'
import { hash, bounded, dynamics } from './interior.ts'

export type Outside = {
  load: number
  money: number
  sleep: number
  health: number
  progress: number
  contact: string
  plot: string
  event: string
  message: string
  arrival: number
  reason: string
  meeting?: string
  confidence?: string
  news?: { from: string; body: string }
}
const routes: Record<string, string[]> = {
  蓝妈妈: [
    '儿子',
    '给彼此留一点空隙',
    '他又把房门关上了。',
    '我把削好的水果留在桌上，没有敲门。',
    '他出门时第一次跟我说了去哪儿。',
    '今天晚饭我自己来。',
  ],
  韩教育: [
    '家人',
    '自己决定重要日子',
    '电话又打到办公室来了。',
    '我把不方便的几天从日历上划掉。',
    '我把自己选的日期告诉了家里。',
    '这回你定，我们等。',
  ],
  曹人类: [
    '老同学',
    '主动约一次见面',
    '聚会的照片里又少了我。',
    '我把长篇解释删掉，发了句周六有空吗。',
    '我早到了十分钟，占了两张椅子。',
    '下回你选地方？',
  ],
  高热忱: [
    '邻居',
    '学会接受别人的帮助',
    '跑了一天，回家才发现忘了自己的事。',
    '我请隔壁替我收了一个包裹。',
    '这次我没抢着结账。',
    '换我来接你吧。',
  ],
  权灵感: [
    '朋友',
    '把玩笑之后的话说完',
    '我在群里讲了个笑话，没人回。',
    '我单独发了一句，上次其实挺难受的。',
    '那顿饭我们没讲一个笑话，还是坐了很久。',
    '你那天后半句是什么？',
  ],
  董英才: [
    '同事',
    '放下一件不必亲自负责的事',
    '我把交出去的表格又拿了回来。',
    '我听完了同事的办法，没马上改。',
    '休假那天，工作群我只打开了一次。',
    '今天我们自己处理。',
  ],
  许不知: [
    '女友',
    '把自己的作品给别人看',
    '我又删掉了刚录好的片段。',
    '我留了一段不太齐的练习录像。',
    '我把没剪过的版本发出去了。',
    '能不能让我先看看？',
  ],
  张孤单: [
    '女儿',
    '听清两个孩子各自的心事',
    '我又在一个孩子说话时去哄另一个。',
    '我给两个人各留了十分钟。',
    '饭桌上我也说了一件自己的事。',
    '今天可以只听我讲完吗？',
  ],
  带领者: [
    '同行',
    '把解释留到更合适的时候',
    '有几句话总在耳边绕。',
    '我在笔记旁留了一段空白。',
    '我把没问出口的问题收进抽屉。',
    '今天的沉默怎么样？',
  ],
}
import { calendar, type Gap } from './calendar.ts'
export function enrichNight(
  w: World,
  pages: Record<string, NightPage>,
  generated = false,
  opts: Gap = {},
) {
  const state = dynamics(w),
    past = w.log.filter((e) => e.night).at(-1)?.night
  const members = w.people.filter((p) => !p.player && p.id !== w.pilot && p.name !== '带领者')
  let vacancy = members.length > 2
  for (const p of w.people) {
    const page = pages[p.id]
    if (!page) continue
    const prior = past?.[p.id]?.outside,
      s = state.by[p.id],
      night = state.night
    const [contact, plot, hard, small, step, message] = Object.hasOwn(routes, p.name)
      ? routes[p.name]
      : [
          '朋友',
          '重拾一件搁下的事',
          '我把计划又推了。',
          '我试了一小步。',
          '我做到了。',
          '周末见吗？',
        ]
    const die =
      hash(
        p.id +
          '@' +
          night +
          ':' +
          (w.tuning?.seed || 0) +
          ':' +
          (w.tuning?.seed ? w.log.filter((e) => e.who !== 'me').length : w.log.length),
      ) % 100
    const spike = die < 18
    const load = bounded(
      (prior?.load ?? 36) * 0.58 +
        12 +
        s.heat * 0.25 +
        (spike ? 34 : die % 15) -
        (page.stance === '靠近' ? 9 : 0),
    )
    const money = bounded((prior?.money ?? 60) + (spike ? -13 : (die % 9) - 3))
    const sleep = Math.min(9, Math.max(4, Math.round(9 - (load + (100 - money) * 0.18) / 21)))
    const health = bounded((prior?.health ?? 78) + (sleep - 6) * 3 - (spike ? 6 : 0))
    const progress = bounded(
      (prior?.progress ?? 5) +
        (load >= 62 || page.stance === '退缩'
          ? -12
          : 5 + s.practice * 2 + (page.mail.length ? 5 : 0)),
    )
    const event = spike
      ? ['临时加班', '家里临时有事', '收到一笔额外账单', '睡前接到一通长电话'][die % 4]
      : progress >= 70
        ? step
        : load > 54
          ? hard
          : small
    const delay = vacancy && members.includes(p) && night > 1 && spike && (die < 6 || load > 63)
    const arrival = delay ? (die < 5 || health < 30 ? 999 : 2 + (die % 3)) : 0
    if (arrival) vacancy = false
    const reason = arrival ? event : ''
    const meet = page.mail.some((m) => /一起走|多走|见面|喝茶|吃饭/.test(m.body))
    page.outside = {
      load,
      money,
      sleep,
      health,
      progress,
      contact,
      plot,
      event,
      message,
      arrival,
      reason,
      meeting: meet ? '散场后一起走到路口' : undefined,
    }
    if (!generated && night >= 3)
      page.life = spike ? '这周' + event + '，本来想好的事又往后放了。' : event
    if (!generated && !page.feeling) {
      page.feeling = load >= 60 ? '疲惫' : s.heat > 32 ? '紧张' : progress > 50 ? '安心' : '好奇'
      const other = page.mail.find((x) => x.to === p.id)
      if (other) {
        page.peer = other.from
        page.stance = s.heat > 32 ? '试探' : '靠近'
      }
    }
  }
  // Only the explicitly shareable message can pass from one conversation to another.
  for (const [id, page] of Object.entries(pages)) {
    const friend = page.mail.find((m) => m.from === id)?.to
    if (!page.outside || !friend || !pages[friend]?.outside) continue
    const passed = past?.[id]?.outside?.news
    const news =
      passed && passed.from !== friend && passed.from !== id
        ? passed
        : { from: id, body: page.outside.plot + '，这件事我还在试。可以替我告诉关心我的人。' }
    page.outside.confidence = page.diary.slice(0, 80)
    pages[friend].outside!.news = news
  }
  return calendar(w, pages, opts, state)
}
