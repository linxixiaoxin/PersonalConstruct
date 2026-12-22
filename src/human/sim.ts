import { stories, type Method, type WorldKey, type Story, type Option } from './stories.ts'

export const wishes = [
  [
    '同行者',
    '跟一个人走得足够近，听见心里话。',
    '那条只发给你的消息',
    '你们开始互相分享那些没什么大不了的小事。',
  ],
  [
    '观察者',
    '每一件传闻都找本人核实。',
    '拼好的底片',
    '你知道了每件事最初的模样，也记住了谁替它添过一句话。',
  ],
  [
    '调停者',
    '让每场风波都平息，至少撮合一次和解。',
    '重新并起的桌子',
    '有两个人重新坐到了一起。他们都还记得你留的空位。',
  ],
  [
    '发起者',
    '至少三次主动提议，让过半同伴尊重你的判断。',
    '接过钥匙的人',
    '有人问你，下次能不能带上一个新朋友。',
  ],
  [
    '守密人',
    '让每条私语都止于约定，不公开任何原话。',
    '锁好的抽屉',
    '后来还有人找你说话。你知道哪些事只属于那一晚。',
  ],
  [
    '局外人',
    '每次散场都独自离开，看看谁会主动靠近。',
    '窗边的座位',
    '少了那些匆忙的告别，你听见了散场后自己的脚步。',
  ],
  ['自由探索', '不用完成任务，按自己的心意选择。', '自己的步调', '你把那些想记住的名字一一写下来。'],
]
export const methods: Record<Method, string> = {
  listen: '倾听',
  lead: '提议',
  expose: '追问',
  wait: '留白',
}
export type Turn = { seat?: number; pick?: number; actions: string[]; closed?: boolean; wish?: number }
export type Run = { world: WorldKey; role: number; wish: number; turns: Turn[] }
export const fresh = (world: WorldKey, role = -1, wish = 0): Run => ({
  world,
  role,
  wish,
  turns: [{ actions: [] }],
})
export const blankTurn = (): Turn => ({ actions: [] })
export const complete = (r: Run) =>
  r.turns.length === stories[r.world].chapters.length && !!r.turns.at(-1)?.closed
export const current = (r: Run) => r.turns.at(-1)!
export function change(r: Run, patch: Partial<Turn>): Run {
  return { ...r, turns: [...r.turns.slice(0, -1), { ...current(r), ...patch }] }
}
export function fork(r: Run, at: number): Run {
  const turns = r.turns.slice(0, at)
  return { ...r, turns: [...turns, { actions: [], wish: r.turns[at].wish }] }
}

type Tie = {
  trust: number
  near: number
  respect: number
  ease: number
  visits: number
  confided: boolean
  invited: boolean
}
export type News = {
  heard: Map<number, number>
  path: string[]
  status: 'active' | 'held' | 'told' | 'leaked'
  verified: boolean
  seen: number
  source: number
}
export type Activity = { id: string; title: string; detail: string; person?: number }
export type Result = { title: string; line: string; who?: number }
type Moment = {
  choices: Option[]
  pick?: number
  night: number
  arrival: string[]
  reply?: Result
  actions: Result[]
  public: string[]
  hidden: { who: number[]; line: string }[]
  pair: number[]
  method?: Method
}
const bound = (v: number) => Math.max(-5, Math.min(8, v))
const emptyTie = (): Tie => ({
  trust: 0,
  near: 0,
  respect: 0,
  ease: 0,
  visits: 0,
  confided: false,
  invited: false,
})
export const mood = (t: Tie) =>
  t.ease <= -2
    ? '有些戒备'
    : t.trust >= 3 && t.near >= 3
      ? '愿意交心'
      : t.respect >= 3
        ? '认真听你说'
        : t.near > 0
          ? '朝你靠了靠'
          : t.trust < 0
            ? '欲言又止'
            : '在听'
