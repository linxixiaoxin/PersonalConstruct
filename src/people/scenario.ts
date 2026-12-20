import { names } from '../model'
import { questions } from './questions'
import { cast, type Person } from './schema'
import { type Lens, moves } from './model'
import type { Action, Voice, Scenario, Seat } from './engine'
export const prompts: Record<Action, [string, string]> = {
  invite: ['邀请', '听到刚才这些话，你最想让我们明白什么？'],
  press: ['催促', '先别绕了，你现在就说说自己站在哪一边吧。'],
  wait: ['留白', '你可以暂时不回答。我愿意在这儿等一等。'],
}
// All dialogue is newly written for the exercise, separate from the book records.
const voices: Record<Person, Voice> = {
  L: {
    invite: '我怕我一着急就替你把话说完了。你能提醒我一下吗？',
    press: '一定要我选吗？我还没听明白另一边在担心什么。',
    wait: '谢谢。刚才光想着怎么帮忙，我也想理理自己的事。',
    repair: '这样说我就松一点了。我也会怕帮倒忙。',
    repeat: '我听见了。可我总得弄明白自己愿意做什么吧。',
    join: '我想帮你。你现在希望我做点什么，还是听着就好？',
  },
  H: {
    invite: '我说得慢一点可以吗？我还有个很怕被误会的地方。',
    press: '我一紧张就想答应你，等我想清楚再说好吗？',
    wait: '好，我刚才一直在想，要是我的想法跟你不一样呢？',
    repair: '刚才以为不马上回答就会让你失望。现在我想接着说了。',
    repeat: '你又问了一遍，我反而更在意你想听到哪个答案。',
    join: '我也有点紧张。你说的时候，我在这里听着。',
  },
  C: {
    invite: '我想先弄清楚，我们说的是同一件事吗？',
    press: '要站队，总得先说清这两边是怎么分出来的吧。',
    wait: '停下来倒有意思。你刚才也期待我先开口吗？',
    repair: '刚才那种问法，我只想找漏洞。现在可以讲讲我的顾虑了。',
    repeat: '这个问题又回来了。你还没听到的是什么？',
    join: '我有另一个解释。先听你怎么说，再看看我想得对不对。',
  },
  G: {
    invite: '我最先想到谁还没说过话。可能我自己也有点着急。',
    press: '我担心这么一分，有人从头到尾都插不上话。',
    wait: '我想等等看，先不开口会发生什么。',
    repair: '刚才我差点就替大家答了。让我只说我自己。',
    repeat: '我发现自己又在琢磨怎样回答你才满意。',
    join: '我有点想马上安慰你。你愿意听我说说刚才的感觉吗？',
  },
  Q: {
    invite: '我想知道，我说了这么多，有没有一句让你舒服一点？',
    press: '我能把两边都逗笑。真要选一边，我可得想想后果。',
    wait: '平时这时候我就会讲个笑话。今天试试先不接。',
    repair: '刚才我真想顶回去。现在我想知道你为什么那么急。',
    repeat: '这回我先不逗你了。你还想知道什么？',
    join: '我差点又想开玩笑。怕错过你的意思，能再说一点吗？',
  },
  D: {
    invite: '我想知道，今天这个决定最后由谁来负责。',
    press: '可以。我先问一句，作了选择之后谁来承担后果？',
    wait: '给我一点时间。我得分清这是我的需要，还是我惯常的做法。',
    repair: '刚才我忙着分清责任。你这么问，我也可以谈谈我的顾虑。',
    repeat: '再来一次，问题还在。我们要一起做的到底是哪件事？',
    join: '我刚才已经在心里替你下判断了。我想先跟你核对一下。',
  },
  X: {
    invite: '我也还说不准。能不能别急着把我的意思归成一类？',
    press: '你替我划了两边，那我能不能哪边都不站？',
    wait: '那我先听一会儿。等我想说了，我自己会开口。',
    repair: '刚才越催我越不想说。现在倒想告诉你，我卡在哪儿了。',
    repeat: '又轮到我了？我还想知道你自己会怎么选。',
    join: '我有点听不懂，能让我问一句吗？你不想答也行。',
  },
  Z: {
    invite: '我刚才点了头。其实还有半句跟你想的不一样。',
    press: '你这样问，我很容易顺着你选。我得想想自己要什么。',
    wait: '我有个画面，等一等，我在找合适的话。',
    repair: '我刚才想说都行。现在我想试着说说自己的主张。',
    repeat: '你又这样说，我开始担心，是不是我让大家等太久了？',
    join: '我听着有点难受，也可能是想起了我自己的事。你那边呢？',
  },
  T: {
    invite: '我在留意，刚才谁想说话却没找到机会。',
    press: '如果我先选了一边，其他人接下来会怎样说？',
    wait: '我们可以一起留意，等着的时候各自是什么感觉。',
    repair: '刚才大家很想有个答案。现在看看谁愿意先说说刚才的感觉。',
    repeat: '这句话再出现一次，大家有没有发现自己的反应变了？',
    join: '你愿意把刚才的话直接说给最想让他听见的那个人吗？',
  },
}
const lead = {
  hold: '……',
  challenge: '等一下。',
  care: '我听见了。',
  frame: '我先说说我的想法。',
  ask: '我想了想。',
  share: '说实话，',
}
export function bookScene(lens: Lens, n: number): Scenario {
  const seats = new Map<string, Seat>()
  for (const id of cast) {
    const state = lens.at(id)
    if (!state) continue
    seats.set(id, {
      name: names[id],
      voice: voices[id],
      context: names[id] + '这一夜较突出的做法是' + moves[state.move] + '。' + state.thought,
      source: state.proof,
      tone: lead[state.move],
    })
  }
  return {
    key: 'twelve/' + n,
    players: ['我', '伙伴'],
    seats,
    perception(observer, target) {
      const history = lens.history(observer as Person, target as Person)
      const last = history.at(-1)
      if (!last) return
      const prompt = questions
        .filter(
          ([a, b, id]) =>
            a === observer && b === target && history.some((item) => item.proof.includes(id)),
        )
        .at(-1)
      const memory = history.find((item) => prompt && item.proof.includes(prompt[2])) ?? last
      return {
        summary: names[observer] + '眼中的' + names[target] + ' · ' + memory.thought,
        source: memory.proof,
        reply: prompt?.[3],
      }
    },
  }
}
