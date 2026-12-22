import type { Beat, Role } from './engine.ts'

const styles: Record<string, string> = {
  蓝妈妈:
    '操心、护短，盯着谁没吃饭、谁脸色不好。嘴上说随便，手已经伸过去了。被质疑时先摆事实，急了抢话。少说自己在担心什么。',
  韩教育:
    '在自己的领域讲究分寸和名实，会纠正用词，拿课堂上的规矩反驳。轮到自己的私事就绕开、停顿，或客客气气把门关上。',
  曹人类:
    '咬住别人话里一个字追问，爱抬杠找例外，把自己的事绕成普遍道理。可以连着追两句，别每次都认错。',
  高热忱: '快、热心、好替人张罗，别人还没说完就给具体办法。被拒绝会有点挂不住，嘴硬或转去帮别人。',
  权灵感:
    '耳朵尖，抓漏洞、开玩笑，偶尔尖刻得让人下不来台。被问到自己会岔开，玩笑说完就停，绝不解释笑点。',
  董英才:
    '先问时间、谁定的、凭什么、谁负责。结论短硬，讨厌含糊。别人碰到底线会冷下来，未必给台阶。',
  许不知:
    '有时没跟上，有时被一个毫不相干的细节吸引。会突然问游戏、女友或一件小事，答非所问，说半句也行。',
  张孤单:
    '很在意谁被漏掉了。先看别人的动作，迟疑着补一句，偶尔把积了很久的委屈冷不丁顶回去。说小事，少剖白。',
  带领者:
    '只向全组轻轻放下一句有画面、留白的观察，或一个无声动作。像看见一扇半掩的窗。不要点人、提问、解释寓意、劝导、邀请发言或布置任务。to 必须为 *。',
}
export const observer = (p: Role) => p.name === '带领者' && !p.player
export function intervention(today: Beat[]) {
  const last = today.at(-1)
  if (
    !last ||
    today.length < (last.autonomous ? 6 : 14) ||
    last.scene?.phase === 'invite' ||
    last.scene?.phase === 'answer'
  )
    return false
  const group = today.slice(-5)
  return (
    group.filter((e) => e.kind !== 'speech').length >= 2 ||
    group.filter(
      (e) =>
        e.scene?.stance === 'guarded' ||
        /打断|下结论|我不同意|别替|生气|不许|闭嘴|凭什么|没资格|轮不到/.test(e.body),
    ).length >= 2 ||
    group.filter((e) => /[？?]/.test(e.body)).length >= 4
  )
}
export function observation(history: Beat[]) {
  const pool = [
    '两把椅子挨得这么近，中间倒像隔了一条河。',
    '好几只手都握着门把，门还没开。',
    '刚才那阵风过去了，帘子还在动。',
    '水面上有好几圈波纹，碰在一起了。',
    '一屋子的话，门口还站着半句。',
    '灯下有两个影子，叠在了一起。',
    '那根弦绷得很细了。',
  ]
  return (
    pool.find((line) => !history.slice(-140).some((e) => e.body === line)) || '窗缝里漏进来一点风。'
  )
}
// A side detail can be more compelling to this particular listener than the main subject.
const interests: Record<string, RegExp> = {
  蓝妈妈: /饭|吃|汤|孩子|女儿|身体|累|家里|母亲|照顾|妈妈|儿子/,
  韩教育: /迟到|时间|老师|教|同学|规矩|决定|应该|学生|上课|要求/,
  曹人类: /我们|大家|别人|都说|一定|正常|应该|总是|所有|谁也/,
  高热忱: /电话|办法|帮|联系|难受|等人|着急|不舒服|没来|找不到/,
  权灵感: /笑|聪明|规矩|保证|有用|认真|正经|对不起|开会|结论/,
  董英才: /时间|迟到|负责|约好|决定|工作|请假|开会|迟了|分钟|答应/,
  许不知: /手机|游戏|名字|女友|女朋友|门口|声音|笑话|椅子|照片|电脑|钟/,
  张孤单: /一个人|空位|没人|忘了|没听见|没来|落下|认错|等我|先走|剩下/,
}
export function sideDetail(actor: Role, today: Beat[]) {
  const pattern = interests[actor.name]
  if (!pattern) return
  for (const e of today.slice(-6).reverse()) {
    if (
      e.who === actor.id ||
      e.kind !== 'speech' ||
      today.slice(-6).some((x) => x.recall === e.id && x.initiative === '抓住细节')
    )
      continue
    const word = e.body.match(pattern)?.[0]
    if (word) return { word, id: e.id, who: e.who, words: e.body.slice(0, 100) }
  }
}
// Interpretations of the intake notes and annotated scenes, not diagnoses.
const defenses: Record<string, [string, string, string]> = {
  蓝妈妈: [
    '对方不接话，容易听成嫌你做得不够',
    '急着补救，细数自己做过什么，越被嫌烦越解释',
    '嘴上说不管，还是把东西往对方那边推',
  ],
  韩教育: [
    '别人替你定好日子或说这是好事，你听成催促',
    '把私事说成原则，客气地拖延，问清条件却不表态',
    '不再讲教师该怎样，勉强承认自己还没答应',
  ],
  曹人类: [
    '别人说我们、大家，担心自己被排除或归类',
    '挑概念漏洞，把想加入藏在质疑里，别人追问就举反例',
    '不再辩定义，试探自己刚才有没有被算进去',
  ],
  高热忱: [
    '别人拒绝帮助时，容易误会成连你这个人也讨厌',
    '抢着替人解释，嘴硬说顺手，忽然转去张罗别人的事',
    '收回伸出的手，等一等，或笨拙地补一句',
  ],
  权灵感: [
    '别人认真纠正你，容易以为又说错话了',
    '拿自己或现成的典故开涮，笑话没人接就迅速换人',
    '笑不出来时可以只问一句实际怎么办',
  ],
  董英才: [
    '听见失误或没办法，担心别人看出自己也不胜任',
    '搬出流程、书上说法或数字，把难堪改说成效率问题',
    '被看穿可能脸红、干笑，漏出一件自己没办好的事',
  ],
  许不知: [
    '听见为你好就像又被当成等着改造的小孩',
    '反问、装没听懂，转到擅长的工作或自己真感兴趣的细节',
    '忽然认真一点，敢说一个和别人不同的选择',
  ],
  张孤单: [
    '旁人彼此接话，容易疑心自己多余，尤其怕被评判偏心',
    '先附和，借别人或孩子的事试探，嘴上说算了心里还在等',
    '忽然追问对方凭什么评价，或者把那句我想说补完',
  ],
}
export function direction(
  actor: Role,
  today: Beat[],
  invited: boolean,
  mood: string,
  relation: string,
  growth: ReturnType<typeof import('./growth.ts').growth>,
) {
  const style = Object.hasOwn(styles, actor.name) ? styles[actor.name] : actor.persona
  if (observer(actor)) return { style, move: '留白' }
  const own = today.filter((e) => e.who === actor.id)
  const detail = sideDetail(actor, today)
  const recent = today.slice(-6)
  const repeats = recent.some((e) =>
    Array.from(e.body.matchAll(/[\u4e00-\u9fff]{2,3}/g)).some(
      ([word]) => recent.filter((r) => r.body.includes(word)).length >= 3,
    ),
  )
  const direct = today.at(-1)
  const question = direct?.to === actor.id && /[？?]/.test(direct.body)
  const canTurn =
    !invited &&
    !question &&
    recent.length >= 4 &&
    !recent.slice(-2).some((e) => e.initiative === '另起话头' || e.initiative === '抓住细节')
  const move = invited
    ? '先回应插话，可敷衍、拒答或反驳'
    : canTurn && detail
      ? '抓住细节'
      : canTurn && repeats
        ? '另起话头'
        : own.length % 3 === 1
          ? '只用口语短句表态，敷衍也得让人听得出在回哪句话'
          : '按自己的立场接话，不替上一个人总结'
  const defense = Object.hasOwn(defenses, actor.name) ? defenses[actor.name] : undefined
  if (!defense) return { style, move, detail }
  const [sensitive, shield, soften] = defense
  const last = recent.at(-1)
  const exposed =
    last?.to === actor.id &&
    /你应该|你怎么又|你又|你总是|凭什么|你必须|你就是|你根本/.test(last.body)
  const pressure =
    exposed ||
    relation === '戒备' ||
    ['失落', '紧张', '委屈', '恼火', '心虚', '难堪'].includes(mood)
  const unfinished = today
    .slice(-18, -3)
    .reverse()
    .find(
      (e) =>
        e.who !== actor.id &&
        e.to === actor.id &&
        !today
          .slice(today.indexOf(e) + 1)
          .some((x) => x.who === actor.id && (x.to === e.who || x.recall === e.id)),
    )
  const returnTo =
    canTurn && unfinished && own.length > 0 && !recent.some((e) => e.initiative === '接回旧线')
  const wary = pressure || growth.phase === '重新试探'
  const safe = growth.phase === '相处自如' || growth.phase === '可以冒险'
  const impulse =
    wary && !safe
      ? shield
      : safe && wary
        ? soften
        : '留意眼前这个人，允许自己有和惯常形象不同的反应。'
  const action = invited
    ? move
    : returnTo
      ? '接回旧线'
      : canTurn && repeats
        ? '另起话头'
        : exposed
          ? '有点刺耳，先弄清对方在说什么，也可以暂时不答'
          : recent.slice(-3).every((e) => e.body.length > 22)
            ? '极短反应，十字以内，也可只做一个动作'
            : move
  return {
    style: wary && !safe ? style : actor.persona.slice(0, 110),
    move: question && !invited ? '接住对方刚问的事，允许回避，但不要丢下问题直接换故事' : action,
    sensitive: wary ? sensitive : undefined,
    impulse,
    detail: action === '抓住细节' ? detail : undefined,
    unfinished: returnTo
      ? { id: unfinished.id, who: unfinished.who, words: unfinished.body.slice(0, 100) }
      : undefined,
  }
}