function initial(story: Story, role: number) {
  const others = story.cast.map((_, i) => i).filter((i) => i !== role)
  return {
    story,
    others,
    role,
    ties: story.cast.map(emptyTie),
    bonds: story.cast.map(() => story.cast.map(() => 0)),
    news: story.threads.map(([, owner]): News => ({
      heard: new Map([[owner, 0]]),
      path: [],
      status: 'active',
      verified: false,
      seen: -1,
      source: -1,
    })),
    timeline: [] as Moment[],
    wish: 0,
    leads: 0,
    repairs: 0,
    effort: 0,
    quiet: 0,
    cohesion: 0,
    methods: { lead: 0, listen: 0, wait: 0, expose: 0 },
    options: [] as Activity[],
    prompt: '',
    witness: '',
    topic: 0,
  }
}
export type State = ReturnType<typeof initial>
const latest = (s: State) => s.timeline.at(-1)!
function adjust(t: Tie, trust = 0, near = 0, respect = 0, ease = 0) {
  t.trust = bound(t.trust + trust)
  t.near = bound(t.near + near)
  t.respect = bound(t.respect + respect)
  t.ease = bound(t.ease + ease)
}
function link(s: State, a: number, b: number, v: number) {
  s.bonds[a][b] = s.bonds[b][a] = bound(s.bonds[a][b] + v)
}
function note(s: State, i: number, who: number[], line: string) {
  const text = '第' + latest(s).night + '夜 · ' + line
  s.news[i].path.push(text)
  latest(s).hidden.push({ who, line })
}
export function words(s: State, i: number, level: number) {
  return s.story.threads[i][3 + level] as string
}
function learn(s: State, i: number, from: number) {
  const n = s.news[i]
  const level = n.heard.get(from)!
  if (n.seen < 0 || level < n.seen) {
    n.seen = level
    n.source = from
  }
  if (level === 0) n.verified = true
  return words(s, i, level)
}
function begin(s: State, t: Turn, idx: number) {
  const {
    story: { cast, threads, chapters },
    timeline,
    role,
  } = s
  const m: Moment = {
    night: idx + 1,
    arrival: [],
    actions: [],
    public: [],
    hidden: [],
    pair: [],
    choices: [...chapters[idx][4]],
    pick: t.pick,
  }
  timeline.push(m)
  s.options = []
  s.witness = ''
  s.prompt = ''
  if (t.wish !== undefined) s.wish = t.wish
  if (idx >= 2) {
    const prev = timeline[idx - 2]
    const echo = prev.choices[prev.pick!][4]
    if (echo) m.arrival.push('第' + (idx - 1) + '夜之后，' + echo)
    const a = prev.reply?.who
    if (a !== undefined && a !== role && role !== -2) {
      const welcomed = cast[a].likes === prev.method
      const stung = cast[a].hates === prev.method
      if (welcomed || stung) {
        const repaired = stung && s.ties[a].visits > 0
        adjust(s.ties[a], welcomed || repaired ? 1 : -1, 0, 0, stung && !repaired ? -1 : 1)
        m.arrival.push(
          cast[a].name +
            (welcomed
              ? '把身边的座位留了出来。'
              : repaired
                ? '挥了挥手。那次私下的交谈，似乎解开了一个结。'
                : '看见你走来，合上了随身的本子。'),
        )
      }
    }
  }
  const newThread = threads.findIndex(([start]) => start === m.night)
  if (newThread >= 0) {
    s.topic = newThread
    if (threads[newThread][1] === role) learn(s, newThread, role)
  }
  const i = s.topic,
    n = s.news[i],
    [start, owner, title] = threads[i]
  if (m.night > start) {
    if (n.status === 'held') s.prompt = title + '的事，大家守住了约定，没人再问。'
    else if (n.status === 'told' || n.status === 'leaked')
      s.prompt =
        (n.status === 'leaked' ? '群里还挂着未经同意转出的原话' : '当事人点头后，大家一起读到了原话') +
        '。“' +
        words(s, i, 0) +
        '”'
    else if (n.heard.size >= 3) {
      s.prompt = '桌边有人低声问，“' + words(s, i, 2).replace(/。$/, '') + '，是真的吗？”'
      if (n.seen < 0) {
        n.seen = 2
        n.source = -1
      }
      adjust(s.ties[owner], 0, 0, 0, -1)
    } else if (n.heard.size > 1)
      s.prompt = '有人提起「' + title + '」，' + cast[owner].name + '突然停了下来。'
  }
  if (t.seat !== undefined && t.seat >= 0) {
    const a = t.seat
    adjust(s.ties[a], 0, 1)
    if (n.heard.has(a) && n.status === 'active' && a !== owner) {
      s.witness = cast[a].name + '压低了声音，“' + learn(s, i, a) + '”'
    } else s.witness = cast[a].name + '让出半张凳子。' + cast[a].habit
  }
  if (role === -2) return
  // Keep these on the moment itself. Discoveries later in the evening cannot
  // retroactively unlock a different choice during a replay.
  if (m.night === start + 1 && n.verified) {
    if (n.status === 'leaked')
      m.choices.push([
        '承认自己不该转出「' + title + '」，当面道歉。',
        'listen',
        owner,
        '我希望你也去跟收到消息的人说一声。',
        '群聊里有人主动撤回了截图。',
      ])
    else if (n.status === 'held')
      m.choices.push([
        '守住「' + title + '」的约定，把话题接过来。',
        'wait',
        owner,
        '谢谢。剩下的让我自己决定。',
        '当晚那个被岔开的话题，后来再没有人追问。',
      ])
    else if (n.status === 'told')
      m.choices.push([
        '把大家的问题写下来，交给' + cast[owner].name + '挑。',
        'lead',
        owner,
        '这次没有人抢着替我回答了。',
        '纸上的问题被一个个折成了小船。',
      ])
    else
      m.choices.push([
        '「我听过另一种说法。能不能先别猜？」',
        'listen',
        owner,
        '好。能不能让我自己找个时候讲？',
        '等到最后一个人出门，桌上才多了一张署名的说明。',
      ])
  }
  if (idx < chapters.length - 1 && m.night === start + 2 && n.status === 'active' && n.seen > 0)
    m.choices.push([
      '追溯「' + title + '」的来处，请本人核对。',
      'expose',
      owner,
      words(s, i, 0),
      '有人把经手过的消息抄了下来，对着原话逐字订正。',
    ])
  if (idx < chapters.length - 1) {
    const ally = s.others.find((a) => a === t.seat && s.ties[a].confided)
    if (ally !== undefined) {
      const friend = cast[ally]
      m.choices.push([
        '按上次的默契，给' + friend.name + '递个眼色。',
        friend.likes,
        ally,
        '那我来试试。我一直想' + friend.wish + '。',
        friend.name + '在群里发来一张两个人才看得懂的照片。',
      ])
    }
    if (role >= 0 && idx === 0) {
      const p = cast[role],
        listener = s.others.find((a) => cast[a].hates !== p.likes)!
      m.choices.push([
        '说出自己的来意，“我希望' + p.wish + '。”',
        p.likes,
        listener,
        '那我帮你记着。散场后找我吧。',
        cast[listener].name + '还记得你第一晚说起的心愿。',
      ])
    }
  }
}
function respond(s: State, pick: number) {
  const m = latest(s),
    { cast, chapters, threads } = s.story
  const [, focus] = chapters[m.night - 1]
  const [, method, actor, line] = m.choices[pick]
  m.method = method
  s.methods[method]++
  if (method === 'lead') s.leads++
  if (method === 'wait') s.quiet++
  const watched = s.role === -2
  for (const i of s.others) {
    const p = cast[i],
      hit = p.likes === method ? 1 : p.hates === method ? -1 : 0
    const direct = focus === i || i === actor
    if (!watched) {
      if (direct)
        adjust(
          s.ties[i],
          hit,
          method === 'listen' ? 1 : 0,
          hit === 1 || method === 'lead' ? 1 : hit,
          hit,
        )
      else if (hit !== 0) adjust(s.ties[i], 0, 0, hit, hit)
    }
  }
  if (actor !== focus && ![actor, focus].includes(s.role))
    link(s, actor, focus, cast[focus].hates === method ? -1 : 1)
  s.cohesion += cast[focus].likes === method ? 1 : cast[focus].hates === method ? -1 : 0
  m.reply = { title: cast[actor].name, line, who: actor }
  // Public reactions depend on who actually heard the story.
  const i = s.topic,
    n = s.news[i],
    [start, owner] = threads[i]
  if (pick >= 3) {
    s.cohesion++
    if (actor !== s.role) adjust(s.ties[actor], 1, 1, 0, 1)
    if (actor === owner && method === 'expose' && line === words(s, i, 0)) {
      learn(s, i, owner)
      n.status = 'told'
      cast.forEach((_, j) => n.heard.set(j, 0))
      note(s, i, [owner], cast[owner].name + '亲自澄清了传闻。')
    } else if (actor === owner && n.status === 'leaked' && method === 'listen') {
      note(s, i, [owner], '当众道歉，已经公开的事仍然收不回来。')
    }
  } else if (m.night > start && n.status === 'active' && method === 'expose' && n.heard.size > 1) {
    const last = [...n.heard.keys()].at(-1)!
    m.public.push(cast[last].name + '接了一句，“我听到的是，' + learn(s, i, last) + '”')
  } else if (m.night > start && n.status === 'held' && method === 'wait') {
    m.public.push(cast[owner].name + '悄悄松开了握紧的手。')
    if (!watched) adjust(s.ties[owner], 1, 0, 0, 1)
  }
}
function availability(s: State, t: Turn) {
  const {
    story: { cast, chapters, threads },
    others,
    ties,
    news,
  } = s
  const m = latest(s)
  const focus = chapters[m.night - 1][1]
  const received = others.find((i) => ties[i].invited)
  const targets = [
    ...new Set([
      received,
      t.seat,
      threads[s.topic][1],
      focus,
      m.reply?.who,
      ...others.slice((m.night * 2) % others.length),
      ...others,
    ]),
  ]
    .filter((a): a is number => a !== undefined && others.includes(a))
    .slice(0, 4)
  const list: Activity[] = targets.map((a) => ({
    id: 'visit' + a,
    title: (ties[a].invited ? '赴约 · ' : '去找') + cast[a].name,
    detail: cast[a].place + ' · ' + mood(ties[a]),
    person: a,
  }))
  const pair = weakest(s)
  if (pair)
    list.push({
      id: 'mend',
      title: '请两个人坐一会儿',
      detail: cast[pair[0]].name + '和' + cast[pair[1]].name + '最近有些疏远',
    })
  for (let i = s.topic; i >= 0; i--) {
    const n = news[i],
      [, owner, title] = threads[i]
    if (n.status !== 'active') continue
    if (!n.verified) {
      list.push({
        id: 'ask' + i,
        title: '私下核实 · ' + title,
        detail: '只问' + cast[owner].name + '本人，听听原话',
        person: owner,
      })
    } else {
      list.push({
        id: 'hold' + i,
        title: '约好不再转述',
        detail: '「' + title + '」留在已经知道的人之间',
      })
      const allowed = consent(s, owner)
      list.push({
        id: 'tell' + i,
        title: allowed ? '征得同意后澄清' : '直接在群里澄清',
        detail: '「' + title + '」' + (allowed ? '原话会让所有人看见' : '尚未取得同意，可能伤害信任'),
      })
    }
  }
  const used = m.actions.length
  return used >= 2 ? [] : list.filter((o) => !t.actions.slice(0, used).includes(o.id))
}
function consent(s: State, owner: number) {
  const t = s.ties[owner]
  return owner === s.role || t.trust + t.ease >= 1
}
function weakest(s: State) {
  let pair: number[] | undefined
  let min = 0
  for (const a of s.others)
    for (const b of s.others)
      if (a < b && s.bonds[a][b] < min) {
        pair = [a, b]
        min = s.bonds[a][b]
      }
  return pair
}
function act(s: State, o: Activity) {
  const m = latest(s),
    { cast, threads } = s.story
  const i = Number(o.id.replace(/^\D+/, ''))
  const n = s.news[i]
  let line = ''
  if (o.id.startsWith('visit')) {
    const t = s.ties[i],
      p = cast[i]
    t.visits++
    const kept = t.invited
    const open = kept || t.ease > -2 || t.visits >= 2
    adjust(t, open ? 2 : 1, open ? 2 : 0, 0, 2)
    t.invited = false
    const topic = s.news.findIndex(
      (r, j) =>
        j <= s.topic &&
        r.status === 'active' &&
        !r.verified &&
        r.heard.has(i) &&
        (r.seen < 0 || r.heard.get(i)! < r.seen),
    )
    if (!open) line = '“今天想自己走。谢谢你来问我。”'
    else if (topic >= 0) line = '“' + learn(s, topic, i) + '”'
    else if (!t.confided && t.trust >= 2 && (t.near >= 3 || kept)) {
      t.confided = true
      line = '“' + p.secret + '”'
    } else if (t.visits === 1) line = '“说起来，我来这里，一直盼着一件事。' + p.wish + '。”'
    else if (t.visits === 2) line = '“我有点怕' + p.fear + '。你呢？”'
    else
      line = [
        '你们没有急着分别，沿街多走了一站。',
        '聊到上次那件事，两个人都笑了。',
        '对方递来一杯热饮，记得你的口味。',
      ][t.visits % 3]
  } else if (o.id === 'mend') {
    const [a, b] = weakest(s)!
    link(s, a, b, 3)
    adjust(s.ties[a], 1, 0, 1)
    adjust(s.ties[b], 1, 0, 1)
    s.repairs++
    s.cohesion++
    line = cast[a].name + '挪近了一点。这回，' + cast[b].name + '等对方把话说完了。'
  } else {
    const [, owner, title] = threads[i],
      tie = s.ties[owner]
    if (o.id.startsWith('ask')) {
      line = cast[owner].name + '说，“' + learn(s, i, owner) + '”'
      adjust(tie, 1, 0, 0, 1)
      note(s, i, [owner], '你向' + cast[owner].name + '核实了「' + title + '」。')
    } else if (o.id.startsWith('hold')) {
      n.status = 'held'
      adjust(tie, 2, 1, 0, 1)
      line = '说过这件事的几个人都答应了。群聊里再也没有出现「' + title + '」。'
      note(s, i, [owner], '约定不再转述。')
    } else {
      const ok = consent(s, owner)
      n.status = ok ? 'told' : 'leaked'
      cast.forEach((_, j) => n.heard.set(j, 0))
      adjust(tie, ok ? 1 : -3, 0, 0, ok ? 1 : -3)
      s.cohesion += ok ? 1 : -2
      line =
        cast[owner].name +
        (ok ? '在原话下面留了一个笑脸。' : '发来一句，“我以为这是我们两个人之间的话。”')
      note(s, i, [owner], (ok ? '经本人同意' : '未获同意') + '，群里公开了原话。')
    }
  }
  s.effort++
  m.actions.push({ title: o.title, line, who: o.person })
}

