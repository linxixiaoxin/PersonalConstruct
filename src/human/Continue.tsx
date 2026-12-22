import { useState } from 'react'
import { api, online } from '../world/shared'
import type { Setup, Role, Tie } from '../world/engine'
import { circles, mood, outcome, words, type State } from './sim'

function continuation(s: State): Setup {
  const { story, role } = s
  const { group } = outcome(s)
  const id = (i: number) => (role === i ? 'me' : 'LHCGQDXZT'[i])
  const people: Role[] = story.cast.map((p, i) => ({
    name: p.name,
    id: id(i),
    player: role === i,
    role: '旧日同伴',
    persona: p.habit,
    need: p.wish,
    guard: p.fear,
    secret: [
      p.secret,
      ...s.news.flatMap((n, j) =>
        n.heard.has(i)
          ? [
              '我知道的说法是“' +
                words(s, j, n.heard.get(i)!) +
                '”' +
                (n.status === 'held' ? '，我答应保密。' : '。'),
            ]
          : [],
      ),
    ].join(''),
  }))
  if (role < 0)
    people.push({
      name: '我',
      id: 'me',
      role: role === -2 ? '刚认识大家的人' : '旧日同伴',
      player: true,
      persona: '',
      need: '',
      guard: '',
      secret: '',
    })
  const ties: Tie[] = s.others.map((i) => {
    const t = s.ties[i]
    return {
      from: id(i),
      to: 'me',
      scores: [50 + t.trust * 6, 35 + t.near * 7, 40 - t.ease * 5, 40 + t.respect * 7],
      view: mood(t),
    }
  })
  for (const { a, b, v } of circles(s))
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      ties.push({
        from: id(x),
        to: id(y),
        scores: [50 + v * 5, 40 + v * 6, 40 - v * 5, 40 + v * 6],
        view: v < 0 ? '我们有点疏远。' : '我们散场后聊过。',
      })
  return {
    title: story.title + ' · 重逢',
    source: '人间模拟器 · ' + group[0],
    context: story.intro + ' 后来，' + group[1] + ' 半年后，大家在附近一家小店重遇。有人提起最后一晚。',
    people,
    ties,
  }
}
export function Continue({ s }: { s: State }) {
  const [busy, lock] = useState(false),
    [message, report] = useState('')
  async function open() {
    lock(true)
    try {
      const status = await api('status')
      if (status.guest) {
        report('请先在团体现场登录，再回来创建。')
        return
      }
      const result = await api('create', { setup: continuation(s) })
      location.assign('/#world=live&fromLife=' + encodeURIComponent(result.world.id))
    } catch (e) {
      report((e as Error).message)
    } finally {
      lock(false)
    }
  }
  return (
    <details>
      <summary>半年后重逢 · 带入自由对话</summary>
      <p>
        将虚构人物设定、私语、关系和结局另存到{online ? '在线账号' : '本机团体现场'}
        。生成新回应时才会调用已配置的模型。
      </p>
      <button className="hmPrimary" disabled={busy} onClick={open}>
        创建重逢世界
      </button>
      {message && (
        <p role="alert">
          {message}{' '}
          <a href="/#world=live" target="_blank" rel="noreferrer">
            打开团体现场 ↗
          </a>
        </p>
      )}
    </details>
  )
}
