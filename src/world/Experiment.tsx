import { useEffect, useState, useRef } from 'react'
import { FlaskConical, Play, Download, ArrowLeft } from 'lucide-react'
import { api, nameOf, type Choice } from './shared'
import { Pulse, Orbit } from './Pulse'
import { setup } from './seed'
import { preset, readPreset } from './preset'
import { defaultWeights, type Weights } from './interior'
import { scenes, type Config, type Report } from './trials'
import './experiment.css'
import { Paths } from './Paths'
import { Audit } from './Audit'
const start = setup(),
  key = 'circle.37.trials'
const show = (w: Weights) => [w.space, w.echo, w.friction].join(' / ')
function last(): Report | undefined {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return undefined
  }
}
function download(r: Report) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }))
  a.download = '十二夜-实验-' + Date.now() + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export default function Experiment() {
  const [extended, extend] = useState(false)
  const [r, save] = useState(last),
    [index, select] = useState(0),
    [pulse, open] = useState(false),
    [person, pick] = useState('Z')
  const [active, apply] = useState(readPreset),
    [status, set] = useState(''),
    [error, warn] = useState(''),
    [models, list] = useState<Choice[]>([]),
    [account, login] = useState('')
  const stop = useRef<() => void>(() => {})
  const [c, change] = useState<Config>({
    cases: [0, 1],
    runs: 1,
    nights: 2,
    turns: 8,
    target: 'Z',
    seed: 37,
    budget: 0,
    model: '',
    second: '',
    review: false,
    cycles: 2,
    base: defaultWeights,
  })
  const patch = (p: Partial<Config>) => change((x) => ({ ...x, ...p }))
  useEffect(() => {
    api('status')
      .then(async (d) => {
        const a = d.accounts?.find((x) => x.enabled)
        if (a) {
          const m = (await api('models', { account: a.id })).models
          list(m)
          login(a.id)
          patch({ model: m[0]?.id || '' })
        }
      })
      .catch(() => warn('暂时无法获取模型列表，仍可使用本地模拟。'))
    return () => stop.current()
  }, [])
  function run() {
    warn('')
    set('准备实验…')
    const worker = new Worker(new URL('./trials.worker.ts', import.meta.url), { type: 'module' })
    const controller = new AbortController()
    stop.current = () => {
      worker.terminate()
      controller.abort()
      set('')
    }
    worker.onerror = () => {
      warn('实验线程中断，请刷新后重试。')
      stop.current()
    }
    worker.onmessage = async ({ data: d }) => {
      if (d.progress) return set(d.progress)
      if (d.sample) {
        try {
          const { result } = await api(
            'experiment',
            { sample: d.sample, task: d.task, model: d.model, account },
            controller.signal,
          )
          worker.postMessage({ result })
        } catch (e) {
          if (!controller.signal.aborted) worker.postMessage({ error: String(e) })
        }
        return
      }
      stop.current()
      if (d.error) return warn(d.error)
      save(d.report)
      select(0)
      pick(c.target)
      try {
        localStorage.setItem(key, JSON.stringify(d.report))
      } catch {
        warn('实验已完成，浏览器空间不足，请导出本次记录。')
      }
    }
    worker.postMessage({ start, config: { ...c, base: readPreset() || defaultWeights } })
  }
  function adopt(w?: Weights) {
    try {
      if (w && show(w) === show(defaultWeights)) w = undefined
      if (w) localStorage.setItem(preset, JSON.stringify(w))
      else localStorage.removeItem(preset)
      apply(w)
    } catch {
      warn('此浏览器无法保存偏好。')
    }
  }
  const trials = r ? [...r.trials, ...r.pair] : [],
    t = trials[index]
  const count = (
    k: 'nights' | 'turns' | 'runs' | 'cycles' | 'budget' | 'seed',
    label: string,
    items: number[],
  ) => (
    <label>
      {label}
      <select value={c[k]} onChange={(e) => patch({ [k]: +e.target.value })}>
        {items.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  )
  const opts = models.map((x) => (
    <option key={x.id} value={x.id}>
      {x.label}
    </option>
  ))
  const world = t?.w || { ...start, id: 'preview', log: [], updated: 0 }
  const labels = trials.map(
    (a, i) =>
      (i >= (r?.trials.length || 0)
        ? (i - r!.trials.length) % 2
          ? '复验 B'
          : '复验 A'
        : i >= r!.config.cases.length * r!.config.runs
          ? '混合'
          : '本地') +
      ' · ' +
      scenes[a.scenario] +
      ' #' +
      a.seed,
  )
  return (
    <div className="exShell">
      <div className="exWrap">
        <div className="exNav">
          <a href="#world=live">
            <ArrowLeft size={15} />
            团体现场
          </a>
          <span>忘忧十二夜　/　V4.7</span>
          <a href="#world=rounds&lab=49">测试轮次 ↗</a>
        </div>
        <div className="exHero">
          <div>
            <h1>自动实验室 2.0</h1>
            <p>让同一个夜晚，发生几种可能。每组从相同的四句开场出发。</p>
          </div>
          <span>
            <FlaskConical size={16} />
            现场参数　{show(active || defaultWeights)}
          </span>
        </div>
        <div className="exGrid">
          <div className="exBox">
            <fieldset disabled={!!status}>
              <h3>01　选择干预</h3>
              <div className="exChoices">
                {scenes.map((s, i) => (
                  <button
                    key={s}
                    aria-pressed={c.cases.includes(i)}
                    onClick={() =>
                      patch({
                        cases: c.cases.includes(i)
                          ? c.cases.filter((x) => x !== i)
                          : [...c.cases, i].sort(),
                        nights: i >= 4 ? Math.max(2, c.nights) : c.nights,
                      })
                    }
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="exFields">
                <label>
                  关注成员
                  <select value={c.target} onChange={(e) => patch({ target: e.target.value })}>
                    {start.people
                      .filter((p) => !p.player && p.id !== 'T')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
                {count('seed', '起点', [37, 83, 159, 306, 724])}
                {count(
                  'nights',
                  '聚会夜数',
                  c.cases.some((x) => x >= 4) ? [2, 4, 6, 12] : [1, 2, 4, 6, 12],
                )}
                {count('turns', '每夜轮数', [6, 8, 12, 16])}
                {count('runs', '重复组数', [1, 2, 3, 5])}
                {count('cycles', '迭代代数', [0, 1, 2, 3])}
              </div>
              <button onClick={() => extend(true)}>长期稳定性 · 12 / 30 / 100 夜</button>
              <h3>02　生成与评审</h3>
              {!c.model ? (
                <p>
                  本地模拟免费。<a href="#world=live">在现场登录并启用模型</a>后，可在这里选用真实
                  API。
                </p>
              ) : (
                <>
                  <div className="exFields">
                    {count('budget', '额外 API 句数', [0, 1, 2, 4, 8])}
                    <label>
                      主模型
                      <select value={c.model} onChange={(e) => patch({ model: e.target.value })}>
                        {opts}
                      </select>
                    </label>
                  </div>
                  {!!c.budget && (
                    <label>
                      关注成员模型
                      <select value={c.second} onChange={(e) => patch({ second: e.target.value })}>
                        <option value="">跟随主模型</option>
                        {opts}
                      </select>
                    </label>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={c.review}
                      onChange={(e) => patch({ review: e.target.checked })}
                    />{' '}
                    AI 评审与调参建议
                  </label>
                  <div>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!c.identify}
                        onChange={(e) => patch({ identify: e.target.checked })}
                      />{' '}
                      匿名人物辨识
                    </label>
                  </div>
                  <div>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!c.blind}
                        onChange={(e) => patch({ blind: e.target.checked })}
                      />{' '}
                      随机顺序盲评 · 参与筛选
                    </label>
                  </div>
                  <p>
                    选用 API
                    时首个场景按预算生成混合样本。编辑读取整份样本的公开记录。盲评优先比较有差异的复验组最后
                    60 条，启用时至少迭代一代。最多消耗{' '}
                    {c.budget + Number(c.review) + Number(!!c.identify) + Number(!!c.blind)}{' '}
                    次模型请求。
                  </p>
                </>
              )}
              <button className="exGo" disabled={!c.cases.length} onClick={run}>
                <Play size={15} />
                开始实验 · {c.cases.length * c.runs} 组
              </button>
            </fieldset>
            {status && (
              <div className="exBusy" role="status">
                {status}
                <button onClick={() => stop.current()}>停止</button>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
            <p>
              实验使用虚构样本，最近一批保存在本机浏览器。参数依次为争取发言、跨夜回应、第三方介入，范围
              0–6。
            </p>
            {active && <button onClick={() => adopt()}>恢复默认参数</button>}
          </div>
          <div className="exSpace">
            <div className="exTop">
              <span>{t ? labels[index] : '人物预览'}</span>
              {t && <button onClick={() => open(true)}>播放演变 ↗</button>}
            </div>
            <Orbit w={world} at={world.log.length} selected={person} pick={pick} />
            <div className="exFoot">
              {nameOf(world, person)}　·　{world.people.find((p) => p.id === person)?.need}
            </div>
          </div>
          <div className="exBox exBoard">
            <h3>03　{r ? '实验记录' : '观察窗口'}</h3>
            {!r ? (
              <>
                <h2>谁接住了谁的话？</h2>
                <p>
                  选中头像查看愿望。完成实验后，播放每一次停顿和插话，沿关系线追踪它们留下的影响。
                </p>
                <hr />
                <h3>自动筛选</h3>
                <p>
                  每代尝试两组参数。用相同起点比较，再换两个未参与筛选的起点复验。模型建议也要经过同样的检验。
                </p>
                <p>试验与复验都提分，且复验中每组重复句和失效引用都没有增加，才可以手动应用。</p>
              </>
            ) : (
              <>
                <p>
                  {r.config.nights} 夜 × {r.config.turns} 轮 · 模型请求 {r.calls} 次 ·{' '}
                  <button onClick={() => download(r)}>
                    <Download size={13} /> 导出
                  </button>
                </p>
                {r.errors.map((e, i) => (
                  <p key={i} role="alert">
                    {e}
                  </p>
                ))}
                <select
                  aria-label="实验回放"
                  value={index}
                  onChange={(e) => select(+e.target.value)}
                >
                  {labels.map((s, i) => (
                    <option key={i} value={i}>
                      {s}
                    </option>
                  ))}
                </select>
                <div className="exStats">
                  {Object.entries(t.metrics).map(([k, v]) => (
                    <div key={k}>
                      {k}
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
                <details>
                  <summary>如何读分</summary>
                  <p>
                    综合分按句子去重 25、开头变化 15、成员覆盖 20、相邻承接 12、关系覆盖
                    10、情绪平滑 8、场景变化 5、引用有效性 5
                    加权。承接按回复对象或场景标签估算，回指只查先前记录是否存在。分数用于比较本地模拟，语气和潜台词请结合原话和评审判断。
                  </p>
                </details>
                <div className="exLog" key={index}>
                  {world.log.map((e, i) => (
                    <div key={i}>
                      <b>
                        {e.kind === 'meet'
                          ? '再聚'
                          : nameOf(world, e.who) + ' → ' + nameOf(world, e.to)}
                      </b>
                      　{e.model || (e.sample ? '开场' : e.who === 'me' ? '干预' : '本地')}
                      <div>{e.body}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
        {r && (
          <div className="exBox exResults">
            <Audit report={r} world={world} />
            <h3>04　候选与复验</h3>
            <div className="exComparison">
              <table>
                <thead>
                  <tr>
                    {[
                      '实验组',
                      '综合',
                      '重复句',
                      '话题变化',
                      '分歧',
                      '修复',
                      '后续回应',
                      '安全感',
                      '焦虑',
                    ].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.trials.map((a, i) => (
                    <tr key={i} aria-selected={i === index}>
                      <td>
                        <button
                          onClick={() => {
                            select(i)
                            open(true)
                          }}
                        >
                          {labels[i]} ↗
                        </button>
                      </td>
                      {(
                        [
                          '综合',
                          '重复句',
                          '话题变化',
                          '分歧',
                          '修复',
                          '后续回应',
                          '安全感',
                          '焦虑',
                        ] as const
                      ).map((k) => (
                        <td key={k}>{a.metrics[k]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.judge && (
              <p>
                AI 编辑 · {r.judge.model} · {r.judge.score} 分　{r.judge.reason}
              </p>
            )}
            {r.tests.map((x, i) => (
              <div className="exBar" key={i}>
                <span>{x.label}</span>
                <span>{show(x.weights)}</span>
                <i>
                  <em style={{ width: x.score + '%' }} />
                </i>
                <b>{x.score}</b>
              </div>
            ))}
            {r.pair.length > 0 ? (
              <>
                <h2>
                  {r.pass ? '复验通过' : '保留原设置'}　{r.before} → {r.after}
                </h2>
                <p>
                  候选为{r.winner.label}。A 为原设置，B
                  为候选。两阶段均提分且复验各组重复句和失效引用未增加才通过。启用盲评还须候选获胜。应用只影响本浏览器接下来的现场发言。
                </p>
                {r.pass && <button onClick={() => adopt(r.winner.weights)}>应用候选参数</button>}{' '}
                <button onClick={() => adopt(r.config.base)}>还原实验前参数</button>
              </>
            ) : (
              <p>本次仅生成样本。</p>
            )}
          </div>
        )}
      </div>
      {extended && (
        <Paths
          w={{ ...start, log: [], id: 'long', updated: 0, tuning: active }}
          long
          close={() => extend(false)}
        />
      )}
      {pulse && <Pulse w={world} close={() => open(false)} />}
    </div>
  )
}