// A single overnight step. Each thread advances by at most one person.
function overnight(s: State, t: Turn) {
  const m = latest(s),
    { cast, threads, chapters } = s.story
  const { others, role, ties, bonds } = s
  const order = [...others.slice(m.night % others.length), ...others.slice(0, m.night % others.length)]
  const affinity = (a: number, b: number) =>
    bonds[a][b] * 2 + Number(cast[a].likes === cast[b].likes) + Number(t.seat === b)
  const friend = (a: number, pool: number[]) =>
    pool.slice().sort((x, y) => affinity(a, y) - affinity(a, x))[0]
  for (let i = 0; i <= s.topic; i++) {
    const n = s.news[i],
      [start, owner, title] = threads[i]
    if (n.status !== 'active' || m.night - start >= 3) continue
    const from = [...n.heard.keys()].at(-1)!
    const possible = order.filter((a) => !n.heard.has(a))
    if (!possible.length) continue
    const to = friend(from, possible)
    if (
      from === role ||
      (from !== owner && cast[from].likes === 'wait' && m.method !== 'expose') ||
      bonds[from][to] < 0
    ) {
      note(s, i, [from], cast[from].name + '删掉了写到一半的「' + title + '」。')
      continue
    }
    const level = Math.min(2, n.heard.get(from)! + 1)
    n.heard.set(to, level)
    link(s, from, to, 1)
    note(s, i, [from, to], cast[from].name + ' → ' + cast[to].name + '　“' + words(s, i, level) + '”')
    if (level === 2) {
      link(s, owner, to, -2)
      s.cohesion--
    }
  }
  // Disagreement between two people can survive the player's silence.
  const candidates = order.filter((i) => !s.timeline.at(-2)?.pair.includes(i))
  const a = candidates.find((i) => cast[i].hates === m.method) ?? candidates[0] ?? order[0]
  const dismayed = cast[a].hates === m.method || ties[a].ease <= -2
  const b = dismayed
    ? (order.find((i) => a !== i && cast[i].likes === m.method) ??
      friend(
        a,
        order.filter((i) => i !== a),
      ))
    : friend(
        a,
        order.filter((i) => i !== a),
      )
  const split = dismayed && bonds[a][b] < 2
  link(s, a, b, split ? -1 : 1)
  m.pair = [a, b]
  const line =
    cast[a].name +
    (split ? '没有等' : '叫住了') +
    cast[b].name +
    (split ? '，先走了。' : bonds[a][b] > 1 ? '，两人又约在老地方见。' : '，两个人边走边聊。')
  m.public.push(line)
  m.hidden.push({
    who: [a, b],
    line:
      cast[a].name +
      '想，“' +
      (dismayed ? '我最怕' + cast[a].fear + '。' : '我还想' + cast[a].wish + '。') +
      (split ? '今晚先躲开吧。”' : '也许可以和' + cast[b].name + '说说。”'),
  })
  const missed = others.find((i) => ties[i].invited)
  if (missed !== undefined) {
    const p = cast[missed]
    const companion = friend(
      missed,
      order.filter((i) => i !== missed),
    )
    link(s, missed, companion, 1)
    m.hidden.push({
      who: [missed, companion],
      line:
        '你没有赴约。' +
        p.name +
        '在' +
        p.place +
        '等到最后，才把近况讲给了' +
        cast[companion].name +
        '。',
    })
    ties[missed].invited = false
  }
  if (role !== -2 && m.night < chapters.length) {
    const invite =
      order.find(
        (i) =>
          i !== missed &&
          ties[i].ease >= 0 &&
          ties[i].trust + ties[i].near >= 3 &&
          !m.actions.some((o) => o.who === i),
      ) ?? order.find((i) => i !== missed && cast[i].likes === m.method && ties[i].ease >= 1)
    if (invite !== undefined) {
      ties[invite].invited = true
      m.public.push(
        cast[invite].name + '给你发来私信，“明天散场后，能在' + cast[invite].place + '等我吗？”',
      )
    }
  }
}

