import { paths, realms } from './catalog.ts'

export type Person = {
  name: string
  story: string[]
  age: number
  met: number
  trust: number
  affection: number
  debt: number
  rank: number
  goal: number
  mem: string[]
  origin: number
  path: number
  alive: boolean
}
function person(story: string[], origin: number, i: number): Person {
  return {
    name: story[0],
    story,
    age: +story[1],
    met: 0,
    trust: 0,
    affection: 0,
    debt: 0,
    rank: 10,
    goal: 0,
    mem: [],
    origin,
    path: (i + origin * 6) % paths.length,
    alive: true,
  }
}
export function fresh() {
  return {
    name: '远行者',
    day: 1,
    coins: 6,
    food: 5,
    water: 5,
    hp: 6,
    path: -1,
    rank: 9,
    strain: 0,
    quests: 0,
    acts: 0,
    proof: false,
    visited: [] as number[],
    party: '',
    home: 0,
    worlds: realms.map((r, i) => ({
      day: 1,
      chapter: 0,
      last: 0,
      stock: 5,
      condition: 6,
      upgrade: 0,
      standing: 0,
      flags: [] as boolean[],
      people: r.people.map((p, j) => person(p, i, j)),
      history: [] as string[],
    })),
    run: null as null | {
      id: number
      step: number
      help: boolean
      skill: boolean
      secret: boolean
      rest: boolean
      aid: boolean
      guest: string
      partner: string
      request: string
      local: boolean
      greeting: string
    },
    log: [] as string[],
  }
}
export type Game = ReturnType<typeof fresh>
export const people = (s: Game) => s.worlds.flatMap((w) => w.people)
export function episode(s: Game, i: number) {
  const w = s.worlds[i],
    r = realms[i]
  if (w.chapter < r.episodes.length) return r.episodes[w.chapter]
  const n = w.chapter - r.episodes.length
  const p = cast(s, i)[0]
  if (n % 3 === 1)
    return [
      '旧债 · ' + (n + 1),
      p.name +
        '带着一份旧账本来找你。' +
        (w.flags[0]
          ? '第一批受过帮助的人想要回报据点。'
          : '当年被拒之门外的人要求赔偿。'),
      '清点遗留物资',
      '按家庭分发',
      '优先抵扣自己的债务',
      '居民们开设了互助仓库',
      '清算引发了新的争端',
    ]
  if (n % 3 === 2)
    return [
      '归乡 · ' + (n + 1),
      p.name +
        '等在' +
        r.base +
        '外。远行的人们带着孩子回来了，却发现旧居已被占据。',
      '安置归乡的居民',
      '修建新居',
      '出售空地',
      '街区多了一所学校',
      '无家可归的人再次离开',
    ]
  return [
    '归途委托 · ' + (n + 1),
    p.name +
      '留下一封信。「' +
      r.base +
      '附近又有人失去联系。沿着旧标记走，我把地图放在门口了。」',
    '护送失联的旅人',
    '开放救援路线',
    '把地图卖给商会',
    '救援线延伸到远方',
    '旅人被收取高额路费',
  ]
}
export function cast(s: Game, i: number) {
  const w = s.worlds[i],
    n = realms[i].people.length
  const first = w.people[(2 * w.chapter) % n]
  const second = w.people[(2 * w.chapter + 1) % n]
  return [
    first,
    w.people.find((q) => q.name === s.run?.partner) ??
      (second.alive ? second : w.people.find((q) => q.alive && q !== first)!),
  ]
}
export function status(s: Game, i: number) {
  const w = s.worlds[i]
  return w.standing < 0
    ? '物资封锁'
    : w.standing >= 3
      ? '自由城邦'
      : w.standing > 0
        ? '互助聚落'
        : '临时据点'
}
export const power = (s: Game) => 1 + Math.floor((9 - s.rank) / 3)
const boons = [
  '维护当地设备',
  '补充食物',
  '降低失控值',
  '获得界币',
  '恢复健康',
  '补充饮水',
]
const kinds = [0, 1, 2, 3, 4, 2, 0, 4, 2, 3, 3, 0, 4, 5, 1, 2, 0, 1, 2, 3, 4, 5]
// Each path pairs its power with a concrete deed in the same completed episode.
const deeds = [
  '完成当地专属行动',
  '帮助委托人',
  '追查隐藏线索',
  '与旅客交易',
  '分享成果',
  '接受同行者支援',
]
const vocation = [
  0, 1, 2, 3, 4, 5, 2, 5, 1, 4, 3, 0, 1, 0, 4, 5, 0, 3, 2, 2, 5, 4,
]
export function deed(s: Game) {
  return deeds[vocation[s.path]]
}
export function ability(s: Game) {
  return paths[s.path][11] + ' · ' + boons[kinds[s.path]] + ' +' + power(s)
}
export function trial(s: Game) {
  const n = 10 - s.rank,
    count = Math.min(3, Math.ceil(n / 3))
  return {
    ready:
      s.acts >= n &&
      s.visited.length >= count &&
      s.quests >= n &&
      (n === 1 || s.proof),
    text:
      '施展「' +
      paths[s.path][11] +
      '」' +
      s.acts +
      '/' +
      n +
      ' 次 · 完成副本 ' +
      s.quests +
      '/' +
      n +
      ' · 涉足世界 ' +
      s.visited.length +
      '/' +
      count +
      (n === 1
        ? ''
        : ' · ' + (s.proof ? '✓ ' : '还需在同一副本施展能力并') + deed(s)),
  }
}
function remember(s: Game, p: Person, msg: string) {
  p.mem.unshift('第 ' + s.worlds[p.origin].day + ' 日　' + msg)
}
function tick(s: Game, days: number) {
  s.day += days
  s.worlds.forEach((w, i) => {
    const r = realms[i]
    w.day += days * r.rate
    for (const p of w.people) {
      if (!p.met || !p.alive) continue
      const elapsed = w.day - p.met
      while (
        p.goal < 3 &&
        elapsed >= [8, 28, 65][p.goal] * (p.trust > 0 ? 1 : 2)
      ) {
        p.rank--
        p.goal++
        const event =
          p.story[3 + p.goal] + '，成为' + paths[p.path][10 - p.rank]
        remember(s, p, event)
        w.history.unshift('第 ' + w.day + ' 日　' + p.name + ' · ' + event)
        if (p.goal === 3 && p.trust > 0) w.standing++
      }
    }
  })
}
export type Option = {
  id: string
  label: string
  hint: string
  blocked: string
  apply: () => void
}
export function options(s: Game, idx: number) {
  const run = s.run,
    i = run?.id ?? idx,
    w = s.worlds[i],
    r = realms[i],
    e = episode(s, i),
    [a, b] = cast(s, i)
  const list: Option[] = []
  const add = (
    id: string,
    label: string,
    hint: string,
    apply: () => void,
    blocked = '',
  ) => list.push({ id, label, hint, apply, blocked })
  const record = (line: string) =>
    s.log.unshift('中枢 ' + s.day + ' 日　' + line)
  const spend = (n: number) => (s.coins < n ? '界币不足' : '')
  const companion = people(s).find((p) => p.name === s.party)
  const cap = 6 + w.upgrade * 2
  if (!run) {
    add(
      'enter',
      '进入副本',
      e[2] + ' · 通关至少获得 4 界币',
      () => {
        const n = w.chapter
        const guest =
          w.people[r.people.length + n] ??
          person(
            [
              '旅客' + r.code + '-' + (n + 1),
              String(20 + ((n * 7 + i) % 40)),
              ['流动商贩', '失业信使', '流浪艺人'][n % 3],
              '一路跟随难民迁徙，想靠自己的手艺立足。',
              '凑齐路费',
              '开设摊位',
              '买下店面',
            ],
            i,
            n + 10,
          )
        const old = w.people
          .filter((p) => p.met && p.alive && p.name !== s.party)
          .sort(
            (x, y) => y.affection - x.affection || y.mem.length - x.mem.length,
          )[0]
        const greeting = old
          ? old.name +
            ' · 「' +
            (old.trust < 0
              ? '上次的账我还记得。别靠太近。'
              : old.goal
                ? '你走后我已经' +
                  old.story[3 + old.goal] +
                  '了。再同行一程吧。'
                : '没想到这么快又见面了。') +
            '」'
          : ''
        s.run = {
          id: i,
          step: 0,
          help: false,
          skill: false,
          secret: false,
          rest: false,
          aid: false,
          guest: guest.name,
          partner: b.name,
          request: w.chapter >= r.episodes.length ? e[2] : a.story[4],
          local: false,
          greeting,
        }
        for (const p of [a, b, guest])
          if (!p.met) {
            p.met = w.day
            remember(s, p, '在「' + e[0] + '」遇见' + s.name)
          }
        if (!w.people.includes(guest)) w.people.push(guest)
        record('进入' + r.name + ' · ' + e[0])
      },
      s.path < 0 ? '先选择途径' : s.hp < 2 ? '先在基地休整' : '',
    )
    add(
      'rest',
      '基地休整',
      '度过 7 日 · 健康回满，失控 −3，获得 ' + (2 + s.home) + ' 界币',
      () => {
        tick(s, 7)
        s.hp = 6
        s.strain = Math.max(0, s.strain - 3)
        s.coins += 2 + s.home
        record('休整七日，各世界时间继续流动')
      },
    )
    add(
      'buy',
      '采购口粮',
      '2 界币 · 食物和饮水各 +4',
      () => {
        s.coins -= 2
        s.food += 4
        s.water += 4
      },
      spend(2),
    )
    add(
      'base',
      '扩建基地',
      '8 界币 · 每次休整收入 +1',
      () => {
        s.coins -= 8
        s.home++
      },
      s.home >= 3 ? '已满级' : spend(8),
    )
    add(
      'stock',
      '补充' + r.supply,
      '2 界币 · +5',
      () => {
        s.coins -= 2
        w.stock += 5
      },
      spend(2),
    )
    add(
      'repair',
      '恢复' + r.risk,
      '2 界币 · 恢复至 ' + cap,
      () => {
        s.coins -= 2
        w.condition = cap
      },
      w.condition === cap ? '已完好' : spend(2),
    )
    add(
      'upgrade',
      r.build,
      '6 界币 · ' + r.risk + '上限 +2 并回满，降低通行损耗',
      () => {
        s.coins -= 6
        w.upgrade++
        w.condition = cap + 2
      },
      w.upgrade >= 2 ? '已满级' : spend(6),
    )
    if (s.path < 0)
      paths.forEach((p, j) =>
        add('path' + j, p[0], p[1], () => {
          s.path = j
          record('觉醒' + p[0] + '途径')
        }),
      )
    else if (s.rank > 0)
      add(
        'rise',
        '晋升 · ' + paths[s.path][11 - s.rank],
        trial(s).text,
        () => {
          s.rank--
          s.acts = s.quests = 0
          s.proof = false
          s.visited = []
          s.strain = 0
          record('晋升序列 ' + s.rank + ' · ' + paths[s.path][10 - s.rank])
        },
        trial(s).ready ? '' : '经历不足',
      )
    for (const p of people(s).filter((p) => p.met && p.alive)) {
      if (p.debt > 0)
        add(
          'favor' + p.name,
          '请托补给',
          '消耗 1 人情，食物和饮水各 +2',
          () => {
            p.debt--
            s.food += 2
            s.water += 2
            remember(s, p, '我寄出了两份口粮，算是还了你的人情')
          },
        )
      if (p.trust < 1)
        add(
          'letter' + p.name,
          '寄出物资与信件',
          '食物和饮水各 −1 · 信任 +1，度过一天',
          () => {
            s.food--
            s.water--
            p.trust++
            tick(s, 1)
            remember(
              s,
              p,
              p.trust > 0
                ? '我想再给你一次机会。下次一起走吧。'
                : '物资收到了。过去的事我还需要时间。',
            )
          },
          s.food < 1 || s.water < 1 ? '口粮不足' : '',
        )
      if (p.name === s.party)
        add('leave', '暂别' + p.name, '送回故乡', () => {
          s.party = ''
          remember(s, p, '在中枢告别')
        })
      else
        add(
          'join' + p.name,
          '邀请同行',
          '跨世界支援 · 取代当前同伴',
          () => {
            s.party = p.name
            remember(s, p, '成为穿行者，跟随' + s.name)
          },
          p.trust < 1 ? '需要信任' : p.rank > 9 ? '尚未觉醒' : '',
        )
    }
    return list
  }
  const guest = w.people.find((p) => p.name === run.guest)!
  if (!run.local) {
    if (i === 0)
      add(
        'local',
        '拆解废车',
        '车况 −1 · 回收燃油 +3',
        () => {
          w.condition--
          w.stock += 3
          run.local = true
          record('拆解旧车，虹吸出三桶燃油')
        },
        w.condition < 2 ? '车况不足' : '',
      )
    if (i === 1)
      add(
        'local',
        '对照守夜人手记',
        '揭开隐藏线索后，按规矩行事可恢复 2 理智',
        () => {
          w.condition = Math.min(cap, w.condition + 2)
          run.local = true
          record('手记上的字迹浮现，你避开了幻听')
        },
        !run.secret ? '需要先追查隐藏线索' : '',
      )
    if (i === 2)
      add(
        'local',
        '义体超频',
        '电量 −1 · 本次通行不损耗义体，失控 +1',
        () => {
          w.stock--
          s.strain++
          run.local = true
          record('接入下城电网，义体进入超频状态')
        },
        run.step === 2
          ? '已经通过'
          : !w.stock
            ? '电量不足'
            : s.strain >= 5
              ? '失控临界'
              : '',
      )
  }
  const advance = () => {
    tick(s, 1)
    run.step++
  }
  if (!run.skill)
    add(
      'skill',
      paths[s.path][11],
      ability(s) + ' · 失控 +1' + (run.step < 2 ? '，本次通行损耗 −1' : ''),
      () => {
        run.skill = true
        s.acts++
        s.strain++
        const k = kinds[s.path],
          n = power(s)
        if (k === 0) w.condition = Math.min(cap, w.condition + n)
        if (k === 1) s.food += n
        if (k === 2) s.strain = Math.max(0, s.strain - n)
        if (k === 3) s.coins += n
        if (k === 4) s.hp = Math.min(6, s.hp + n)
        if (k === 5) s.water += n
        record(ability(s))
      },
      s.strain >= 5 ? '失控临界，回基地休整' : '',
    )
  if (companion && !run.aid)
    add(
      'aid',
      companion.name + ' · 支援',
      '带来当地补给 +' + (11 - companion.rank),
      () => {
        run.aid = true
        w.stock += 11 - companion.rank
        companion.affection++
        remember(s, companion, '一起探索' + r.name)
      },
    )
  if (!run.secret)
    add(
      'secret',
      '追查隐藏线索',
      '饮水 −1 · 揭开当地秘密，通关额外 +2 界币',
      () => {
        s.water--
        run.secret = true
        record(secrets[i][w.chapter % secrets[i].length])
      },
      !s.water ? '缺少饮水' : '',
    )
  if (!run.rest)
    add(
      'trade',
      '与' + guest.name + '交易',
      '1 界币 · 口粮各 +1，' + r.supply + ' +2',
      () => {
        run.rest = true
        s.coins--
        s.food++
        s.water++
        w.stock += 2
        guest.trust++
        guest.debt++
        remember(s, guest, '你付了第一笔路费')
      },
      spend(1),
    )
  if (run.step === 0) {
    add(
      'help',
      '帮' + a.name + run.request,
      '食物 −1 · 信任 +2，降低通行损耗',
      () => {
        s.food--
        a.trust += 2
        a.affection++
        a.debt++
        run.help = true
        remember(s, a, '你帮我' + run.request)
        advance()
      },
      s.food < 1 ? '缺少食物' : '',
    )
    add('take', '征用' + a.name + '的物资', r.supply + ' +3 · 信任 −2', () => {
      w.stock += 3
      a.trust -= 2
      remember(s, a, '你拿走了我的最后一份物资')
      advance()
    })
    add('pass', '各走各的路', '不消耗物资', () => {
      remember(s, a, '你没有停下')
      advance()
    })
  } else if (run.step === 1) {
    const loss =
      i === 2 && run.local
        ? 0
        : Math.max(
            0,
            3 -
              w.upgrade -
              Number(run.help) -
              Number(run.skill) -
              Number(w.flags[0] === true),
          )
    const cost = w.standing < 0 ? 3 : 2
    add(
      'drive',
      e[2],
      r.supply +
        ' −' +
        cost +
        ' · ' +
        r.risk +
        ' −' +
        loss +
        ' · 食物、饮水各 −1',
      () => {
        w.stock -= cost
        w.condition -= loss
        s.food--
        s.water--
        b.trust++
        remember(s, b, '与你一起完成了「' + e[2] + '」')
        advance()
      },
      !s.food || !s.water
        ? '缺少口粮'
        : w.stock < cost
          ? '补给不足'
          : w.condition <= loss
            ? r.risk + '不足'
            : '',
    )
    add(
      'risk',
      '冒险绕行',
      '健康 −2 · ' +
        b.name +
        (b.trust < 0 && w.people.indexOf(b) % 2 === 1 ? '将遇难' : '负伤'),
      () => {
        s.hp -= 2
        b.alive = b.trust >= 0 || w.people.indexOf(b) % 2 === 0
        b.trust--
        remember(s, b, b.alive ? '绕行时受了伤' : '未能走出险境')
        if (!b.alive && s.party === b.name) s.party = ''
        advance()
      },
      s.hp <= 2 ? '健康不足' : '',
    )
  } else {
    for (const good of [true, false]) {
      const reward = 4 + Number(run.secret) * 2 + (good ? 0 : 3)
      add(
        good ? 'share' : 'sell',
        e[good ? 3 : 4],
        '界币 +' + reward + ' · 声望 ' + (good ? '+1' : '−1'),
        () => {
          w.flags.push(good)
          w.standing += good ? 1 : -1
          if (b.alive) {
            b.trust += good ? 1 : -1
            b.affection += Number(good)
            remember(s, b, e[good ? 5 : 6])
          }
          if (i === 0 && w.chapter === 2) {
            const lin = w.people[0]
            lin.affection += good ? 3 : -2
            lin.trust += good ? 2 : -2
            remember(s, lin, e[good ? 5 : 6])
          }
          tick(s, 1)
          w.last = w.day
          w.chapter++
          s.quests++
          if (
            run.skill &&
            [run.local, run.help, run.secret, run.rest, good, run.aid][
              vocation[s.path]
            ]
          )
            s.proof = true
          if (!s.visited.includes(i)) s.visited.push(i)
          s.coins += reward
          s.run = null
          const result =
            e[0] + ' · ' + e[good ? 5 : 6] + '　+' + reward + ' 界币'
          w.history.unshift('第 ' + w.day + ' 日　' + result)
          record(result)
        },
      )
    }
  }
  add('retreat', '撤回中枢', '损失 1 健康，保留相遇与消耗，任务可重试', () => {
    s.hp--
    tick(s, 1)
    s.run = null
    record('撤离' + e[0])
  })
  return list
}
export const secrets = [
  [
    '手套里的旧照片背面写着北岸频率 71.5。',
    '药箱上有北岸仓库的封条，撤离令早已下达。',
    '呼号后藏着一句「晚晚，回家」。',
    '热井底部有一张标注人工遮光带的地图。',
    '当年的车站已经印上新发行的邮票。',
  ],
  [
    '船票背面印着明天的日期。',
    '镜子里的歌手左手没有影子。',
    '第十三下来自旅社地下的另一座钟。',
  ],
  [
    '断手记住了街区的第一场雪。',
    '失踪名单的签发者正是闻舟。',
    '塔底的备用电源足以支撑两座城。',
  ],
]
