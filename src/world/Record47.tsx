import { useState, useEffect } from 'react'
import record from './season47.json'
import test from './blind47.json'
import { Face } from '../Views'
const notes = [
  '蓝妈妈说“可以答”，紧接着话题跳到了董英才身上。记录未兑现的回答，给当事人保留接回话头的机会。',
  '“半句”在几个人之间传来传去，归属开始混乱。增加原主和未完成事项的标记。',
  '张孤单在几轮之后说出了比较两个女儿的事，停顿有了下文。注意是谁给她留了空间。',
  '第七、八轮近乎重复同一种安慰。增加跨角色的同义回应检查。',
  '第一句把自己的想法记成了对方问过的话。可对照第四夜第四、五轮。增加按原说话者核对的检查。',
  '蓝妈妈的饭桌细节带出了新的生活线。仍有用相同开头附和的倾向。',
  '从熬夜接到删视频，再转到一盘水果，几个人各自的生活开始显露。',
  '连续几个人用名字开头，围着“先放一放”打转。限制密集点名和换人重复。',
  '开场被连续拦下四次。把短时称呼限制限定在当夜，保留跨夜逐句去重，再从原存档接着跑。',
  '同一人三次谈到女儿。谈话后半段转向被看见的尴尬，仍有连续讲相似经历的现象。',
  '助理的两处错误牵出董英才对表扬的犹豫。留意这件事在下一夜如何被重新提起。',
  '两个孩子和助理两条线在这一夜交汇。最后一夜仍有四句问话，值得继续检查追问密度。',
]
const names = record.names as Record<string, string>
export function Record47() {
  const q = new URLSearchParams(location.hash.slice(1))
  const [n, choose] = useState(Math.max(0, Math.min(11, Number(q.get('n')) - 1 || 0))),
    [inner, show] = useState(false),
    [running, play] = useState(false),
    [at, mark] = useState(0)
  const night = record.nights[n],
    stat = record.stats[n]
  function go(i: number, k = 0) {
    choose(i)
    mark(k)
    history.replaceState(null, '', '#world=rounds&lab=47&n=' + (i + 1))
  }
  useEffect(() => {
    if (running || at > 0)
      document
        .querySelector('.r47[open] .r47Line.on')
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [running, n, at])
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => {
      if (at < 7) mark(at + 1)
      else if (n < 11) go(n + 1)
      else play(false)
    }, 3500)
    return () => clearTimeout(timer)
  }, [at, running, n])
  return (
    <details
      className="r47"
      open={q.get('lab') === '47'}
      onToggle={(e) => {
        if (!e.currentTarget.open) play(false)
      }}
    >
      <summary>V4.7　连续十二夜 · 96 轮真实 API</summary>
      <p>
        {record.model}　同一存档逐夜调试，11 次散场。含重试共 {record.calls} 次请求，服务商报告{' '}
        {record.tokens.toLocaleString()} tokens。保留每次成功写入的原话。下方旧版本另行统计。
      </p>
      <details className="r47Study">
        <summary>实验室复测 · 匿名辨识与九项盲评</summary>
        <p>
          独立的两夜本地模拟，用 {test.review.model}{' '}
          评审。与下方十二夜实测分开计数。角色名遮盖后猜中 {test.hits} / {test.total} 句。
          {test.reason}
        </p>
        <details>
          <summary>编辑评分 {test.review.score} · 展开样本</summary>
          <p>{test.review.reason}</p>
          {test.base.map(([id, line], i) => (
            <p key={i}>
              {names[id] || '再聚'}　{line}
            </p>
          ))}
        </details>
        <p>以下两组来自相同复验起点，模型看不到版本和参数。可以先读，再揭晓。</p>
        <div className="raCompare">
          <b>左稿</b>
          <b>右稿</b>
        </div>
        {test.a.map((a, i) => (
          <div className="raCompare" key={i}>
            {(test.blind.leftIsNew ? [test.b[i], a] : [a, test.b[i]]).map(([id, line], k) => (
              <div key={k}>
                <small>{names[id] || '再聚'}</small>
                <br />
                {line}
              </div>
            ))}
          </div>
        ))}
        <details>
          <summary>揭晓结果</summary>
          <p>
            候选在{test.blind.leftIsNew ? '左' : '右'}。原设置{' '}
            {test.blind.before.reduce((a, b) => a + b)}，候选{' '}
            {test.blind.after.reduce((a, b) => a + b)}。保留原设置。
          </p>
          <p>{test.blind.reason}</p>
          {[
            '自然度',
            '人物辨识',
            '潜台词与防御',
            '转场',
            '关系',
            '记忆归属',
            '群体涌现',
            '成长',
            '去模板',
          ].map((x, i) => (
            <p key={x}>
              {x}　{test.blind.before[i]} → {test.blind.after[i]}
            </p>
          ))}
        </details>
      </details>
      <div className="r47Grid">
        {record.nights.map((_, i) => (
          <button key={i} aria-pressed={i === n} onClick={() => go(i)}>
            第 {i + 1} 夜
          </button>
        ))}
      </div>
      <div className="r47Bar">
        <button
          onClick={() => {
            if (n === 11 && at === 7) go(0)
            play(!running)
          }}
        >
          {running ? '暂停' : '连续播放'}
        </button>
        <button aria-pressed={inner} onClick={() => show(!inner)}>
          潜台词
        </button>
        <a href="#world=experiment">自动实验室 ↗</a>
      </div>
      <p>
        {stat.speakers} 人发言 · {stat.questions} 句问话 · {stat.calls} 次请求
      </p>
      <div className="r47Note">观察手记　{notes[n]}</div>
      {stat.errors.length > 0 && (
        <details>
          <summary>拦截和重试 · {stat.errors.length}</summary>
          {stat.errors.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </details>
      )}
      {n === 0 ? (
        <details>
          <summary>固定开场 · 4 句</summary>
          {record.opening.map((x, i) => (
            <p key={i}>
              {names[x.who]}　{x.body}
            </p>
          ))}
        </details>
      ) : (
        <details>
          <summary>上次散场 · 日记、生活与私聊</summary>
          {night.life?.map((x) => (
            <div key={x.id}>
              <b>
                {names[x.id]} · {x.feeling} · 对{names[x.peer]}
                {x.stance}
              </b>
              <p>
                {x.life}
                <br />
                {x.diary}
              </p>
              {x.mail.map((m) => (
                <p key={m.to}>
                  私信给{names[m.to]}　{m.body}
                </p>
              ))}
            </div>
          ))}
        </details>
      )}
      {night.lines.map((x, i) => (
        <div key={i} className={'r47Line ' + (i === at ? 'on' : '')} onClick={() => mark(i)}>
          <Face id={x.who} size={38} />
          <div>
            <small>
              {n * 8 + i + 1}　{names[x.who]} → {names[x.to] || '全组'}　
              {x.kind === 'speech' ? '' : x.kind === 'gesture' ? '动作' : '停顿'}
            </small>
            <p>{x.body}</p>
            {x.flag && <small>归属待核对 · 可能把自己的话记成了对方的话</small>}
            {inner && (
              <blockquote>
                {x.affect}　{x.note}
              </blockquote>
            )}
            {x.ref > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  go(Math.floor((x.ref - 1) / 8), (x.ref - 1) % 8)
                }}
              >
                回看第 {x.ref} 句
              </button>
            )}
          </div>
        </div>
      ))}
      <div className="r47Bar">
        <button disabled={!n} onClick={() => go(n - 1)}>
          上一夜
        </button>
        <button disabled={n === 11} onClick={() => go(n + 1)}>
          下一夜
        </button>
      </div>
    </details>
  )
}
