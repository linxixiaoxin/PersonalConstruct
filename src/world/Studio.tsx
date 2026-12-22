import { useState } from 'react'
import { Face } from '../Views'
import { names } from '../model'
import { cast } from './afterHours'

type Option = { label: string; actor: string; line: string; next: number }
type Scene = { actor: string; opening: string; options: Option[] }
type Script = { title: string; scenes: Scene[] }
const sample = (): Scene => ({
  actor: 'H',
  opening: '今天可以由我先说吗？',
  options: [
    { label: '把话筒递过去', actor: 'H', line: '我准备了很久，可现在有点紧张。', next: 0 },
    { label: '先听听大家的意见', actor: 'X', line: '我也举了手，差点以为没人看到。', next: 0 },
    { label: '安静地点点头', actor: 'Z', line: '我们都在听。', next: 0 },
  ],
})
const key = 'twelve-studio-v1'
function valid(s: Script) {
  const str = (v: unknown, n: number) => typeof v === 'string' && v.length <= n
  return (
    s &&
    str(s.title, 40) &&
    Array.isArray(s.scenes) &&
    s.scenes.length > 0 &&
    s.scenes.length <= 12 &&
    s.scenes.every(
      (x, i) =>
        x &&
        cast.includes(x.actor) &&
        str(x.opening, 240) &&
        Array.isArray(x.options) &&
        x.options.length === 3 &&
        x.options.every(
          (o: Option) =>
            o &&
            str(o.label, 60) &&
            cast.includes(o.actor) &&
            str(o.line, 240) &&
            Number.isInteger(o.next) &&
            (o.next === 0 || (o.next > i + 1 && o.next <= s.scenes.length)),
        ),
    )
  )
}
function load(): Script[] {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    if (Array.isArray(data) && data.length && data.every(valid)) return data
  } catch {}
  return [{ title: '话筒传到谁手上', scenes: [sample()] }]
}
export function Studio() {
  const [all, set] = useState(load),
    [index, switchTo] = useState(0),
    [at, seek] = useState(0),
    [playing, play] = useState(false),
    [choice, choose] = useState(-1),
    [msg, alert] = useState(''),
    [saved, status] = useState(true)
  const s = all[index],
    scene = s.scenes[at],
    result = scene.options[choice]
  const reachable = new Set([1])
  for (const [i, x] of s.scenes.entries())
    if (reachable.has(i + 1)) for (const o of x.options) if (o.next) reachable.add(o.next)
  function store(next: Script[]) {
    set(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      status(true)
    } catch {
      status(false)
    }
  }
  function edit(change: (draft: Script) => void) {
    const draft = structuredClone(s)
    change(draft)
    store(all.map((item, i) => (i === index ? draft : item)))
    alert('')
  }
  function go(n: number) {
    seek(n)
    choose(-1)
    window.scrollTo(0, 0)
  }
  function add(item: Script) {
    store([...all, item])
    switchTo(all.length)
    go(0)
    alert('')
  }
  function start() {
    if (
      !s.title.trim() ||
      s.scenes.some(
        (x) => !x.opening.trim() || x.options.some((o) => !o.label.trim() || !o.line.trim()),
      )
    )
      return alert('请写完标题、开场和每条回应。')
    if (reachable.size !== s.scenes.length)
      return alert(
        '第 ' +
          (s.scenes.findIndex((_, i) => !reachable.has(i + 1)) + 1) +
          ' 幕没有入口，请先设置上一幕的去向。',
      )
    alert('')
    play(true)
    go(0)
  }
  function exportDraft() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }),
    )
    a.download = (s.title || '剧本') + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const actor = (id: string, change: (value: string) => void) => (
    <label>
      发言人
      <select value={id} onChange={(e) => change(e.target.value)}>
        {cast.map((k) => (
          <option key={k} value={k}>
            {names[k]}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <main className="cw tn">
      <header>
        <a href="#world=story">← 故事模式</a>
        <strong>剧本工坊</strong>
        <button
          onClick={() => {
            if (playing) {
              play(false)
              choose(-1)
            } else start()
          }}
        >
          {playing ? '返回编辑' : '试玩剧本'}
        </button>
      </header>
      <div className="tnWrap tnStudio">
        {msg && <p role="alert">{msg}</p>}
        {playing ? (
          <section className="tnPaper">
            <small>
              {s.title}　/　第 {at + 1} 幕
            </small>
            <div className="tnObserve">
              <div>
                <Face id={scene.actor} size={52} />
                <div>
                  {names[scene.actor]}
                  <h2>{scene.opening}</h2>
                </div>
              </div>
            </div>
            {scene.options.map((o, i) => (
              <button
                key={i}
                className="tnChoice"
                aria-pressed={choice === i}
                onClick={() => choose(i)}
              >
                {o.label}
              </button>
            ))}
            {result && (
              <div aria-live="polite">
                <div className="tnObserve">
                  <div>
                    <Face id={result.actor} size={42} />
                    <div>
                      {names[result.actor]}
                      <p>{result.line}</p>
                    </div>
                  </div>
                </div>
                <button className="tnNext" onClick={() => go(result.next ? result.next - 1 : 0)}>
                  {result.next ? '进入第 ' + result.next + ' 幕' : '终幕 · 再玩一次'}
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="tnPaper">
            <small>{saved ? '本机草稿 · 编辑时自动保存' : '浏览器未能保存，请导出备份'}</small>
            <div className="tnTabs">
              <select
                aria-label="草稿"
                value={index}
                onChange={(e) => {
                  switchTo(+e.target.value)
                  go(0)
                  alert('')
                }}
              >
                {all.map((item, i) => (
                  <option value={i} key={i}>
                    {item.title || '未命名'}
                  </option>
                ))}
              </select>
              <button
                onClick={() => add({ title: '新剧本 ' + (all.length + 1), scenes: [sample()] })}
              >
                新建
              </button>
              <button onClick={exportDraft}>导出</button>
              <label>
                导入 JSON
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (!file) return
                    try {
                      if (file.size > 100000) throw Error()
                      const item = JSON.parse(await file.text())
                      if (!valid(item)) throw Error()
                      add(item)
                    } catch {
                      alert('无法导入，请选择工坊导出的有效剧本。')
                    }
                  }}
                />
              </label>
            </div>
            <label>
              剧本名
              <input
                value={s.title}
                maxLength={40}
                onChange={(e) => edit((d) => (d.title = e.target.value))}
              />
            </label>
            <div className="tnTabs">
              {s.scenes.map((_, i) => (
                <button key={i} aria-pressed={i === at} onClick={() => go(i)}>
                  第 {i + 1} 幕
                </button>
              ))}
              {s.scenes.length < 12 && (
                <button
                  onClick={() => {
                    edit((d) => d.scenes.push(sample()))
                    go(s.scenes.length)
                  }}
                >
                  ＋ 添加一幕
                </button>
              )}
            </div>
            <p>每个选项可以通向后续一幕，或在此结束。新增场景后，记得为它设置入口。</p>
            {actor(scene.actor, (v) => edit((d) => (d.scenes[at].actor = v)))}
            <label>
              开场白
              <textarea
                value={scene.opening}
                maxLength={240}
                onChange={(e) => edit((d) => (d.scenes[at].opening = e.target.value))}
              />
            </label>
            {scene.options.map((o, i) => (
              <fieldset key={i}>
                <legend>分支 {i + 1}</legend>
                <label>
                  玩家选择
                  <input
                    value={o.label}
                    maxLength={60}
                    onChange={(e) => edit((d) => (d.scenes[at].options[i].label = e.target.value))}
                  />
                </label>
                {actor(o.actor, (v) => edit((d) => (d.scenes[at].options[i].actor = v)))}
                <label>
                  人物回应
                  <textarea
                    value={o.line}
                    maxLength={240}
                    onChange={(e) => edit((d) => (d.scenes[at].options[i].line = e.target.value))}
                  />
                </label>
                <label>
                  接下来
                  <select
                    value={o.next}
                    onChange={(e) => edit((d) => (d.scenes[at].options[i].next = +e.target.value))}
                  >
                    <option value={0}>结束</option>
                    {s.scenes.map(
                      (_, j) =>
                        j > at && (
                          <option value={j + 1} key={j}>
                            第 {j + 1} 幕
                          </option>
                        ),
                    )}
                  </select>
                </label>
              </fieldset>
            ))}
            <button className="tnNext" onClick={start}>
              从第一幕试玩
            </button>
          </section>
        )}
      </div>
    </main>
  )
}
