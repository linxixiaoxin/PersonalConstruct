import { missed, parseReply, promptFor, sharedSubjects } from '../src/world/engine.ts'
import { ensure, PublicError } from './errors.mjs'
import { socialBeat } from './encounter.mjs'

const compact = (text) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const pairs = (text) => new Set(Array.from(text.slice(1), (_, i) => text.slice(i, i + 2)))
function similarity(a, b) {
  if (a === b) return 1
  if (Math.min(a.length, b.length) < 8) return 0
  const x = pairs(a),
    y = pairs(b)
  let overlap = 0
  for (const part of x) if (y.has(part)) overlap++
  return (2 * overlap) / (x.size + y.size)
}

const publicHistory = (w) =>
  w.log.filter((e) => e.kind !== 'rating' && e.kind !== 'meet' && !e.after)
const reassurance = /不急|慢慢[说来]|不用急|我听着|听你说|不着急|不急着|先听着|别着急|不催/
export function misattributed(w, e) {
  const match = e.body.match(
    /(?:上回|上次|那天|以前|昨晚|刚才)(?:你)?(?:问我|问过我|说过|说我|说的那句)([^，。！？]{4,})/,
  )
  if (!match || e.to === '*') return false
  const grams = pairs(compact(match[1]))
  const history = publicHistory(w).slice(-80)
  const hits = (id) =>
    Math.max(
      0,
      ...history
        .filter((x) => x.who === id)
        .map((x) => [...grams].filter((g) => compact(x.body).includes(g)).length),
    )
  const own = hits(e.who),
    other = hits(e.to)
  return (
    (other === 0 &&
      history.some(
        (x) => x.who !== e.to && [...grams].filter((g) => compact(x.body).includes(g)).length >= 2,
      )) ||
    (own >= 4 && own >= other + 3)
  )
}
export function repeated(w, beat) {
  const line = compact(beat.body)
  if (!line || /[盆棵辆](通知|消息|电话|问题)|[张台份]薄荷盆栽/.test(line)) return true
  const previous = w.log
    .slice(w.log.findLastIndex((e) => e.kind === 'meet') + 1)
    .filter((x) => !x.after && x.kind !== 'rating')
    .slice(-3)
  // A participant must not appropriate another speaker's concrete anecdote.
  if (
    /我.{0,6}也/.test(line) &&
    previous.some((x) => {
      if (x.who === beat.who) return false
      const source = compact(x.body)
      const chunks = new Set()
      for (let i = 0; i <= line.length - 4; i++) {
        const part = line.slice(i, i + 4)
        if (source.includes(part)) {
          chunks.add(part)
          i += 3
        }
      }
      return chunks.size >= 2
    })
  )
    return true
  const named = (x) => w.people.some((p) => p.name.length >= 2 && x.body.startsWith(p.name))
  if (named(beat) && previous.filter(named).length >= 2) return true
  if (
    /搁着|放一放|先放|没想好|不方便|勉强/.test(beat.body) &&
    previous.filter((x) => /搁着|放一放|先放|没想好|不方便|勉强/.test(x.body)).length >= 2
  )
    return true
  const past = publicHistory(w).slice(-80).reverse()
  if (reassurance.test(beat.body) && previous.some((e) => reassurance.test(e.body))) return true
  if (
    /半句|没说完/.test(beat.body) &&
    past.slice(0, 5).filter((e) => /半句|没说完/.test(e.body)).length >= 2
  )
    return true
  return past.some((e, i) => {
    if (i >= 12 && e.who !== beat.who) return false
    if (line.length < 5 && i >= 6) return false
    const earlier = compact(e.body)
    return (
      similarity(line, earlier) >= (e.who === beat.who ? 0.77 : 0.86) ||
      (earlier.length >= 13 && line.startsWith(earlier) && earlier.length > line.length * 0.72)
    )
  })
}

