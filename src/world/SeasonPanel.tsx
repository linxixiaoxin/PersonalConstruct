import { useState } from 'react'
import type { NightPage } from './minds'
type Profile = {
  id: string
  active: number
  phase: string
  attempt: string
  learning: number
  repairs: number
  mood: string
  ties: { id: string; scores: number[]; delta: number[] }[]
  page?: NightPage
}
export type Season = { night: number; profiles: Profile[]; nightCalls: number }
export function SeasonPanel({ run, name }: { run: Season; name: (id: string) => string }) {
  const [id, choose] = useState('L'),
    [other, target] = useState('X')
  const profile = run.profiles.find((p) => p.id === id)!
  const tie = profile.ties.find((t) => t.id === other) || profile.ties[0]
  const page = profile.page
  return (
    <details className="seasonPanel">
      <summary>人物变化与上夜手记 · 第 {run.night} 夜</summary>
      <div className="seasonChoices">
        <select aria-label="追踪人物" value={id} onChange={(e) => choose(e.target.value)}>
          {run.profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {name(p.id)}
            </option>
          ))}
        </select>
        <span>对</span>
        <select aria-label="关系对象" value={tie.id} onChange={(e) => target(e.target.value)}>
          {profile.ties.map((t) => (
            <option key={t.id} value={t.id}>
              {name(t.id)}
            </option>
          ))}
        </select>
      </div>
      <div className="seasonScores">
        {['信任', '亲近', '紧张', '理解'].map((label, i) => (
          <div key={label}>
            {label}
            <br />
            <b>{tie.scores[i]}</b>{' '}
            <small>{tie.delta[i] ? (tie.delta[i] > 0 ? '+' : '') + tie.delta[i] : '—'}</small>
          </div>
        ))}
      </div>
      <small>本夜结束时的关系值与当晚增减。换一夜即可追踪同一对成员。</small>
      <p>
        <b>
          {name(id)} · {profile.mood}
        </b>
        　累计发言 {profile.active} 夜，经历 {profile.repairs} 次修复。
      </p>
      {profile.active > 0 && <p>相处中可以尝试的一步　{profile.attempt}</p>}
      {page && (
        <div className="raNote">
          <b>上夜散场</b>
          <p>{page.diary}</p>
          <p>{page.life}</p>
          <p>心愿　{page.wish}</p>
          {page.mail.map((m) => (
            <p key={m.from}>
              {name(m.from)} → {name(m.to)}　{m.body}
            </p>
          ))}
        </div>
      )}
    </details>
  )
}
