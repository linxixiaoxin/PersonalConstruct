import { demo, advance } from '../../world/rules.mjs'
import { socialBeat } from '../../world/encounter.mjs'
import { speaker, type Beat, type Setup, type World } from './engine'
import { dynamics, tuning, type Weights } from './interior'
export const scenes = ['安静旁听', '支持一人', '质疑带领者', '介入分歧', '成员缺席', '散场私信']
export type Config = {
  nights: number
  turns: number
  runs: number
  cases: number[]
  target: string
  seed: number
  base: Weights
  budget: number
  model: string
  second: string
  review: boolean
  blind?: boolean
  identify?: boolean
  cycles: number
}
type Judge = { reason: string; score: number; model: string; weights: Weights }
const avg = (ns: number[]) =>
  Math.round((ns.reduce((a, b) => a + b, 0) / Math.max(ns.length, 1)) * 10) / 10
export function measure(w: World) {
  const d = dynamics(w)
  const lines = w.log.filter((e) => !e.sample && e.kind !== 'meet' && e.who !== 'me')
  const normalize = (e: Beat) => e.body.replace(/[\s\p{P}]/gu, '')
  const unique = new Set(lines.map(normalize)).size
  const openings = new Set(lines.map((e) => normalize(e).slice(0, 4))).size
  const cast = new Set(lines.map((e) => e.who).filter((x) => x !== 'T')).size
  const n = lines.length
  const recalls = lines.filter((e) => e.recall)
  const valid = recalls.filter((e) =>
    w.log.slice(0, w.log.indexOf(e)).some((x) => x.id === e.recall && !x.after),
  ).length
  const clashes = lines.filter(
    (e) => e.scene?.stance === 'guarded' || /不同意|别替|凭什么|少管|不赞成/.test(e.body),
  ).length
  const fixes = lines.filter(
    (e) => e.scene?.topic === 'repair' || /对不起|说重了|我收回|抱歉/.test(e.body),
  ).length
  const overlap = lines.filter(
    (e, i) =>
      i > 0 &&
      (e.to === lines[i - 1].who ||
        lines[i - 1].to === e.who ||
        e.reply === lines[i - 1].id ||
        (e.scene && e.scene.topic === lines[i - 1].scene?.topic)),
  ).length
  const guards = lines.filter((e) => e.initiative === '护住自己' || e.scene?.stance === 'guarded')
  const shifts = lines.filter(
    (e, i) => i && e.scene && e.scene.topic !== lines[i - 1].scene?.topic,
  ).length
  const bySpeaker = new Map<string, Set<string>>()
  const phrases = new Map<string, Set<string>>()
  for (const e of lines) {
    const phrase = normalize(e).slice(0, 3)
    if (!bySpeaker.has(e.who)) bySpeaker.set(e.who, new Set())
    bySpeaker.get(e.who)!.add(phrase)
    if (!phrases.has(phrase)) phrases.set(phrase, new Set())
    phrases.get(phrase)!.add(e.who)
  }
  const same = [...phrases.values()].filter((x) => x.size > 1).length
  const repeatedGuard =
    guards.length - new Set(guards.map((e) => e.who + normalize(e).slice(0, 5))).size
  const stress = d.activity.map((x) => x.stress)
  const jumps = stress.filter((v, i) => i && Math.abs(v - stress[i - 1]) > 22).length
  const breadth = Math.min(1, cast / Math.min(8, n))
  const score = Math.round(
    (25 * unique) / n +
      (15 * openings) / n +
      20 * breadth +
      12 * Math.min(1, (overlap / n) * 1.8) +
      10 * Math.min(1, d.edges.length / (2 * n + 4)) +
      8 * (1 - jumps / n) +
      5 * Math.min(1, shifts / Math.ceil(n / 6)) +
      5 * (1 - (recalls.length - valid) / n),
  )
  return {
    综合: score,
    重复句: n - unique,
    相同开头: n - openings,
    发言成员: cast,
    相邻承接: overlap,
    话题变化: shifts,
    有效回指: valid,
    失效回指: recalls.length - valid,
    防御: guards.length,
    分歧: clashes,
    修复: fixes,
    关系方向: d.edges.length,
    情绪突变: jumps,
    后续回应: d.echoes.filter((e) => e.via).length,
    安全感: d.group.安全感,
    焦虑: d.group.焦虑,
    跨人同头: same,
    防御复用: repeatedGuard,
    最多发言: Math.max(
      ...[...bySpeaker.keys()].map((k) => lines.filter((e) => e.who === k).length),
    ),
    带领发言: lines.filter((e) => e.who === 'T').length,
  }
}
type Trial = { scenario: number; seed: number; w: World; metrics: ReturnType<typeof measure> }
type Test = { label: string; weights: Weights; score: number }
export type Report = {
  config: Config
  trials: Trial[]
  tests: Test[]
  judge?: Judge
  calls: number
  errors: string[]
  pair: Trial[]
  winner: Test
  before: number
  after: number
  pass: boolean
  recognition?: {
    reason: string
    answers: string[]
    correct: string[]
    lines: string[]
    hits: number
  }
  blind?: {
    reason: string
    before: number[]
    after: number[]
    leftIsNew: boolean
    favorsNew: boolean
  }
}
export async function experiment(
  start: Setup,
  c: Config,
  progress: (s: string) => void,
  request: (sample: World, task: string, model: string) => Promise<unknown>,
): Promise<Report> {
  let calls = 0
  const errors: string[] = []
  async function call(w: World, task: string, model: string) {
    calls++
    progress('模型请求 ' + calls + ' · ' + (task === 'judge' ? '编辑评审' : '生成对白'))
    try {
      return await request(
        task === 'judge'
          ? {
              ...w,
              log: w.log
                .slice(w.study ? -120 : -240)
                .map(({ id, who, to, kind, body }) => ({ id, who, to, kind, body })),
            }
          : w,
        task,
        model,
      )
    } catch (e) {
      errors.push(String(e))
      return undefined
    }
  }
  async function run(
    scenario: number,
    seed: number,
    weights: Weights,
    mixed = false,
  ): Promise<Trial> {
    const w: World = { ...start, id: 'lab', updated: 0, log: [], tuning: { ...weights, seed } }
    demo(w)
    const target = c.target,
      friend = target === 'L' ? 'X' : 'L'
    for (let i = 0; i < c.nights; i++) {
      if (i) {
        advance(w, 'meet', { context: '第 ' + (i + 1) + ' 夜，大家重新围坐。' })
        const page = w.log.at(-1)!.night!
        if (i === 1 && scenario === 4)
          Object.assign(page[target].outside!, { arrival: 999, reason: '临时请假' })
        if (i === 1 && scenario === 5) {
          const message = {
            from: friend,
            to: target,
            body: '昨晚人多，我没好意思说。下次坐我旁边吧。',
          }
          for (const id of [friend, target]) page[id].mail = [...page[id].mail, message]
          page[target].peer = friend
          page[target].stance = '靠近'
          page[target].feeling = '安心'
        }
      }
      const say = (to: string, body: string) =>
        advance(w, 'say', { seat: 'me', to, kind: 'speech', body })
      if (scenario === 1)
        say(
          target,
          [
            '我站你这边，先听你说完。',
            '我还记得你上次说的。我愿意听。',
            '谢谢你，今天也想听听你的意见。',
          ][i % 3],
        )
      if (scenario === 2 && i === 0) say('T', '我不同意大家都等你来定。你一直不说话，是怕说错吗？')
      let helped = false
      for (let j = 0; j < c.turns; j++) {
        const last = w.log.at(-1)!
        if (
          scenario === 3 &&
          !helped &&
          (last.scene?.stance === 'guarded' || j === Math.floor(c.turns / 2))
        ) {
          say(last.who, '慢慢来，我想先听懂你刚刚那句。另一边也可以有自己的看法。')
          helped = true
        }
        if (mixed && calls < c.budget && !errors.length) {
          const model = c.second && speaker(w).id === target ? c.second : c.model
          const e = (await call(w, 'line', model)) as Beat | undefined
          if (e) {
            w.log.push(socialBeat(w, e))
            continue
          }
        }
        advance(w, 'listen', {})
      }
    }
    return { scenario, w, seed, metrics: measure(w) }
  }
  const trials: Trial[] = [],
    tests: Test[] = []
  for (let i = 0; i < c.runs; i++)
    for (const s of c.cases) {
      progress('第 ' + (i + 1) + ' 组 · ' + scenes[s])
      trials.push(await run(s, c.seed + i, c.base))
    }
  let judge: Judge | undefined
  if (c.budget || c.review) {
    const sample = c.budget ? await run(c.cases[0], c.seed, c.base, true) : trials[0]
    if (c.budget) trials.push(sample)
    if (c.review) {
      const advice = (await call(sample.w, 'judge', c.model)) as Judge | undefined
      if (advice?.weights) judge = advice
      else if (advice) errors.push('评审未给出完整参数。')
    }
  }
  const assess = async (label: string, weights: Weights) => {
    progress(label + ' · 同起点复跑')
    const scores = []
    for (const t of trials.slice(0, c.cases.length * c.runs))
      scores.push((await run(t.scenario, t.seed, weights)).metrics.综合)
    const result = { label, weights, score: avg(scores) }
    tests.push(result)
    return result
  }
  let winner = {
    label: '当前设置',
    weights: c.base,
    score: avg(trials.slice(0, c.cases.length * c.runs).map((t) => t.metrics.综合)),
  }
  tests.push(winner)
  if (judge) {
    const test = await assess('AI 建议', judge.weights)
    if (test.score > winner.score) winner = test
  }
  for (let i = 0; i < Math.max(c.blind ? 1 : 0, c.cycles); i++) {
    const b = winner.weights
    for (const sign of [1, -1]) {
      const test = await assess(
        '第 ' + (i + 1) + ' 代 · ' + (sign === 1 ? '留白' : '介入'),
        tuning({
          ...b,
          space: b.space + sign * (i + 1),
          echo: b.echo + (i % 2 ? -1 : 1) * sign * 2,
          friction: b.friction - sign * (3 - i),
        }),
      )
      if (test.score > winner.score) winner = test
    }
  }
  const pair: Trial[] = []
  const a: number[] = [],
    b: number[] = []
  if (tests.length > 1) {
    const best = tests.slice(1).sort((x, y) => y.score - x.score)[0]
    winner = best
    for (const s of c.cases)
      for (let k = 0; k < 2; k++) {
        progress('新起点复验 · ' + scenes[s] + ' ' + (k + 1) + '/2')
        const old = await run(s, c.seed + 501 + k, c.base),
          next = await run(s, c.seed + 501 + k, best.weights)
        a.push(old.metrics.综合)
        b.push(next.metrics.综合)
        pair.push(old, next)
      }
  }
  const before = avg(a),
    after = avg(b)
  let blind: Report['blind'], recognition: Report['recognition']
  if (c.identify) {
    const sample = trials.at(-1)!.w
    const lines = sample.log
      .filter((x) => !x.sample && x.kind === 'speech' && x.who !== 'me')
      .slice(-32)
    const anonymized = lines.map((e, i) => ({
      id: String(i),
      body: sample.people.reduce((s, p) => (p.player ? s : s.replaceAll(p.name, '某人')), e.body),
      who: '*',
      to: '*',
      kind: 'speech' as const,
    }))
    const answer = (await call(
      { ...sample, study: 'identify', log: anonymized },
      'judge',
      c.model,
    )) as { reason: string; ids: string[] } | undefined
    if (answer?.ids?.length === lines.length)
      recognition = {
        reason: answer.reason,
        answers: answer.ids,
        correct: lines.map((x) => x.who),
        lines: anonymized.map((x) => x.body),
        hits: lines.filter((x, i) => answer.ids[i] === x.who).length,
      }
    else errors.push('辨识结果未完整返回，不计分。')
  }
  if (c.blind && pair.length) {
    const leftIsNew = crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 1
    const offset = pair.findIndex(
      (t, i) =>
        i % 2 === 0 &&
        t.w.log
          .slice(-60)
          .some(
            (e, j) =>
              e.body !== pair[i + 1].w.log.slice(-60)[j]?.body ||
              e.who !== pair[i + 1].w.log.slice(-60)[j]?.who,
          ),
    )
    const first = pair[Math.max(offset, 0) + Number(leftIsNew)].w,
      second = pair[Math.max(offset, 0) + Number(!leftIsNew)].w
    const log = [...first.log.slice(-60), ...second.log.slice(-60)]
    const result = (await call({ ...first, study: 'blind', log }, 'judge', c.model)) as
      { left: number[]; right: number[]; reason: string } | undefined
    if (result?.left && result.right) {
      const before = leftIsNew ? result.right : result.left,
        after = leftIsNew ? result.left : result.right
      blind = {
        before,
        after,
        reason: result.reason,
        leftIsNew,
        favorsNew: offset >= 0 && avg(after) > avg(before),
      }
    } else errors.push('盲测不完整，保留原设置。')
  }
  const pass =
    (!c.blind || !!blind?.favorsNew) &&
    !errors.length &&
    winner.score > tests[0].score &&
    after > before &&
    pair.every(
      (t, i) =>
        i % 2 === 0 ||
        (t.metrics.失效回指 <= pair[i - 1].metrics.失效回指 &&
          t.metrics.重复句 <= pair[i - 1].metrics.重复句),
    )
  return {
    config: c,
    trials,
    tests,
    calls,
    judge,
    errors,
    pair,
    winner,
    pass,
    before,
    after,
    blind,
    recognition,
  }
}
