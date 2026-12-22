import { dynamics } from '../src/world/interior.ts'
const randomUUID = () => crypto.randomUUID()
import { observation, observer } from '../src/world/rhythm.ts'
import { edge, detour, detourReply } from './detours.mjs'
import { detail, fresh, response } from './threads.mjs'
import {
  addressedTo,
  missed,
  change,
  diaryOf,
  planTurn,
  resonance,
  sharedSubjects,
  stateOf,
} from '../src/world/engine.ts'
import { openings, voices, exchanges, bridges, feelings, links } from './voices.mjs'

// The listener makes a separate judgement. Never assign feelings to a human seat.
function signal(e) {
  if (e.kind !== 'speech') return 'pause'
  if (/闭嘴|滚开|少废话|烦死|装什么|你必须|你就应该|别再说|没用的东西/.test(e.body)) return 'push'
  if (/对不起|抱歉|我错了|误会你|收回刚才/.test(e.body)) return 'mend'
  if (/不同意|不认同|我反对|不赞成|别替我|我不想|我不喜欢/.test(e.body)) return 'oppose'
  if (/谢谢|我在听|愿意听|我懂|慢慢来|不着急|我站你|听你说完/.test(e.body)) return 'care'
  if (/[？?]/.test(e.body)) return 'ask'
  return 'share'
}

function impression(code, listening, person, scores) {
  const [trust, close, tension] = scores
  const guarded = trust < 43 || tension >= 31
  const sensitive = /期待|拒绝|教育|干涉|催|归类|决定/.test(person.guard)
  const familiar = trust > 62 || close > 55
  if (code === 'repair') {
    // Naming a disagreement and staying in the conversation can relieve strain
    // even when neither person is ready to agree.
    const relief = tension >= 25 ? -4 : -1
    return listening
      ? [[1, 0, relief, 1], '对方没有逼我马上同意，我也能慢慢讲。']
      : [[0, 1, relief, 2], '分歧还在，至少我们没有躲开彼此。']
  }
  if (!listening) {
    switch (code) {
      case 'push':
        return [[-2, -1, 4, 0], '我已经没耐心听下去了。']
      case 'oppose':
        return [[0, -1, 2, 2], '说出了分歧，我还在等对方的反应。']
      case 'mend':
        return [[1, 1, -2, 3], '我想再走近一点，把误会讲清楚。']
      case 'ask':
        return [[0, 1, 1, 0], '我有点在意这个人的回答。']
      case 'care':
        return [[1, 2, -1, 1], '我愿意再听一会儿。']
      case 'pause':
        return [[0, 0, 1, 0], '我还没想好怎么接。']
      default:
        return [[1, 1, guarded ? 2 : -1, 0], '我试着把自己的事讲给这个人听。']
    }
  }
  switch (code) {
    case 'push':
      return [[-4, -2, 5, -1], '被这样要求，我想往后退。']
    case 'oppose':
      return sensitive || guarded
        ? [[-1, -1, 3, 1], '听出了不同意见，我有点绷紧。']
        : [[1, 0, 2, 2], '有点刺耳，但我更清楚对方的立场了。']
    case 'mend':
      return guarded
        ? [[1, 0, -2, 1], '我听到了歉意，还需要一点时间。']
        : [[3, 2, -3, 2], '对方肯回头讲这件事，我松了一口气。']
    case 'care':
      return guarded
        ? [[1, 0, -1, 0], '我想先看看这份好意能不能持续。']
        : [[2, 2, -2, 1], '有人肯停下来听，我没那么急了。']
    case 'pause':
      return [[0, 0, 1, 0], '我注意到这个停顿，还不确定它的意思。']
    case 'ask':
      return guarded || sensitive
        ? [[0, 0, 2, 0], '被点到，我得想想要说多少。']
        : [[1, 1, 0, 0], '对方想听我的意见。']
    default:
      return [[familiar ? 0 : 1, guarded ? 0 : 1, 0, 2], '听到对方亲口说起，我比刚才多懂了一点。']
  }
}

