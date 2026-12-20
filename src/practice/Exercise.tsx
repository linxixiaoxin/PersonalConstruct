import { useState } from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, Check, RotateCcw, ChevronRight } from 'lucide-react'
import { Face, Marker } from '../Views'
import { ids, range, nick, lenses, questions as prompts, type Poll } from '../model'
import { chapters } from '../study/links'
import { contextFor, reviewFor, stamp, type Attempt, type Question } from './questions'

type Props = {
  q: Question
  base: number
  full: boolean
  goTo: (id: string, panel: number) => void
  next?: () => void
  recorded?: Attempt
  onSave?: (a: Attempt) => void
  poll?: Poll
  host?: boolean
  action?: (op: string, values?: object) => Promise<boolean>
  busy?: boolean
}

export function Exercise({
  q,
  base,
  full,
  goTo,
  next,
  recorded,
  onSave,
  poll,
  host,
  action,
  busy,
}: Props) {
  const [choice, pick] = useState<number>(recorded?.choice ?? poll?.choice ?? -1)
  const [reason, write] = useState(recorded?.reason || '')
  const [result, setResult] = useState(recorded)
  const [reflection, reflect] = useState(recorded?.reflection || '')
  const [saved, setSaved] = useState(false)
  const reveal = poll ? !!poll.counts : !!result
  const selected = poll?.choice ?? choice
  const locked = reveal || (!!poll && (host || poll.choice !== undefined))
  const chapter = chapters[q.scene.night]
  const review = reviewFor(q, base)
  const [lens, , other] = lenses[q.scene.tag]
  const nightly = q.deck === 'night'
  const submit = () => {
    if (poll) {
      action?.('vote', { choice })
      return
    }
    const entry = { id: q.id, choice, reason: reason.trim(), time: Date.now(), reflection: '' }
    setResult(entry)
    onSave?.(entry)
  }
  function commit() {
    if (!result) return
    const value = { ...result, reflection: reflection.trim() }
    onSave?.(value)
    setResult(value)
    setSaved(true)
  }
  function retry() {
    setResult(undefined)
    pick(-1)
    write('')
    reflect('')
    setSaved(false)
  }
  return (
    <div className="exercise">
      <div className="practiceMeta">
        <small>{stamp(q)}</small>
        {poll && (
          <small role="status">
            {reveal ? '已揭晓' : '匿名投票中'} · 已收 {poll.total} 票
          </small>
        )}
      </div>
      <div className="beforeSequence">
        {contextFor(q).map((x) => (
          <div key={x.id}>
            <Face id={x.who} size={29} />
            <b>{nick(x.who)}</b>
            <span>
              {x.sim && <small>同时　</small>}
              {x.text}
            </span>
            <Marker k={x.kind} />
          </div>
        ))}
      </div>
      <h3>{q.ask}</h3>
      <div
        className={nightly ? 'prediction' : 'prediction peopleOptions'}
        role="group"
        aria-label="预测下一步"
      >
        {q.options.map((opt, i) => (
          <button
            key={opt}
            disabled={!!locked || busy}
            aria-pressed={selected === i}
            className={reveal && q.answer === i ? 'actual' : ''}
            onClick={() => pick(i)}
          >
            {nightly ? <span className="letter">{'ABC'[i]}</span> : <Face id={ids[i]} size={26} />}
            <span>{opt}</span>
            {reveal && i === q.answer && <Check size={15} aria-label="现场记录" />}
            {poll?.counts && <small>{poll.counts[i]} 票</small>}
          </button>
        ))}
      </div>
      {!reveal && (
        <div className="practiceRespond">
          {!poll && (
            <label>
              我依据的动作和另一种可能（选填）
              <textarea
                maxLength={800}
                rows={2}
                value={reason}
                onChange={(v) => write(v.target.value)}
                placeholder="我留意到……也可能……"
              />
            </label>
          )}
          <div className="practiceMeta">
            <small>
              {poll
                ? host
                  ? '成员在「观察训练」中投票，揭晓后展示各项票数。'
                  : poll.choice !== undefined
                    ? '已投票，等待主持人揭晓。'
                    : '只发送所选选项，提交后不能改票。'
                : '提交后对照现场，记录仅存本机。'}
            </small>
            {poll && host ? (
              <button className="primary" disabled={busy} onClick={() => action?.('revealPoll')}>
                统一揭晓
              </button>
            ) : (
              <button className="primary" disabled={choice < 0 || locked || busy} onClick={submit}>
                {poll ? (locked ? '已投票' : '提交投票') : '提交并揭晓'}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      )}
      {reveal && (
        <>
          <section className="answerBlock" aria-live="polite">
            <div className="practiceMeta">
              <b>
                {selected < 0
                  ? '实际发生'
                  : selected === q.answer
                    ? '与现场一致'
                    : '现场出现了另一种回应'}
              </b>
              <button className="textbtn" onClick={() => goTo(q.next.id, 0)}>
                回到现场 · P. {range(q.next)}
                <ArrowUpRight size={13} />
              </button>
            </div>
            <p>
              <strong>
                {nick(q.next.who)}
                {q.next.to ? ' → ' + nick(q.next.to) : ''}
              </strong>
              　{q.next.text}
            </p>
            {result?.reason && <p>我的依据　{result.reason}</p>}
          </section>
          <div className="practiceReading">
            {full ? (
              <>
                <h4>{nightly ? '导读假设' : lens + '视角'}</h4>
                <p>{nightly ? chapter.interpretation : q.scene.insight}</p>
                <p>
                  <b>换个角度　</b>
                  {nightly ? chapter.alternative : other}
                </p>
              </>
            ) : (
              <p>本段尚有未读内容。读完第 {q.scene.end} 页后可查看场景解读。</p>
            )}
            {review && (
              <details>
                <summary>原书复盘 · 本轮 P. {range(review)}</summary>
                <p>{review.text}</p>
              </details>
            )}
            <button className="textbtn" onClick={() => goTo(q.next.id, 1)}>
              <BookOpen size={15} />
              查看解读与依据
              <ChevronRight size={13} />
            </button>
          </div>
          {result && (
            <div className="practiceRespond">
              <label>
                我的复盘
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={reflection}
                  onChange={(v) => {
                    reflect(v.target.value)
                    setSaved(false)
                  }}
                  onBlur={() => {
                    if (reflection.trim() !== result.reflection) commit()
                  }}
                  placeholder={
                    nightly
                      ? chapter.prompt
                      : full
                        ? prompts[q.scene.tag]
                        : '哪一个动作让你改变了原来的判断？'
                  }
                />
              </label>
              <div className="practiceMeta">
                <button className="textbtn" onClick={retry}>
                  <RotateCcw size={14} />
                  再练一次
                </button>
                <button className="secondary" onClick={commit}>
                  {saved ? '已更新复盘' : '保存复盘'}
                </button>
                {next && (
                  <button className="primary" onClick={next}>
                    下一题
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          )}
          {poll && host && (
            <div className="practiceMeta">
              <small>结果已汇总到本房间课堂报告</small>
              <button className="secondary" disabled={busy} onClick={() => action?.('endPoll')}>
                结束本题
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