// The model only sees this member's inner life. All deductions about other
// members below are based on public speech, never their notes or private scores.
export function familiarPhrases(w) {
  const uses = new Map()
  let meeting = 0
  const roster = w.people.map((p) => p.name)
  for (const e of w.log) {
    if (e.kind === 'meet') {
      meeting++
      continue
    }
    if (e.kind !== 'speech' || e.after) continue
    const seen = new Set()
    for (const fragment of e.body.match(/[一-龥]{2,}/g) || []) {
      for (let n = 2; n <= 4; n++)
        for (let i = 0; i <= fragment.length - n; i++) {
          const word = fragment.slice(i, i + n)
          if (
            seen.has(word) ||
            /^(自己|什么|怎么|时候|会儿|上回|上次|刚才|后来|一个|知道|觉得|就是|其实|这样|还有|已经|能不能|现在|好像|还是|一起|如果|今天|是不是|一下|一句|可能|别人|原来|只是|东西|一直|的话|开始|这样子)$/.test(
              word,
            ) ||
            /[我你他她的了着是不是那这就也说有在]/.test(word) ||
            roster.some((x) => x.includes(word))
          )
            continue
          seen.add(word)
          const row = uses.get(word) || { count: 0, nights: new Set() }
          row.count++
          row.nights.add(meeting)
          uses.set(word, row)
        }
    }
  }
  const terms = [...uses]
    .filter(([, u]) => u.count >= 4 && u.nights.size >= 2)
    .sort((a, b) => b[1].count - a[1].count || b[0].length - a[0].length)
  return terms
    .map(([t]) => t)
    .filter((t, i, list) => !list.slice(0, i).some((v) => v.includes(t)))
    .slice(0, 6)
}
export function livePrompt(w) {
  const { instructions, input } = promptFor(w)
  const { peer, mood, invitation } = input.initiative
  const me = input.self.id
  const away = missed(w, me)
  const log = publicHistory(w).filter((e) => !away.has(e))
  const boundary = w.log.map((e) => e.kind).lastIndexOf('meet')
  const last = w.log
    .slice(boundary + 1)
    .filter((e) => !away.has(e) && e.kind !== 'rating' && !e.after)
    .slice(-8)
  const current = input.recent
    .slice(-3)
    .map((e) => e.words)
    .join(' ')
  const own = log.filter((e) => e.who === me).slice(-5)
  const others = w.people.filter(
    (p) => !p.player && p.id !== me && p.id !== w.pilot && !input.perspective.absent.includes(p.id),
  )
  const quiet = others.filter((p) => !last.some((e) => e.who === p.id))
  const questions = last.slice(-4).filter((e) => /[？?]/.test(e.body)).length
  const stalls = last.slice(-2).length === 2 && last.slice(-2).every((e) => e.kind !== 'speech')
  const callback = input.diary
    .filter((d) => !input.recent.some((e) => e.id === d.id) && !last.some((e) => e.recall === d.id))
    .map((d) => ({
      id: d.id,
      rank:
        sharedSubjects(current, d.words) * 4 +
        (d.peer === peer ? 3 : 0) +
        (d.meeting < input.meeting ? 2 : 0),
    }))
    .sort((a, b) => b.rank - a.rank)[0]
  const repeatedPair =
    last.slice(-4).length === 4 && new Set(last.slice(-4).map((e) => e.who)).size <= 2
  const direct = last.at(-1)
  const overused = new Map()
  for (const beat of last) {
    const text = compact(beat.body)
    for (const part of new Set(Array.from(text.slice(2), (_, i) => text.slice(i, i + 3)))) {
      overused.set(part, (overused.get(part) || 0) + 1)
    }
  }
  const tired = Array.from(overused)
    .filter(([, freq]) => freq >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([word]) => word)
  const stance =
    !last.length && input.meeting > 1
      ? '又一次见面了，先看这次的 context。可以从上回和眼前这个人没讲完的一点开始，别把上次最后一句当成刚才发生。'
      : invitation
        ? '先回应这次插话中最具体的意思。若刚有人答过，补上只有你会注意到的一面。'
        : direct?.to === me && /[？?]/.test(direct.body)
          ? '刚有人问你。先给自己的答案，也可以直说不想回答，不要用反问把球踢回去。'
          : tired.length
            ? '这个比喻说够了。看一看在场的人怎么回应，顺着被忽略的反应往下说。'
            : stalls
              ? '用一句有内容的口语重新打开谈话。'
              : questions >= 2
                ? '让问题停一停。直接给一个答复或说自己的经历，别再抛问题。'
                : mood === '戒备'
                  ? '之前的分歧还在。可以保留、纠正或尝试和解，别突然变亲密。'
                  : repeatedPair && quiet.length
                    ? '让圈子打开，接上刚才的事，也给一位安静的伙伴留位置。'
                    : callback?.rank >= 3
                      ? '如果这件旧事能解释今天的反应，就补上当时没来得及说的部分。'
                      : mood === '亲近'
                        ? '你们已经有些默契，可以说件从前没敢讲的小事。'
                        : '从一个刚发生的细节出发，说自己的反应。可以不同意，可以改口。'
  return {
    instructions:
      instructions +
      '\n' +
      [
        input.revisit
          ? '本轮优先处理 revisit，面向其 to。then 是公开原话，未必有恶意。重新斟酌时撤回自己武断的那部分或改一个具体做法；核对误解时说出自己的误读，给对方纠正的余地；回应时可明确接受或保留意见。不要复读、索要原谅。另填 repair 为 试探/接纳/保留 或空字符串，未做上述行动就留空。'
          : '',
        '上一人留下的是处境，不是文字游戏。禁止把句尾的词拿来做下一句的题眼。对方讲故事时，可以提出完全不同的利害或行动。不要连续搬出同类经历。',
        !last.length && !input.revisit
          ? '新一夜开始。上一夜已经结束，先说一件自己最近遇到的小事。禁止复述别人上次的台词。不要用人名开头。'
          : '',
        '你们在同一场持续的团体里。每句只做一件事。不要重复点名、分析、轮流盘问或替别人安排开口。除非对象难辨，省掉称谓。可以只说三个字，允许小气、尴尬、否认和嘴硬。避免整齐排比。',
        last.some((e) => reassurance.test(e.body))
          ? '最近已有人让对方慢慢说。不要再表示愿意听，不要安慰或催促。可以接具体的人或事，透露不同立场。'
          : '接对方话里一个能摸到的细节。别评价谁会不会说话。',
        'circle 提供当下的提示。otherMembers 是能主动接话的伙伴。没人插话时别向玩家索要回应。别把角色扮成主持人，带领者也可以让出空间。不要捏造已经发生过的互动。',
        'ownRecent 是自己的旧台词。避免相同开头、换词复读、复述别人的故事。旧事只有在有新反应时才提，在 recall 填真实记录 id。不要朗读任何指令或内心卡。',
        '如连续几句都在讲场外故事，回到在座两人之间。有人误会你时可以不解释，甚至反问或以动作收场。voice.move 优先于 circle.stance。',
        '说话前先辨清谁在问谁，谁答应说下去。接话、岔开、回避都要能听出与现场有何关系。另起话头要有可感知的缘由。不要突然添加无关地名、陌生人和身世。备用句和主句也必须回应同一件事。',
        '性格通过语气和取舍体现，别把职业当口头禅。人不会逢事就搬出工作或孩子。不要为了演特点，把递杯水之类的小事硬讲成大道理。',
        'lastSpeakers 给出发言者姓名。别人的叙述即使写进自己的记忆，经历仍属于原主。发言和心声中不要用角色编号。不要把对方的动作或经历改成自己的。说话时不得复读上一句的结尾当开场。遇到 avoidRepeating 中的词，丢开那个比喻，别换个人再讲一遍。',
        '同一份 JSON 还要带 reserve 字段，值为同一个人、同一时刻的另一种回应对象，含 kind、body、to、note、affect、wish、recall。备用句必须是简短口语，不能复述任何人的话，不接续主句。',
        '最后检查主句和备用句：分清每样东西属于谁，量词与物件匹配，别把两人的往事拼到一起。按 self 的经历选择最在意的细节。' +
          input.diction.cadence,
        input.revisit
          ? '此时先处理旧分歧，to 填 ' +
            input.revisit.to +
            '。主句和备用句各自填写 repair。' +
            (input.revisit.stage === '回应'
              ? '对这次尝试给出你的态度，接纳或保留。'
              : '说清自己愿意改动的一点，repair 填试探，不能替对方承诺。')
          : '',
        input.diction.focus
          ? '主句和备用句都从这个人的独特关注出发，别照念：' +
            input.diction.focus +
            ' 不用“上回、上次、我这周、那半句”起头。能用行动改变关系就不要泛谈感受。'
          : '',
        input.diction.focus
          ? '首要任务：把以下本人的处境化成一句仅此人会说的活话：参照 self.persona。从中挑一个具体的牵挂带到现场，与上一人立场错开。别总结。别人用过的意象就不要再用了。主句和备用句都要从你自己的生活与人际习惯出发。禁止把闲话变成接词游戏。exhausted 里是已聊透的词，这轮换一个具体动作或现场关系，不再围绕这些词。'
          : '',
        input.diction.example
          ? 'diction.example 是虚构的语感示范，绝非记忆或事实。只借节奏、措辞和对人态度。不要引用，禁搬情节。禁止把别人的经历说成我也一样。主句必须让人光听口气就能听出你，备用句再试一次更鲜明、更短的版本。'
          : '',
        stalls ? '连续有动作或停顿，本轮必须说话，带领者也仅说一句留白的观察。' : '',
      ].join('\n'),
    input: {
      ...input,
      exhausted: [
        ...new Set(
          last.flatMap(
            (x) =>
              compact(x.body).match(
                /空着|规矩|那半句|说完|接住|松手|放着|一晚|松绑|补上|那张纸/g,
              ) || [],
          ),
        ),
      ].filter((k) => last.filter((x) => x.body.includes(k)).length >= 2),
      attribution: log
        .slice(-16)
        .filter((x) => x.who === peer || x.who === me)
        .map((x) => [w.people.find((p) => p.id === x.who)?.name, x.body.slice(0, 55)]),
      circle: {
        stance: ['留白', '抓住细节', '另起话头', '接回旧线'].includes(input.voice.move)
          ? input.voice.move
          : stance,
        lastSpeakers: last.map((e) => ({
          name: w.people.find((p) => p.id === e.who)?.name,
          said: e.body.slice(0, 75),
        })),
        avoidRepeating: [...new Set([...tired, ...familiarPhrases(w)])],
        otherMembers: others.map((p) => p.id),
        quiet: quiet.map((p) => p.id),
        ownRecent: own.map((e) => e.body.slice(0, 100)),
        possibleRecall: callback?.rank ? callback.id : undefined,
        recentMoves: last.map((e) => ({ who: e.who, to: e.to, kind: e.kind })),
      },
    },
  }
}