export function socialBeat(w, e, code = signal(e)) {
  const people = new Map(w.people.map((p) => [p.id, p]))
  const actor = people.get(e.who)
  if (!e.performed && observer(actor)) return e
  if (e.reconciliation) {
    const r = planTurn(w).revisit
    if (
      !r ||
      r.peer !== e.to ||
      e.kind !== 'speech' ||
      (r.stage === '回应') !== (e.reconciliation !== '试探') ||
      code === 'push'
    )
      delete e.reconciliation
    else {
      e.initiative = '重谈分歧 · ' + e.reconciliation
      if (e.reconciliation === '试探') code = 'offer'
      else if (e.reconciliation === '接纳') code = 'repair'
      else code = 'pause'
    }
  }
  const s = stateOf(w)
  function effect(from, to, listening) {
    if (!people.has(to) || !from || from.player || from.id === to) return
    const [values, why] =
      code === 'offer'
        ? [[0, 0, 0, 1], '还有分歧，先把意思弄清楚。']
        : impression(code, listening, from, s.get(from.id, to).scores)
    const personal = listening && code === 'share' && feelings[from.name]?.[3]
    const c = change(w, from.id, to, values, personal || why)
    if (c.delta.some(Boolean)) return c
  }
  if (!actor.player && !e.performed) {
    e.initiative ??= planTurn(w).motive
    e.impact ??= effect(actor, e.to, false)
  }
  const recipients = [...addressedTo(e)]
  if (!recipients.length && e.gaze) recipients.push(e.gaze)
  if (!recipients.length && e.to === '*' && e.kind === 'speech') {
    const named = w.people.filter((p) => !p.player && e.body.includes(p.name))
    if (named.length) recipients.push(...named.map((p) => p.id))
    else recipients.push(planTurn({ ...w, pilot: w.pilot, log: [...w.log, e] }).actor.id)
  }
  const absent = new Set(
    w.log.some((x) => x.kind === 'meet')
      ? dynamics(w)
          .intents.filter((t) => !t.present)
          .map((t) => t.id)
      : [],
  )
  const reactions = recipients
    .filter((id) => !absent.has(id))
    .map((id) => effect(people.get(id), e.who, true))
    .filter(Boolean)
  if (reactions.length) e.reactions = reactions
  return e
}

const pick = fresh

const deflections = {
  蓝妈妈: [
    '我就多问了两句。好，我以后一个字都不问了。',
    '又嫌我管得宽。谁知道我刚才有多怕他不理我。',
    '那我先把手收回来，你接着说。',
  ],
  韩教育: [
    '好，您的意见我记下了。今天先不表态。',
    '又要我马上答应。我说等等也不行吗。',
    '那就先放到下次。下次我自己提。',
  ],
  曹人类: [
    '等一下，你说的是我这句话，还是我这个人？',
    '我是不是又被划到圈外去了？先把说法弄清楚。',
    '刚才那句话，我只同意前半截。',
  ],
  高热忱: [
    '行行行，我这就走开。还有谁要帮忙？',
    '嫌我碍事就直说好了。',
    '刚才我都站起来了。算了，先坐下。',
  ],
  权灵感: [
    '好，今天的笑话到此下架。',
    '要是我再说错一句，大概真得罪人了。',
    '那我把刚才那句从节目单上划了。',
  ],
  董英才: [
    '说具体点，哪一条不合适？',
    '只要还能一条条谈，就没人看出我也没底。',
    '给我点时间，我得把这事捋一遍。',
  ],
  许不知: [
    '又得重做啊？这次有标准答案吗？',
    '又要教我怎么做了。我才不领这个情。',
    '我听见了。至于怎么做，我自己试。',
  ],
  张孤单: [
    '哦，是我多嘴了。你们继续。',
    '我就知道轮到我开口会是这样。',
    '等会儿。我刚才其实还剩半句。',
  ],
}
function replyToHuman(e, voice, history, mood) {
  const code = signal(e)
  if (code === 'pause')
    return pick(
      ['我陪你停一会儿。', '我先不猜这个动作的意思。', '不急，等你想说了我再听。'],
      history,
    )
  if (code === 'push')
    return pick(
      [
        '你这样说，我一下子不想往下讲了。',
        '慢一点。你可以不同意我，别替我做决定。',
        '我想先停在这儿。',
      ],
      history,
    )
  if (code === 'mend')
    return mood === '戒备'
      ? '我听见了。给我一点时间，好吗？'
      : '谢谢你肯回头说这句。我刚才确实有点难受。'
  if (code === 'care')
    return pick(
      [
        '听到你这么说，我肩膀都松了一点。',
        '那我就不用急着把话讲圆了。',
        '嗯。你肯听，我就再试试。',
      ],
      history,
    )
  if (code === 'oppose')
    return pick(
      [
        '我想听听，是从哪一句开始，我们想得不一样了？',
        '好，那我先不劝了。',
        '我有一点失落。不过你能直说，我就不用猜了。',
      ],
      history,
    )
  return pick(voice, history)
}

