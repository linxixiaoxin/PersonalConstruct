import { scenes } from '../model'
import type { World } from './engine'
import type { Report } from './trials'
import { nameOf } from './shared'
const dimensions = [
  '自然度',
  '人物辨识',
  '潜台词与防御',
  '话题转换',
  '关系变化',
  '记忆归属',
  '群体涌现',
  '成长',
  '去模板',
]
const max = [20, 15, 15, 10, 10, 10, 10, 5, 5]
const original = scenes
  .filter((s) => s.night > 0)
  .flatMap((s) => s.events)
  .filter((e) => ['>', '-', '+', ':'].includes(e.kind))
const rate = (n: number, d: number) => Math.round((n * 1000) / Math.max(1, d)) / 10 + '%'
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0)
export function Audit({ world: w, report: r }: { world: World; report: Report }) {
  const lines = w.log.filter((e) => !e.sample && e.who !== 'me' && e.kind !== 'meet')
  const words = lines.filter((e) => e.kind === 'speech'),
    ref = original.filter((e) => e.kind === '>')
  const compare = [
    [
      '带领者发言',
      rate(ref.filter((x) => x.who === 'T').length, ref.length),
      rate(words.filter((x) => x.who === 'T').length, words.length),
    ],
    [
      '动作或沉默',
      rate(original.filter((x) => ['+', '-'].includes(x.kind)).length, original.length),
      rate(lines.filter((x) => x.kind !== 'speech').length, lines.length),
    ],
    [
      '连续同一人发言',
      rate(ref.filter((x, i) => ref[i - 1]?.who === x.who).length, ref.length),
      rate(words.filter((x, i) => words[i - 1]?.who === x.who).length, words.length),
    ],
    ...w.people
      .filter((x) => !x.player && x.id !== 'T')
      .map((p) => [
        p.name,
        rate(ref.filter((x) => x.who === p.id).length, ref.length),
        rate(words.filter((x) => x.who === p.id).length, words.length),
      ]),
  ]
  const a = r.recognition,
    b = r.blind
  return (
    <div className="exAudit">
      <h3>原文对照 · 当前回放</h3>
      <p>
        按原书十二夜的事件标注比较发言节奏和角色占比。原文含目光标注，模拟目光可随话发生。比例只作参考。
      </p>
      <div className="exComparison">
        <table>
          <thead>
            <tr>
              <th>观察项</th>
              <th>原文标注</th>
              <th>本次推演</th>
            </tr>
          </thead>
          <tbody>
            {compare.map((row) => (
              <tr key={row[0]}>
                {row.map((x, i) => (
                  <td key={i}>{x}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {a && (
        <details>
          <summary>
            匿名辨识 · 猜中 {a.hits} / {a.correct.length}
          </summary>
          <p>{a.reason}</p>
          {a.lines.map((x, i) => (
            <p key={i}>
              {x}　猜测 {nameOf(w, a.answers[i])} · 实际 {nameOf(w, a.correct[i])}
            </p>
          ))}
        </details>
      )}
      {b && (
        <>
          <h3>
            盲评揭晓　{sum(b.before)} → {sum(b.after)}　{b.favorsNew ? '偏好候选' : '未通过'}
          </h3>
          <p>
            候选随机排在{b.leftIsNew ? '左侧' : '右侧'}。{b.reason}
          </p>
          {dimensions.map((k, i) => (
            <div key={k} className="exBar">
              <span>{k}</span>
              <span>
                {b.before[i]} → {b.after[i]}
              </span>
              <i>
                <em style={{ width: (b.after[i] * 100) / max[i] + '%' }} />
              </i>
              <b>/{max[i]}</b>
            </div>
          ))}
        </>
      )}
      <hr />
    </div>
  )
}
