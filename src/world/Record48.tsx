import { useState } from 'react'
import season from './season48.json'
import finalRun from './season49.json'
import matched from './matched48.json'
import './record48.css'
const names: Record<string, string> = season.names
export function Record48() {
  return (
    <>
      <Run lab="49" data={finalRun} />
      <Run lab="48" data={season} />
    </>
  )
}
function Run({ lab, data }: { lab: string; data: typeof season | typeof finalRun }) {
  const guesses = data.review.flatMap((r) => r.guesses)
  function hit(side: number, id?: string) {
    const a = guesses.filter((g) => Math.floor(g.k / 16) === side && (!id || g.who === id))
    return a.length ? a.filter((g) => g.who === g.guess).length + ' / ' + a.length : '未发言'
  }
  const q = new URLSearchParams(location.hash.slice(1))
  const [i, pick] = useState(
    Math.min(data.nights.length - 1, Math.max(0, Math.trunc(Number(q.get('n')) || 1) - 1)),
  )
  const [hide, toggle] = useState(false)
  const [notes, show] = useState(false)
  const n = data.nights[i],
    r = data.review[Math.floor(i / 2)]
  return (
    <details className={'r48 run' + lab} open={q.get('lab') === lab}>
      <summary>
        {lab === '49' ? 'V4.9　新版复验' : 'V4.8　声音与分歧'} · 连续{data.nights.length}夜实测
      </summary>
      <p>
        {data.model}　
        {lab === '49'
          ? '重新开档，与 V4.7 前四夜比较。'
          : '同一存档分阶段调整，含第四夜把薄荷与通知混用的失误。'}
        每两夜一组评审。现场与散场共 {data.calls} 次请求，含{' '}
        {data.stats.reduce((a, s) => a + s.errors.length, 0)} 次未写入。原话保留。
      </p>
      {lab === '48' && (
        <details>
          <summary>
            同一情境重答　旧版 {matched.filter((x) => x.old === x.who).length}/{matched.length}
            　新版 {matched.filter((x) => x.now === x.who).length}/
            {matched.filter((x) => x.now).length}
          </summary>
          <p>
            从旧版记录中依次选出每人两句，回到各自开口前，用最后一版重新接话。两版单句混排遮名后由同一模型猜人，动作不计。以下分支不写入连续聚会。
          </p>
          {matched.map((x) => (
            <div className="voice48" key={x.index}>
              <b>{names[x.who]}</b>
              <p>
                旧 · {x.before}　<small>猜 {names[x.old]}</small>
              </p>
              <p>
                新 · {x.after}　<small>{x.now ? '猜 ' + names[x.now] : '动作'}</small>
              </p>
            </div>
          ))}
        </details>
      )}
      <details>
        <summary>
          匿名辨识　旧版 {hit(0)}　新版 {hit(1)}
        </summary>
        <p>
          将 V4.7
          与本轮相同夜次的发言混排，遮掉姓名与常用称谓，只给人物简介和单句。模型也参与生成，样本小且发言分布不同，结果只作调试参考。
        </p>
        {Object.keys(names)
          .filter((k) => k !== 'me')
          .map((k) => (
            <p key={k}>
              {names[k]}　旧 {hit(0, k)}　新 {hit(1, k)}
            </p>
          ))}
      </details>
      <details>
        <summary>交换左右顺序盲评 · 九项总分</summary>
        <p>隐去版本，保留说话者编号。每行依次为旧版 / 新版，评语中的左右按送审顺序。</p>
        {data.review.map((x, j) => (
          <div key={j}>
            <b>
              第 {j * 2 + 1}–{j * 2 + 2} 夜
            </b>
            <p>
              旧在左　{x.scores[0].join(' / ')}　{x.ab.reason}
            </p>
            <p>
              新在左　{x.scores[1].join(' / ')}　{x.ba.reason}
            </p>
          </div>
        ))}
      </details>
      <nav>
        {data.nights.map((_, j) => (
          <button
            key={j}
            aria-pressed={i === j}
            onClick={() => {
              pick(j)
              history.replaceState(null, '', '#world=rounds&lab=' + lab + '&n=' + (j + 1))
            }}
          >
            第{j + 1}夜
          </button>
        ))}
      </nav>
      <button aria-pressed={hide} onClick={() => toggle(!hide)}>
        {hide ? '揭晓人物' : '遮名试读'}
      </button>
      <button disabled={hide} aria-pressed={notes} onClick={() => show(!notes)}>
        潜台词
      </button>
      {!hide && (
        <details>
          <summary>{i ? '上次散场后的生活与日记' : '共同开场'}</summary>
          {i
            ? n.life?.map((l) => (
                <p key={l.id}>
                  <b>
                    {names[l.id]}　{l.feeling}
                  </b>
                  　{l.life}　{l.diary}
                </p>
              ))
            : data.opening.map((x, j) => (
                <p key={j}>
                  {names[x.who]}　{x.body}
                </p>
              ))}
        </details>
      )}
      {n.lines.map((e, j) => {
        const g = r.guesses.find((x) => x.k === 16 + (i % 2) * 8 + j)
        return (
          <div className="voice48" key={j}>
            <small>
              {j + 1}　
              {!hide && (
                <>
                  {names[e.who]} → {names[e.to] || '大家'}　{e.repair}　
                  {g && '模型猜 ' + names[g.guess] + (g.who === g.guess ? ' ✓' : '')}
                </>
              )}
            </small>
            <p>
              {hide
                ? e.body.replace(
                    /蓝妈妈|韩教育|曹人类|高热忱|权灵感|董英才|许不知|张孤单|带领者|[蓝韩曹高权董许张](老师|姐|哥|先生|女士)|[小老][蓝韩曹高权董许张]/g,
                    '某人',
                  )
                : e.body}
            </p>
            {!hide && notes && <small>{e.note}</small>}
          </div>
        )
      })}
    </details>
  )
}
