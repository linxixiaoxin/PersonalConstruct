import { useEffect, useState } from 'react'
import { ChevronRight, Download, Users } from 'lucide-react'
import type { Props } from '../Views'
import { read, save, night } from '../model'
import type { Club } from '../Club'
import {
  questions,
  bank,
  allowed,
  stamp,
  decks,
  download,
  type Attempt,
  type Deck,
} from './questions'
import { Exercise } from './Exercise'
import './practice.css'

export function Practice({
  props,
  club,
  progress,
}: {
  props: Props
  club: Club
  progress: () => void
}) {
  const { s, e, base, limit, jump } = props
  const { room } = club
  const poll = room?.poll
  const available = questions.filter((q) => allowed(q, base, s, limit))
  const ready = new Map(available.map((q) => [q.id, q]))
  const current =
    available.find((q) => q.cue === e) ??
    available.find((q) => q.scene.night === s.night) ??
    available[0]
  const [tab, setTab] = useState<Deck | 'history' | 'room'>(
    poll ? 'room' : (current?.deck ?? 'night'),
  )
  const [id, setId] = useState(current?.id)
  const [open, setOpen] = useState<number>()
  const [error, fail] = useState('')
  const [busy, working] = useState(false)
  const [book, write] = useState<Attempt[]>(() => {
    const data = read<Attempt[]>('practice', [])
    return Array.isArray(data)
      ? data.filter((x) => x && bank.has(x.id) && Number.isInteger(x.choice))
      : []
  })
  const history = book.filter((a) => ready.has(a.id))
  const rows = available.filter((q) => q.deck === tab)
  const q = rows.find((q) => q.id === id) ?? rows[0]
  const record = history.find((a) => a.time === open)
  const round =
    tab === 'room'
      ? poll && ready.get(poll.question)
      : tab === 'history'
        ? record && ready.get(record.id)
        : q
  const done = new Set(history.map((x) => x.id))
  const remember = (a: Attempt) => {
    const updated = [a, ...book.filter((old) => old.time !== a.time)]
    write(updated)
    if (!save('practice', updated)) fail('本机存储不可用，请在关闭前导出复盘。')
  }
  const action = async (op: string, values: object = {}) => {
    if (busy || !room) return false
    working(true)
    fail('')
    try {
      await club.comment(op, { poll: poll?.id, ...values })
      if (op === 'openPoll') setTab('room')
      if (op === 'endPoll') setTab(q?.deck ?? 'night')
      return true
    } catch (err) {
      fail((err as Error).message)
      return false
    } finally {
      working(false)
    }
  }
  const tabs = [
    ...Object.entries(decks),
    ['history', '我的复盘'],
    ...(room ? [['room', '共读投票']] : []),
  ]
  const dump = () =>
    download(
      '忘忧十二夜-个人复盘',
      history.flatMap((a) => {
        const item = ready.get(a.id)!
        return [
          stamp(item) + '　' + new Date(a.time).toLocaleString(),
          item.ask,
          '我的判断　' + item.options[a.choice],
          '我的依据　' + a.reason,
          '现场记录　' + item.next.text,
          '我的复盘　' + a.reflection,
          '',
        ]
      }),
    )
  const reports = (room?.reports || []).filter((r) => ready.has(r.question) && r.counts)
  const report = () =>
    download(
      '忘忧十二夜-投票汇总',
      reports.flatMap((r) => {
        const item = ready.get(r.question)!
        return [
          stamp(item) + '　' + new Date(r.time).toLocaleString(),
          item.ask,
          ...item.options.map((opt, i) => opt + '　' + r.counts![i] + ' 票'),
          '记录　' + item.next.text,
          '',
        ]
      }),
    )
  useEffect(() => {
    if (!room && tab === 'room') setTab('night')
  }, [room, tab])
  useEffect(() => {
    document.querySelector('dialog.practice')?.scrollTo(0, 0)
  }, [round?.id, tab, open])
  return (
    <div className="practiceBox">
      <nav aria-label="练习类别">
        {tabs.map(([k, title]) => (
          <button
            key={k}
            aria-pressed={tab === k}
            onClick={() => {
              setTab(k as typeof tab)
              setOpen(undefined)
              fail('')
            }}
          >
            {title}
          </button>
        ))}
      </nav>
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
      {q && (
        <div className="practiceMeta">
          <select aria-label="选择练习" value={q.id} onChange={(v) => setId(v.target.value)}>
            {rows.map((item, i) => (
              <option key={item.id} value={item.id}>
                {i + 1} · {night(item.scene.night)} P. {item.cue.page}{' '}
                {done.has(item.id) ? ' ✓' : ''}
              </option>
            ))}
          </select>
          <small>
            已练 {rows.filter((x) => done.has(x.id)).length} / {rows.length}　
            {base === 273 ? '全书' : '当前进度'}
          </small>
          {room?.owner && (
            <button
              className="textbtn"
              disabled={busy || (!!poll && !poll.counts)}
              onClick={() => action('openPoll', { question: q.id })}
            >
              <Users size={14} />
              发起投票
            </button>
          )}
        </div>
      )}
      {tab === 'history' && (
        <>
          <div className="practiceMeta">
            {round ? (
              <button className="textbtn" onClick={() => setOpen(undefined)}>
                返回复盘列表
              </button>
            ) : (
              <small>当前可见 {history.length} 次练习 · 只在本机保存</small>
            )}
            <button className="textbtn" disabled={!history.length} onClick={dump}>
              <Download size={14} />
              导出复盘
            </button>
          </div>
          {!round &&
            history.map((a) => {
              const item = ready.get(a.id)!
              return (
                <button key={a.time} className="practiceRow" onClick={() => setOpen(a.time)}>
                  <span>
                    <small>
                      {stamp(item)}　{new Date(a.time).toLocaleDateString()}
                    </small>
                    {item.ask}
                  </span>
                  <ChevronRight size={15} />
                </button>
              )
            })}
          {!history.length && (
            <p className="hint">提交练习后，个人判断、依据和复盘会出现在这里。</p>
          )}
        </>
      )}
      {tab === 'room' && !poll && (
        <p>
          {room?.owner
            ? '选择一题，点击「发起投票」。成员可在这里独立作答。'
            : '等待主持人发起投票。'}
        </p>
      )}
      {tab === 'room' && !!reports.length && (
        <button className="textbtn" onClick={report}>
          <Download size={14} />
          导出已揭晓的课堂报告 · {reports.length} 题
        </button>
      )}
      {round ? (
        <Exercise
          key={tab + (poll && tab === 'room' ? poll.id : round.id) + (open || '')}
          q={round}
          base={base}
          full={round.scene.end <= (round.scene === s ? limit : base)}
          goTo={(id, panel) => jump(id, 0, { panel, fine: true })}
          recorded={tab === 'history' ? record : undefined}
          onSave={remember}
          poll={tab === 'room' ? poll : undefined}
          host={room?.owner}
          action={action}
          busy={busy}
          next={
            q && rows.length > 1
              ? () => setId(rows[(rows.indexOf(q) + 1) % rows.length].id)
              : undefined
          }
        />
      ) : (
        tab !== 'history' &&
        (tab !== 'room' || poll) && (
          <>
            <p>这一范围内还没有可显示的完整题目。阅读进度增加后可以继续。</p>
            <button className="secondary" onClick={progress}>
              阅读与研究
            </button>
            {tab === 'room' && room?.owner && poll && (
              <button
                className="secondary"
                onClick={() => action(poll.counts ? 'endPoll' : 'revealPoll')}
              >
                {poll.counts ? '结束本题' : '统一揭晓'}
              </button>
            )}
          </>
        )
      )}
    </div>
  )
}
