import { useState } from 'react'
import { ArrowLeft, ArrowRight, Vote } from 'lucide-react'
import { Face } from '../Views'
import { read, save } from '../model'
import { ballot, orders } from './voteRules'
import type { VoteMode } from './voteRules'
import { libraryLink, stageLink } from './catalog'
import { Print } from './Print'
import { findStory } from './stories'

const modes = Object.keys(orders) as VoteMode[]
const text = (v: boolean) => (v ? '照常办' : '改期')
type Trial = { own: boolean; chance: number; weight: number; mode: VoteMode; guess: number }
export const voteLink = '#world=cases&story=vote'
export function InviteVote() {
  return (
    <a href={voteLink} className="voteLink">
      <span>
        <Vote size={22} />
      </span>
      <div>
        <small>规则实验 · 七张票</small>
        <b>如果负责人最后开口，大家还会这样选吗？</b>
      </div>
      <ArrowRight size={17} />
    </a>
  )
}
export function Ballot() {
  const [original, seal] = useState<Trial | null>(() => read('firstVote', null))
  const [mode, order] = useState<VoteMode>(original?.mode || 'open')
  const [chance, move] = useState(original?.chance ?? 6),
    [weight, set] = useState(original?.weight ?? 2)
  const [own, vote] = useState(original?.own ?? false),
    [guess, predict] = useState(original?.guess ?? 4)
  const [focus, select] = useState('H')
  const state = ballot(own, mode, chance, weight)
  const observed = state.rows.find((x) => x.id === focus)!
  const baseline = original && ballot(original.own, original.mode, original.chance, original.weight)
  const different = state.rows.filter(
    (r) => baseline?.rows.find((x) => x.id === r.id)?.publicVote !== r.publicVote,
  )
  return (
    <div className="labPage">
      <div className="labTrail">
        <a href={stageLink()}>
          <ArrowLeft size={15} />
          全部案例
        </a>
        <small>原创规则实验　/　七张票</small>
      </div>
      <div className="labStage">
        <section className="labBlock">
          <small>社区活动 · 主持人手记</small>
          <h1>谁先说，有区别吗？</h1>
          <p>
            活动场地还没布置好，宣传已经发出。七个筹备人每人一票，四票就能照常举办。你是其中的召集人。
          </p>
          <div className="labPredict">
            <h3>你的票</h3>
            <div className="labActions">
              {[false, true].map((o) => (
                <button
                  aria-pressed={own === o}
                  key={String(o)}
                  disabled={!!original}
                  onClick={() => vote(o)}
                >
                  {text(o)}
                </button>
              ))}
            </div>
            <h3>怎样表态</h3>
            <div className="labActions">
              {modes.map((t) => (
                <button key={t} onClick={() => order(t)} aria-pressed={mode === t}>
                  {orders[t]}
                </button>
              ))}
            </div>
            <label>
              你第 {chance + 1} 个说
              <input
                aria-label="我的发言顺序"
                type="range"
                min="0"
                max="6"
                disabled={mode === 'blind'}
                value={chance}
                onChange={(e) => move(+e.target.value)}
              />
            </label>
            <label>
              负责人发言的影响权重 × {weight}
              <input
                aria-label="负责人影响权重"
                type="range"
                min="1"
                max="3"
                disabled={mode === 'blind'}
                value={weight}
                onChange={(e) => set(+e.target.value)}
              />
            </label>
            <small>
              先后指负责人相对其他五位成员的位置，你可以插在任意位置。影响权重只改变后面的人受到的压力，计票时仍然每人一票。
            </small>
            {!original ? (
              <>
                <label>
                  你猜有 {guess} 票支持照常办
                  <input
                    aria-label="预判照常办票数"
                    type="range"
                    min="0"
                    max="7"
                    value={guess}
                    onChange={(e) => predict(+e.target.value)}
                  />
                </label>
                <button
                  className="cwPrimary"
                  onClick={() => {
                    const v = { own, chance, mode, weight, guess }
                    seal(v)
                    save('firstVote', v)
                    if (matchMedia('(max-width:760px)').matches)
                      requestAnimationFrame(() =>
                        document.querySelector('.voteResult')?.scrollIntoView(),
                      )
                  }}
                >
                  封存并开票
                </button>
              </>
            ) : (
              <p>首轮你选「{text(own)}」。改变上方规则，七个人原本的想法都保持不变。</p>
            )}
          </div>
          <details className="labRefs">
            <summary>查看规则和局限</summary>
            <p>
              公开说话时，从零开始。每位前面的人支持照常办就加一，支持改期就减一。负责人的这一步改用所选权重。轮到某人时，如果相反方向的净影响达到个人阈值，就在本轮跟随多数，否则保留原意。你始终按自己的意愿投票。同时写票时，看不见他人选择，都按初衷投。
            </p>
            <p>
              本局特意安排两位坚定的支持者和四位对改期有不同坚持程度的成员。这是可质疑的虚构假设，现实中的人也可能因新证据改主意。
              <a href="https://pubmed.ncbi.nlm.nih.gov/13286010/" target="_blank" rel="noreferrer">
                理论参考 · Deutsch 与 Gerard（1955）↗
              </a>
            </p>
          </details>
        </section>
        <section className="labBlock voteResult" aria-live="polite">
          {!original ? (
            <>
              <Print c={findStory('board')!} />
              <p>先预测会有几票赞成，再打开所有人的私人意向。你能只改发言次序，就让结果反转吗？</p>
            </>
          ) : (
            <>
              <small>
                第一轮 · {orders[original.mode]} · 你猜 {original.guess} 票，开出 {baseline!.yes} 票
              </small>
              <h2>
                现在 {state.yes} 票照常办，{7 - state.yes} 票改期
              </h2>
              <p>
                私下支持照常办的有 {state.initial} 人。当前规则下，{state.changes.length}{' '}
                人公开表达了与原意不同的选择。
              </p>
              <div className="votes">
                <div>
                  <span>顺序</span>
                  <b>成员</b>
                  <b>私人意向</b>
                  <b>实际投票</b>
                </div>
                {state.rows.map((r) => (
                  <button
                    key={r.id}
                    aria-label={'查看' + r.name + '的票'}
                    aria-pressed={r.id === focus}
                    onClick={() => select(r.id)}
                  >
                    <span>{mode === 'blind' ? '·' : r.sequence}</span>
                    <b>
                      {r.id !== 'me' && <Face id={r.id} size={27} />}
                      {r.name}
                    </b>
                    <i>{text(r.yes)}</i>
                    <i className={r.changed ? 'changed' : ''}>
                      {text(r.publicVote)}
                      {r.changed ? ' *' : ''}
                    </i>
                  </button>
                ))}
              </div>
              <div className="labSecret">
                <b>
                  {observed.name}　·　{observed.role}
                </b>
                <p>{observed.reason}</p>
                {observed.id === 'me'
                  ? '你的票始终按本人选择计入。'
                  : mode === 'blind'
                    ? '同时写票，看不到先前的票。'
                    : '轮到此人之前，净影响为 ' +
                      (observed.before > 0 ? '+' : '') +
                      observed.before +
                      '，改变表态的阈值为 ' +
                      observed.resist +
                      '。' +
                      (observed.changed
                        ? '相反意见的压力达到阈值，因此跟随。'
                        : '保留原本的意见。')}
              </div>
              <h3>与第一轮相比</h3>
              <p>
                {different.length
                  ? different.map((r) => r.name).join('、') + ' 的票变了。'
                  : '没有人改变投票。'}
                {state.yes >= 4 !== baseline!.yes >= 4
                  ? '集体决定发生了反转。'
                  : '集体决定保持不变。'}
              </p>
              <p>一张公开票可能同时携带对方案的判断和对同伴反应的预期。只看唱票，分不清两者。</p>
              <div className="labActions">
                <a className="labLink" href={libraryLink('ignorance')}>
                  理解多元无知 <ArrowRight size={13} />
                </a>
                <a className="labLink" href={stageLink('parade')}>
                  在展览验收里试试 <ArrowRight size={13} />
                </a>
                <button
                  className="cwPill"
                  onClick={() => {
                    seal(null)
                    save('firstVote', null)
                  }}
                >
                  重置首轮
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