export function play(run: Run) {
  const story = stories[run.world],
    s = initial(story, run.role)
  s.wish = run.wish
  run.turns.forEach((t, idx) => {
    begin(s, t, idx)
    if (t.pick === undefined) return
    respond(s, t.pick)
    for (const id of t.actions) {
      const o = availability(s, t).find((o) => o.id === id)
      if (!o) throw Error('未知的散场行动')
      act(s, o)
    }
    if (t.closed) overnight(s, t)
    else if (run.role !== -2) s.options = availability(s, t)
  })
  return s
}
export function observe(r: Run) {
  const s = play(r)
  const [, focus, , , opts] = s.story.chapters[r.turns.length - 1]
  const actor = s.others
    .slice()
    .sort((a, b) => s.bonds[a][focus] - s.bonds[b][focus])
    .find((i) => i !== focus)!
  const preferred = opts.findIndex((o) => o[1] === s.story.cast[actor].likes)
  const pick = preferred < 0 ? (actor + r.turns.length) % opts.length : preferred
  return change(r, { pick, closed: true })
}

// Compare one intervention at a time. A later unlocked response, a consent
// decision or a mediation involving different people is not the same action.
export function turningPoints(r: Run, s: State) {
  if (!complete(r) || r.role === -2) return []
  const original = outcome(s)
  const alternatives: { night: number; choice: string; result: string; weight: number }[] = []
  for (let at = 0; at < r.turns.length; at++) {
    const turn = r.turns[at]
    for (const [pick, option] of s.timeline[at].choices.entries()) {
      if (pick === turn.pick) continue
      const turns = r.turns.slice()
      turns[at] = { ...turn, pick }
      let other: State
      try {
        other = play({ ...r, turns })
      } catch {
        continue
      }
      if (
        other.timeline.some((m, i) => {
          const prev = s.timeline[i]
          return (
            (i > at && m.choices[m.pick!][0] !== prev.choices[prev.pick!][0]) ||
            m.actions.some(
              (a, j) =>
                a.title !== prev.actions[j].title ||
                (r.turns[i].actions[j] === 'mend' && a.line !== prev.actions[j].line),
            )
          )
        })
      )
        continue
      const next = outcome(other)
      const changed = next.fates.findIndex((f, i) => original.fates[i] !== f)
      const weight =
        next.index !== original.index ? 3 : next.met !== original.met ? 2 : changed >= 0 ? 1 : 0
      if (weight)
        alternatives.push({
          night: at + 1,
          choice: option[0],
          weight,
          result:
            weight === 3
              ? '团体会走向「' + next.group[0] + '」'
              : weight === 2
                ? next.met
                  ? '能实现你的心愿'
                  : '会错过原来的心愿'
                : s.story.cast[changed].name + '半年后的去向会改变',
        })
    }
  }
  const ranked = alternatives.sort((a, b) => b.weight - a.weight)
  return ranked.filter((x, i) => ranked.findIndex((y) => y.night === x.night) === i).slice(0, 3)
}
export function progress(s: State) {
  const verified = s.news.filter((n) => n.verified).length
  const settled = s.news.filter((n) => n.status === 'held' || n.status === 'told').length
  const respected = s.others.filter((i) => s.ties[i].respect >= 1).length
  const friends = s.others.filter((i) => s.ties[i].confided).length
  const total = s.news.length
  const held = s.news.filter((n) => n.status === 'held').length
  const need = Math.floor(s.others.length / 2) + 1
  const goals: [string, boolean][] = [
    ['交心 ' + friends + ' 人', friends > 0],
    ['核实 ' + verified + ' / ' + total, verified === total],
    [
      '平息 ' + settled + ' / ' + total + ' · 和解 ' + s.repairs + ' 次',
      settled === total && s.repairs > 0,
    ],
    ['提议 ' + s.leads + ' / 3 · 认可 ' + respected + ' / ' + need, s.leads >= 3 && respected >= need],
    ['守住 ' + held + ' / ' + total, held === total],
    ['散场行动 ' + s.effort + ' 次', s.effort === 0],
    ['自由探索', true],
  ]
  return goals[s.wish]
}
export function circles(s: State) {
  const list: { a: number; b: number; v: number }[] = []
  for (const a of s.others)
    for (const b of s.others) if (a < b && s.bonds[a][b]) list.push({ a, b, v: s.bonds[a][b] })
  return list.sort((x, y) => Math.abs(y.v) - Math.abs(x.v))
}
export function outcome(s: State) {
  const last = latest(s)
  const links = circles(s)
  const friends = s.others.filter((i) => s.ties[i].trust + s.ties[i].near >= 3 && s.ties[i].ease >= -1)
  const settled = s.news.filter((n) => n.status === 'held' || n.status === 'told').length
  const loose = s.news.filter((n) => n.status === 'active' && n.heard.size >= 3).length
  const score =
    s.cohesion +
    settled +
    friends.length -
    loose +
    links.filter((l) => l.v >= 2).length -
    links.filter((l) => l.v < 0).length
  const united = score >= Math.ceil(s.others.length / 2)
  const index = (last.method === 'lead' ? 0 : last.method === 'listen' ? 2 : 4) + (united ? 0 : 1)
  const [, met] = progress(s)
  const wish = wishes[s.wish]
  const personal =
    s.role === -2
      ? ['窗外的人', '没有人知道你曾在这里停留。']
      : met
        ? [wish[2], wish[3]]
        : s.effort === 0
          ? ['匆匆过客', '一散场，你就先回了家。有些邀请还停在手机里。']
          : s.quiet > s.timeline.length / 2
            ? ['很长的停顿', '大家习惯了你给他们留的位置，却记不清你的声音。']
            : friends.length
              ? ['意外的同行', '最初的心愿还差一点，回家路上却多了人陪你。']
              : ['没说完的话', '再见两个字说得太快，有些话还来不及出口。']
  const fates = s.story.cast.map((p, i) => {
    const t = s.ties[i],
      ally = s.others.filter((j) => j !== i).sort((a, b) => s.bonds[i][b] - s.bonds[i][a])[0]
    const bond = s.bonds[i][ally]
    if (i === s.role)
      return (
        '你记起自己当初的愿望，“' +
        p.wish +
        '”。' +
        (united ? '散场后，大家又为这事聚了一次。' : '你把它写在下一年的日历上。')
      )
    if (s.role !== -2 && (t.confided || friends.includes(i))) return p.close
    if (bond >= 2)
      return (
        '后来，' +
        p.name +
        '和' +
        s.story.cast[ally].name +
        '还常常见面。说起那段日子，最想的仍然是“' +
        p.wish +
        '”。'
      )
    if (t.ease <= -2 || !united) return p.far
    return '很久以后，' + p.name + '才在群里承认，那时最怕的事是' + p.fear + '。'
  })
  return { index, group: s.story.finales[index], personal, fates, met, friends, settled, loose, score }
}