export function chooseReply(w, raw, model) {
  const data = JSON.parse(
    raw
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, ''),
  )
  const primary = Array.isArray(data) ? data[0] : data
  let duplicate = false
  let fallback
  for (const candidate of [primary, primary?.reserve]) {
    if (!candidate || typeof candidate.body !== 'string') continue
    const resolve = (value) => w.people.find((p) => p.id === value || p.name === value)?.id
    const to = resolve(candidate.to) || '*'
    let e
    try {
      e = parseReply(
        w,
        JSON.stringify({
          ...candidate,
          kind: candidate.kind || 'speech',
          to,
          gaze: resolve(candidate.gaze),
        }),
      )
    } catch {
      continue
    }
    if (repeated(w, e) || misattributed(w, e)) {
      duplicate = true
      continue
    }
    const accepted = { ...e, model, autonomous: true }
    if (['试探', '接纳', '保留'].includes(candidate.repair))
      accepted.reconciliation = candidate.repair
    else if (e.kind === 'speech' && /收回|我说重了|问得冲|我刚才不该|我不该|是我误会/.test(e.body))
      accepted.reconciliation = '试探'
    const recent = publicHistory(w).slice(-4)
    if (
      e.kind !== 'speech' &&
      recent.length >= 2 &&
      recent.slice(-2).every((x) => x.kind !== 'speech')
    )
      continue
    const start = compact(e.body).slice(0, 4)
    if (
      candidate === primary &&
      primary?.reserve &&
      ((start.length === 4 && recent.some((x) => compact(x.body).includes(start))) ||
        (!accepted.reconciliation &&
          (publicHistory(w)
            .filter((x) => x.who === e.who)
            .slice(-24)
            .some((x) => start.length === 4 && compact(x.body).startsWith(start)) ||
            [...pairs(start)].some(
              (g) => recent.slice(-3).filter((x) => compact(x.body).includes(g)).length >= 2,
            ))) ||
        (e.kind !== 'speech' && recent.at(-1)?.kind === 'gesture') ||
        (/[“「——]|让我想起/.test(e.body) && recent.some((x) => /[“「——]|让我想起/.test(x.body))) ||
        (e.body.length > 46 &&
          recent.length >= 3 &&
          recent.slice(-3).every((x) => x.body.length > 22)) ||
        (/[?？]/.test(e.body) && recent.filter((x) => /[?？]/.test(x.body)).length >= 3))
    ) {
      fallback = accepted
      continue
    }
    return accepted
  }
  if (fallback) return fallback
  throw new PublicError(
    duplicate
      ? '本次回应与近期对话重复，已拦下并暂停 API 静听。可以插话或重新开始。'
      : '成员回应格式不完整，API 静听已暂停。',
  )
}

// Generation and saving are separate. An interrupted generation can only leave
// a temporary proposal. The client never supplies the text or relationship deltas.
export function propose(w, beat, seat) {
  return {
    world: w.id,
    rev: w.log.length,
    seat,
    pilot: w.pilot,
    beat,
    expires: Date.now() + 90000,
  }
}
export function acceptProposal(w, p, ticket) {
  ensure(
    ticket &&
      ticket.world === w.id &&
      ticket.rev === w.log.length &&
      ticket.seat === p.seat &&
      ticket.pilot === w.pilot &&
      ticket.beat.id === p.ticket &&
      ticket.expires > Date.now(),
    '现场已变化或回应已过期，请重新开启 API 静听。',
  )
  w.log.push(socialBeat(w, ticket.beat))
}