// Produce one persisted beat at a time so a human interruption replaces the next plan.
import { vary } from './moments.mjs'
export function listen(w) {
  const plan = planTurn(w)
  const { actor, peer, last, invitation, mood } = plan
  const who = actor.id
  const away = missed(w, who)
  const history = w.log.filter((e) => !away.has(e) && e.kind !== 'rating' && !e.after)
  const recent = history.slice(-96)
  const voice = Object.hasOwn(voices, actor.name) ? voices[actor.name] : voices.other
  const inner = feelings[actor.name]
  const previous = last?.scene
  const journal = diaryOf(w, who, peer)
  const e = {
    id: randomUUID(),
    who,
    to: peer,
    gaze: peer,
    kind: 'speech',
    initiative: plan.motive,
  }
  let code
  const { mind, relation, runner } = plan
  if (observer(actor))
    return {
      ...e,
      body:
        plan.room.flow.guide && !history.slice(-40).some((x) => x.body === plan.room.flow.guide)
          ? plan.room.flow.guide
          : observation(history),
      to: '*',
      gaze: undefined,
      initiative: '静观',
      note: '再听一会儿。',
    }
  if (plan.revisit) {
    const r = plan.revisit
    const wary =
      mood === '戒备' &&
      (relation?.strain >= 5 ||
        /闭嘴|滚开/.test(r.source.body) ||
        !(
          /收回|说重|改口|口气|我急|冲了|我把/.test(r.source.body) ||
          relation?.support + relation?.back >= 2
        ))
    const offer = {
      L: '光顾着操心了，我那口气可够呛的。',
      H: '我想了想……那样讲，你听了会难受吧？',
      C: '有一处我得改口。我把猜的也当成事实了。',
      G: '哎，我急着帮忙，倒把你挤到一边了。',
      Q: '我这张嘴，倒比你本人还懂你了？',
      D: '我收回那个判断，你自己定。',
      X: '我话说冲了。跟你没那么大关系。',
      Z: '我当时还觉得挺在理的，后来越想越觉得说重了。',
    }[who]
    const pool =
      r.stage === '回应'
        ? wary
          ? ['我听见了。可我还别扭着呢。', '这回我先不点头。', '容我过两天再答你。']
          : [
              '嗯，这回我听进去了。',
              '那我也松口气，咱俩接着聊。',
              '好。那件事我也有点钻牛角尖。',
              '我愿意再试一次。',
            ]
        : r.stage === '核对误解'
          ? [
              '我听成你在嫌我烦了。也许我听岔了？',
              '上次我只顾着跟你较劲，漏听了什么吧？',
              '我把那话当成冲我来的了。你原先想说什么？',
            ]
          : [
              offer,
              '那回我说重了，意思还在，口气得改。',
              '那话我收回一半。没问过你就下结论了。',
            ].filter(Boolean)
    const body = fresh(pool, history)
    if (!history.some((x) => x.body === body))
      return socialBeat(w, {
        ...e,
        body,
        reconciliation: r.stage === '回应' ? (wary ? '保留' : '接纳') : '试探',
        recall: r.source.id,
        note: '我在意我们之间那点不痛快。',
      })
  }
  const shift = detour(plan, recent)
  const { room, intent } = plan
  const actorMind = room.by[who]
  const doubt = actorMind.beliefs
    .slice()
    .reverse()
    .find((b) => b.from === peer && !b.revised && b.certainty >= 55)
  const unusual =
    !invitation &&
    plan.opening &&
    !recent
      .slice(-6)
      .some((x) =>
        ['核实猜测', '替人解围', '争取关注', '保持沉默', '回应余波', '打破沉默'].includes(
          x.initiative,
        ),
      )
  const echo = intent.echo && w.log[intent.echo.at - 1]
  const thread = plan.stream
  if (
    w.absentPlayer &&
    !last &&
    history.some((x) => x.who === 'me') &&
    !history.slice(-14).some((x) => x.initiative === '注意到空位')
  ) {
    e.body = fresh(
      [
        '那张椅子空着，我刚才差点又看过去了。',
        '少了个人，今天好像坐得宽了点。',
        '平时坐那儿的那位说要请假，我还以为会照常来。',
      ],
      recent,
    )
    e.initiative = '注意到空位'
    e.scene = { topic: 'personal', lead: who, phase: 'invite' }
  } else if (
    !invitation &&
    ['中途离席', '说出积怨'].includes(thread.action) &&
    !recent.slice(-8).some((x) => x.who === who && x.initiative === thread.action)
  ) {
    e.initiative = thread.action
    e.note = thread.unspoken
    if (thread.action === '中途离席') {
      e.body = '推开椅子，走出门，轻轻把门带上。'
      e.kind = 'gesture'
      code = 'pause'
    } else {
      e.body = fresh(
        [
          '又来了。前几次我没开口，不代表我不介意。',
          '这回我不想再说没关系了。',
          '够了，我每次都得让到什么时候？',
        ],
        recent,
      )
      code = 'oppose'
    }
    e.scene = {
      topic: 'personal',
      lead: who,
      phase: 'invite',
      stance: 'guarded',
    }
  } else if (unusual && thread.delayed?.lost && thread.delayed.to === peer && last && !echo) {
    const q = thread.delayed
    e.body =
      (q.night < room.night ? '上次' : '刚才') +
      (q.deferred ? '我有点没敢往下讲。' : '你问我的时候，我岔开了。') +
      detail(actor, recent, q.words)
    e.initiative = '接回旧线'
    e.recall = w.log[q.at - 1].id
    e.scene = { topic: 'personal', phase: 'invite', lead: who }
  } else if (
    !w.absentPlayer &&
    unusual &&
    thread.action === '试探玩家' &&
    thread.noticed &&
    !recent.slice(-30).some((x) => x.initiative === '试探玩家')
  ) {
    e.body =
      '要是我跟' + w.people.find((p) => p.id === thread.noticed).name + '意见相反，你也会听完吗？'
    e.to = 'me'
    e.gaze = 'me'
    e.initiative = '试探玩家'
    e.scene = { topic: '', phase: 'close', lead: who }
  } else if (
    !last &&
    intent.act === '赴约' &&
    mind.night?.mail.some((x) => x.to === who && /坐我旁边|等你/.test(x.body))
  ) {
    e.body = fresh(
      [
        '我今天来早了点。这儿还有人坐吗？',
        '上回走得匆忙。今天我想挨着你坐一会儿。',
        '我把包挪开吧。你坐这儿？',
      ],
      recent,
    )
    e.initiative = '赴约'
    e.note = '有人愿意给我留位置。'
    e.scene = { lead: who, topic: 'personal', phase: 'invite' }
  } else if (unusual && echo) {
    e.body = fresh(
      [
        '上回有人特地接了我那句话。今天我也想等你把话说完。',
        '那天那句话，我回去想了两遍。原来我还挺在意别人站哪边。',
        '我上次没接着说，这回想把后半句补上。',
      ],
      recent,
    )
    if (intent.echo.why === '受到质疑') e.body = '上次当着大家的面被问住，这回我又有点想躲了。'
    e.note = intent.why
    e.initiative = '回应余波'
    e.recall = echo.id
    e.scene = { lead: who, topic: 'personal', phase: 'invite' }
  } else if (unusual && last && room.phase === '集体沉默') {
    e.body = '我刚刚在等别人先出声。好像不止我一个。'
    e.initiative = '打破沉默'
    e.scene = { lead: who, topic: 'personal', phase: 'invite' }
  } else if (
    unusual &&
    last &&
    intent.act === '核实猜测' &&
    doubt &&
    !recent.some((x) => x.recall === w.log[doubt.at - 1].id)
  ) {
    e.body = fresh(
      [
        '等等，我好像听岔了。你说那句的时候，是冲着我吗？',
        '刚才我差点当真了。你原本想说什么？',
        '有句话我听着有点别扭。也许是我想多了。',
      ],
      recent,
    )
    e.note = doubt.read
    e.recall = w.log[doubt.at - 1].id
    e.initiative = '核实猜测'
    e.scene = { lead: who, topic: 'distance', phase: 'invite' }
  } else if (unusual && last && ['替人解围', '争取关注', '保持沉默'].includes(intent.act)) {
    e.initiative = intent.act
    e.note = intent.why
    if (intent.act === '保持沉默') {
      e.kind = 'silent'
      e.body = fresh(
        ['看了一眼对面，又把目光收了回来。', '低下头，等这一刻过去。', '看着地面，半晌没出声。'],
        recent,
      )
      code = 'pause'
    } else if (intent.act === '替人解围') e.body = '先别急着下结论。让人把后面那句说完吧。'
    else
      e.body = fresh(
        [
          '我倒想知道，你还记不记得我刚才说的那段？',
          '刚才一直听你们俩聊，我也有话想插进来。',
          '等会儿，我也想接一句。',
          '你俩什么时候这么熟了？',
          '能不能也问问我？',
          '我坐这儿半天了，怎么跟隔了层玻璃似的。',
          '我插一句啊，刚才想了半天。',
        ],
        recent,
      )
    e.scene = { lead: who, topic: '', phase: 'close' }
  } else if (shift) {
    Object.assign(e, shift)
    e.scene = { lead: who, topic: 'personal', phase: 'invite' }
    e.note = inner?.[2]
  } else if (!last && mind.night && !invitation) {
    e.body =
      mind.night.life +
      (mind.mood === '委屈' ? '我今天来，还有点怕又说不下去。' : '这回我想先跟你说说。')
    const remembered =
      journal.find((x) => !w.log[x.at - 1]?.after && mind.night.diary.includes(x.words)) ??
      mind.memory.at(-1)
    if (remembered && mind.night.diary.includes(remembered.words)) {
      e.recall = remembered.id
      e.body = '上次散场后，有句话一直在我脑子里转。' + e.body
    }
    if (recent.some((x) => x.body === e.body)) {
      const anchor = mind.night.outside
      e.body = fresh(
        [
          mind.night.life,
          anchor?.sleep <= 5
            ? '这几天我没睡好，今天可能有点慢。'
            : '出门前我还犹豫来着。' + mind.night.life,
          '上回说的那件事又来了。' + mind.night.life,
          '我不知道怎么开这个头。' + mind.night.life,
        ],
        recent,
      )
    }
    e.note = mind.night.diary
    e.initiative = '带回生活里的事'
    e.scene = { lead: who, topic: 'personal', phase: 'invite' }
  } else if (invitation) {
    const addressed = signal(invitation)
    const related = journal.find(
      (d) =>
        d.from === who &&
        d.at < w.log.length - 1 &&
        sharedSubjects(d.words, invitation.body) &&
        !d.words.includes('「') &&
        !recent.some((x) => x.who === who && x.recall === d.id),
    )
    if (related && (addressed === 'share' || addressed === 'ask')) {
      const excerpt = related.words.length > 23 ? related.words.slice(0, 22) + '…' : related.words
      e.body =
        '听你这么说，我又想起自己说的那句「' +
        excerpt +
        '」' +
        (mood === '戒备' ? '这段我还不太想往下讲。' : detail(actor, recent, invitation.body))
      e.reply = invitation.id
      e.recall = related.id
    } else if (addressed === 'ask' && mood === '试探' && resonance(actor, invitation.body)) {
      e.body = detail(actor, recent, invitation.body)
    } else {
      e.body = replyToHuman(invitation, voice, recent, mood)
    }
    e.recall ??= invitation.id
    e.wish = '先把我们刚才说的这件事弄明白。'
    e.note = inner?.[signal(invitation) === 'push' ? 1 : 0]
    if (addressed === 'care' && !related) {
      const shared = history.filter(
        (x) => x.who === invitation.who && x.to === who && signal(x) === 'care',
      )
      const old = shared.at(-2)
      const first = {
        蓝妈妈: '我倒成了被照顾的那个了。',
        韩教育: '你肯等，那我想一想再说。',
        曹人类: '你赞成我的说法，还是只是想帮我？',
        高热忱: '我手头也没什么能替你做的……谢谢啊。',
        权灵感: '这么认真啊？我刚编好的段子都白费了。',
        董英才: '那我先不拿主意了。',
        许不知: '我没准备好。你先别走啊。',
        张孤单: '我以为你刚才要接别人的话了。',
      }
      const choices = [
        first[actor.name],
        ...(old
          ? [
              '你上次也等我了。我记得。',
              '今天我想自己应付一下。',
              '别急着站我这边，等会儿你可能要反悔。',
              '你总这么让着我，我反倒想听听你的。',
              '上回我没问。你老替我说话，怎么想的？',
              '我刚才其实想让别人接一句。',
              '这次我想试试说得直一点。',
              '你这样一说，好像我特别需要人帮似的。',
            ]
          : []),
        e.body,
      ].filter(Boolean)
      e.body = fresh(choices, history)
      if (old && /上次|上回/.test(e.body)) e.recall = old.id
    }
    const mask = deflections[actor.name]
    if (
      Array.isArray(mask) &&
      ['push', 'oppose'].includes(addressed) &&
      !recent.some((x) => x.body === mask[0])
    ) {
      const listenFirst =
        addressed !== 'push' && (plan.path.link?.nights ?? 0) >= 2 && !plan.path.link?.strain
      e.body = listenFirst ? mask[2] : mask[0]
      e.note = listenFirst ? '我差点又按老样子顶回去。上回这个人听完了我的话。' : mask[1]
      e.affect = listenFirst ? '犹豫' : addressed === 'push' ? '恼火' : '难堪'
      e.initiative = listenFirst ? '换个回应' : '护住自己'
      code = listenFirst ? 'share' : 'oppose'
    } else if (
      Array.isArray(mask) &&
      addressed === 'mend' &&
      recent.slice(-10).some((x) => x.who === who && x.body === mask[0])
    ) {
      e.body = mask[2]
      e.note = '那句话还在心里。我先不把门关死。'
      e.affect = '犹豫'
      code = 'mend'
    }
  } else if (previous && !plan.opening && previous.lead !== w.pilot && last.to !== w.pilot) {
    const { lead, topic } = previous
    const scene = exchanges[topic]
    const story = topic === 'personal'
    e.recall = last.id
    if (previous.phase === 'invite') {
      const past = journal
        .filter((m) => m.peer === peer && m.id !== last.id)
        .sort((a, b) => b.at - a.at)[0]
      const side = ['抓住细节', '另起话头'].includes(last.initiative)
      const tangent = side && detourReply(last.body)
      const resist =
        mood === '戒备' ||
        (side && /别打|没说同意|拦你|不想笑/.test(tangent || '')) ||
        (topic !== 'repair' &&
          mood !== '亲近' &&
          /权灵感|董英才|曹人类/.test(actor.name) &&
          !recent.slice(-10).some((x) => x.scene?.stance === 'guarded')) ||
        (mood !== '亲近' &&
          ((past?.strain ?? 0) >= 3 ||
            (/决定|归类|期待|教育/.test(actor.guard) && !story && !past)))
      const answer = scene?.[resist ? 2 : 1]
      // Keep replies to specific questions tied to the question. An interjection only
      // makes sense when there really are two other members talking.
      e.body = story ? response(actor, recent, resist, 'answer') : answer
      if (topic === 'echo')
        e.body = fresh(
          resist
            ? [
                answer,
                '想法有点变了。你能听我换个说法吗？',
                '这会儿我还拿不准。先别把我那句话当成结论。',
              ]
            : [
                answer,
                '我还认那句话。没想到你听得这么仔细。',
                '嗯。那天没说完的是，我很想知道你听了怎么想。',
                '再说一次，我想我会少绕几个弯。',
              ],
          recent,
        )
      if (topic === 'distance')
        e.body = fresh(
          resist
            ? [answer, '我记得。有一部分我还是不太认同。', '嗯，那一刻我差点就不愿意再往下说了。']
            : [
                answer,
                '我记得，后来还想过是不是我会错意了。',
                '我也一直惦记这件事，正想找机会说呢。',
                '当然记得。那会儿我光顾着想自己怎么答了。',
              ],
          recent,
        )
      if (topic === 'repair')
        e.body = fresh(
          [
            answer,
            '我还在听。刚才那一下，我俩都急了。',
            '可以，你先说，我尽量不打断。',
            '嗯，我也想知道刚才是在哪儿没听懂。',
          ],
          recent,
        )
      if (tangent) e.body = tangent
      else if ((side || resist) && story && !/[?？]/.test(last.body))
        e.body = edge(actor, recent) || e.body
      code = topic === 'repair' ? 'repair' : resist ? 'oppose' : signal(e)
      e.note = inner?.[resist ? 1 : 0]
      e.scene = {
        lead,
        topic,
        phase: side && !resist ? 'close' : 'answer',
        stance: resist ? 'guarded' : 'open',
      }
      e.wish = resist ? '想让不同意见也能留在这里。' : '想听听这句话有没有说到点上。'
    } else if (plan.third) {
      e.body =
        story || recent.some((x) => x.body === scene[3])
          ? response(actor, recent, false, 'aside')
          : scene[3]
      e.note = inner?.[2]
      if (story && recent.length % 2 === 0 && !/[?？]/.test(last.body))
        e.body = edge(actor, recent) || e.body
      e.scene = { lead, topic, phase: 'aside' }
      e.wish = '希望还有人能从另一个角度看。'
    } else {
      const answer = previous.phase === 'answer' ? last : history.at(-2)
      e.recall = answer?.id
      const guarded =
        mood === '戒备' ||
        answer?.scene?.stance === 'guarded' ||
        (!story && answer?.body === scene[2])
      const closing = scene?.[guarded ? 5 : 4]
      e.body =
        !closing || (topic !== 'repair' && recent.some((x) => x.body === closing))
          ? response(actor, recent, guarded, 'close')
          : closing
      if (topic === 'repair') {
        e.body = fresh(
          [
            closing,
            '我刚才急着解释，没给你留空。你说吧。',
            '我愿意再听一次。咱们不用急着和好。',
            '咱俩慢慢来。能说到这儿，我已经没那么紧张了。',
          ],
          recent,
        )
        code = 'repair'
      }
      if (
        answer?.scene?.stance === 'guarded' &&
        topic !== 'repair' &&
        !recent.slice(-8).some((x) => x.initiative === '坚持立场')
      ) {
        e.body = fresh(
          [
            '我听见你不愿意了。可我话还没说完，先别替我下结论。',
            '等一下，我不想这件事就这样被带过去。',
            '听你这么一说，我有点生气。我说的和你听到的好像是两回事。',
          ],
          recent,
        )
        if (story) e.body = edge(actor, recent) || e.body
        e.initiative = '坚持立场'
        code = 'oppose'
      }
      e.scene = { lead, topic, phase: 'close' }
      e.wish = scene?.[6] || '下次想听听对方自己的经历。'
      e.note = guarded ? '有些地方我们还没说拢，我想先留着。' : '说到这里，我才明白自己为什么在意。'
    }
  } else if (!plan.opening && last) {
    e.body =
      last.sample && actor.name === '许不知'
        ? '我还真想听。就是你看过来的时候，我脑子里忙着找一句聪明话。'
        : pick(voice, recent)
    e.recall = last.id
    e.wish = '想让别人听到我自己的想法。'
    e.scene = { lead: who, topic: '', phase: 'close' }
  } else {
    const invitations = history.filter((x) => x.scene?.phase === 'invite')
    const used = invitations.map((x) => x.scene.topic)
    const own = invitations.filter((x) => x.who === who)
    const personal = Object.hasOwn(openings, actor.name) ? openings[actor.name] : []
    const pool = [...personal, ...bridges]
    const reused = new Set(recent.filter((x) => x.scene?.phase === 'invite').map((x) => x.recall))
    const memory = journal
      .filter(
        (x) =>
          x.from === peer &&
          x.at <= w.log.length - 3 &&
          !reused.has(x.id) &&
          !x.words.includes('「') &&
          w.log[x.at - 1].kind === 'speech' &&
          !['aside', 'close'].includes(w.log[x.at - 1].scene?.phase),
      )
      .sort(
        (a, b) => b.strain + resonance(actor, b.words) - (a.strain + resonance(actor, a.words)),
      )[0]
    const meeting = stateOf(w).meeting
    const revisit =
      memory &&
      (memory.meeting < meeting ||
        mood !== '试探' ||
        memory.strain >= 3 ||
        resonance(actor, memory.words) > 0 ||
        memory.at + 10 < w.log.length)
    let topic = pool.find((t) => !used.includes(t))
    const story = detail(actor, recent, last?.body || '')
    const freshStory = !recent.some((x) => x.body.includes(story))
    if (
      !topic ||
      (freshStory &&
        own.length &&
        own.at(-1)?.scene.topic !== 'personal' &&
        (mood === '亲近' || own.length % 2 === 1))
    ) {
      topic = freshStory
        ? 'personal'
        : pool.slice().sort((a, b) => used.lastIndexOf(a) - used.lastIndexOf(b))[0]
    }
    const replied = memory && history.some((x) => x.who === who && x.recall === memory.id)
    const recentRecalls = invitations.slice(-5).filter((x) => x.recall)
    if (revisit && (!last || (recentRecalls.length < 2 && !invitations.at(-1)?.recall))) {
      if (memory.strain >= 3 && !used.slice(-3).includes('distance')) topic = 'distance'
      else if (!used.slice(-3).includes('echo') || !last) topic = 'echo'
      else if (!replied && !used.slice(-3).includes('revisit')) topic = 'revisit'
    }
    if (relation?.state === '竞争') topic = 'distance'
    if (relation?.state === '联盟' && !recent.some((x) => x.body === story)) topic = 'personal'
    if (relation?.hurt || (mood === '戒备' && !used.slice(-3).includes('repair'))) topic = 'repair'
    const scene = exchanges[topic]
    e.body = scene?.[0] || story
    if (relation?.state === '竞争' && topic === 'distance') {
      e.body = '我发现咱俩好几次都想接同一个人的话。我有点怕自己的声音被盖过去，你呢？'
      e.initiative = '争取空间'
      code = 'oppose'
    }
    if (topic === 'personal') {
      e.initiative = mood === '亲近' ? '多说一点' : '谈起自己'
      const previousStory = own
        .slice()
        .reverse()
        .find((x) => x.scene.topic !== 'personal' && resonance(actor, x.body))
      if (previousStory && !reused.has(previousStory.id)) e.recall = previousStory.id
    }
    if (last && links[topic] && used.length % 3 !== 0) e.body = links[topic] + e.body
    if (topic === 'repair') {
      code = 'repair'
      e.body = fresh(
        [
          e.body,
          '有句话我一直没听明白。你愿意和我再谈一遍吗？',
          '刚才跟你说话我有点绷着。我想缓口气，重新开始。',
          '我有点担心我们越说越远。先听你讲讲，好吗？',
        ],
        recent,
      )
    }
    if (
      revisit &&
      !e.initiative.includes('争取') &&
      ['echo', 'repair', 'distance', 'revisit'].includes(topic)
    ) {
      const excerpt = memory.words.length > 32 ? memory.words.slice(0, 31) + '…' : memory.words
      if (!recent.slice(-10).some((x) => x.body.includes('「')))
        e.body =
          '你' +
          (memory.meeting < meeting
            ? '第' + memory.meeting + '次聚会时'
            : w.log.length - memory.at > 15
              ? '之前'
              : '刚才') +
          '说「' +
          excerpt +
          '」' +
          e.body
      e.recall = memory.id
      e.initiative = topic === 'repair' || topic === 'distance' ? '重谈分歧' : '想起旧话'
    }
    e.scene = { lead: who, topic, phase: 'invite' }
    e.wish = scene?.[6] || '我想让对方也看见我的这一面。'
  }
  const ref = e.recall && w.log.find((x) => x.id === e.recall)
  e.notice = ref
    ? (w.people.find((p) => p.id === ref.who)?.name || '') + '说过这句。'
    : '我想找个机会开口。'
  if (!invitation && last && e.scene?.phase === 'aside' && mind.energy < 45) {
    e.kind = 'gesture'
    e.body = fresh(
      [
        '抬了抬手，停了一下，又把手放回膝盖上。',
        '坐直了些，嘴唇动了动。',
        '刚要说话，转头去看身边的人。',
        '清了清嗓子，没往下说。',
        '把椅子往前移了半寸。',
        '松开交握的双手，轻轻点了一下头。',
        '往前探了探身，又靠回椅背。',
        '攥住衣角，缓缓吐了口气。',
        '手指在膝头敲了两下，停住了。',
      ],
      recent,
      who.charCodeAt(0),
    )
    e.initiative = '欲言又止'
    code = 'pause'
  } else if (
    !invitation &&
    plan.opening &&
    last &&
    runner &&
    !recent.slice(-9).some((x) => x.kind === 'silent') &&
    mind.heat >= 23
  ) {
    e.kind = 'silent'
    e.body = '和' + runner.name + '同时吸了一口气，彼此看了一眼，屋里静了几秒。'
    e.to = runner.id
    e.gaze = runner.id
    e.initiative = '让出话头'
    e.scene = undefined
    e.recall = undefined
    code = 'pause'
  }
  const varied = vary(e, plan, history)
  if (varied) {
    code = varied
    e.notice = e.recall ? '有件事我还记得。' : '想在这里说件自己的事。'
  }
  if (
    !invitation &&
    e.kind === 'speech' &&
    history.some((x) => x.body === e.body) &&
    !e.scene &&
    !e.recall &&
    code === 'share'
  ) {
    const other = detail(actor, history)
    if (!history.some((x) => x.body === other)) e.body = other
  }
  socialBeat(w, e, code)
  e.note ??=
    mood === '戒备'
      ? '我还有点防备，不敢一下说太多。'
      : mood === '亲近'
        ? '和这个人说话，我能放松些。'
        : e.wish
  return e
}
