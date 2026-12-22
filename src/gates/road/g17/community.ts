import { actor, type Point, type Road } from '../types.ts'
import { dist, limit } from '../simGeometry.ts'
import { places, center, inside } from './route.ts'
import { goods, residents, stageNames, temperament } from './residents.ts'

export const ticksPerHour = 15 * 60
const deadlines = [8, 16, 27, 34, 45]
const needs = [2, 2, 1, 2, 2]
const rounds = 48
export const target = (from: number) => (from + 1) % 5
const results = [
  [
    '余青把两枚电芯接进冷柜，保住了整批药。柳禾的车上多了一箱急救包。',
    '余青把最后的冰留给了孩子们。冷柜里的药失效了，急救所改为手工配药。',
  ],
  [
    '宋遥拿到了足够的止血药，救下两个困在浮冰上的人。他们带回了一截译码带。',
    '药包没赶上破冰。宋遥撤下浮桥引导灯，只让车队低速过湖。',
  ],
  [
    '简舟读懂了井下敲击声，周砚找到了备用管线。泵房多出一件保温芯。',
    '信号里缺了一段，周砚只好先停泵检查。北岸要再等一班车。',
  ],
  [
    '苏葵接通了候车室的暖气。陈序把最后一排座椅让给了返乡的老人。',
    '暖气迟迟没来。陈序关了候车室，拿通行印换了木柴。',
  ],
  [
    '白梨用通行印对上了旧底片，林晚从车窗倒影里认出了父亲。车队名册重新传回南线。',
    '通行印对不上车号，老骆拒绝在名册上签字。寻找失踪车队的事只能等下一班。',
  ],
]
const repeat = [
  ['冷柜恢复供电，急救所重新开始接收转诊。', '冷柜再次停摆，余青让车队先把药送往北岸。'],
  ['宋遥点亮浮桥灯，冰面恢复正常通行。', '冰上少了救援保障，巡航车队开始限速。'],
  ['井下中继恢复，矿工顺利换班。', '中继无人应答，热井被迫减产。'],
  ['热水回到北岸，夜班候车室通宵开放。', '值班员把煤炉搬去了检票厅，夜班候车室关闭。'],
  ['南北通行印核对完毕，新一批补给车辆获准出发。', '路条不足，车队推迟了补给。'],
]
export const dayOf = (h: number) => Math.floor((h + 8) / 24) + 1
export const stamp = (h: number) =>
  '第 ' + dayOf(h) + ' 天　' + String((Math.floor(h) + 8) % 24).padStart(2, '0') + ':00'
type Transit = { from: number; to: number; start: number; end: number; load: number }
type Entry = { h: number; site: number; line: string; kind: 'news' | 'goods' | 'story' }
const freshPerson = (id: number) => {
  const p = residents[id]
  return {
    at: p.home,
    journey: null as Transit | null,
    job: p.craft,
    stage: 0,
    work: 0,
    rest: 0,
    ties: p.bonds.map((b) => b[2]),
    notes: [] as string[],
    lastRun: -99,
    extra: false,
  }
}
const freshHero = () => ({
  met: [] as number[],
  asked: [] as number[],
  helped: -1,
  parcel: -1,
  from: -1,
  mem: {} as Record<number, string[]>,
})
function fresh() {
  return {
    version: 1,
    h: 0,
    ticks: 0,
    stocks: [3, 2, 2, 2, 3],
    received: [0, 0, 0, 0, 0],
    result: [0, 0, 0, 0, 0],
    people: residents.map((p) => freshPerson(p.id)),
    news: [
      { h: 0, site: 1, kind: 'news', line: '余青发来急电。今天 16 点前，急救所的冷柜需要两枚电芯。' },
    ] as Entry[],
    visitors: {} as Record<string, ReturnType<typeof freshHero>>,
    offline: true,
    episodes: [] as number[],
  }
}
type Data = ReturnType<typeof fresh>
export type ResidentPose = Point & { id: number; angle: number; moving: boolean }
type Store = Pick<Storage, 'getItem' | 'setItem'>
export class Community {
  data = fresh()
  hero = 'solo'
  away = 0
  error = ''
  private revision: string | null = null
  private key = ''
  private store?: Store
  private hiddenAt?: number
  private timeLeft = 0
  get visitor() {
    return (this.data.visitors[this.hero] ??= freshHero())
  }
  get hour() {
    return this.data.h
  }
  get now() {
    return (
      stamp(this.hour).slice(0, -2) +
      String(Math.floor((this.data.ticks * 60) / ticksPerHour)).padStart(2, '0')
    )
  }
  get phase() {
    return this.hour % rounds
  }
  get outcome() {
    return this.data.result
  }
  get story() {
    const i = deadlines.findIndex((h) => h > this.phase)
    const id = i === -1 ? 0 : i
    return {
      id,
      title: stageNames[id],
      to: target(id),
      need: needs[id],
      due: this.hour - this.phase + deadlines[id] + (i === -1 ? rounds : 0),
      count: i === -1 ? 0 : this.data.received[id],
    }
  }
  // One community per world line, with private conversations and carried goods per hero.
  attach(store: Store | undefined, line: string, hero: string, now = Date.now()) {
    this.hero = hero
    this.key = 'gates.road.g17.community.v1.' + line
    this.store = store
    if (!store) {
      this.error = '人物进度仅在本次游玩有效'
      return
    }
    try {
      this.revision = store.getItem(this.key)
      if (this.revision) {
        const { data, at, left } = JSON.parse(this.revision)
        if (
          data?.version !== 1 ||
          data.people?.length !== residents.length ||
          !Number.isSafeInteger(data.h) ||
          !Array.isArray(data.news) ||
          !data.visitors ||
          !Number.isFinite(at)
        )
          throw Error()
        this.data = data
        this.data.episodes ??= []
        this.timeLeft = Number.isFinite(left) ? left : 0
        this.catchUp(at, now)
      }
      this.save(now)
    } catch {
      this.data = fresh()
      this.store = undefined
      this.error = '无法读取沿途人物档案，已保留原记录'
    }
  }
  save(now = Date.now()) {
    if (!this.store) return
    try {
      if (this.store.getItem(this.key) !== this.revision) {
        this.error = '另一窗口已更新人物进度，请刷新后继续'
        this.store = undefined
        return
      }
      const value = JSON.stringify({ at: this.hiddenAt ?? now, left: this.timeLeft, data: this.data })
      this.store.setItem(this.key, value)
      this.revision = value
    } catch {
      this.error = '人物进度未能保存，请检查本机存储空间'
    }
  }
  hide(now = Date.now()) {
    this.hiddenAt ??= now
    this.save(now)
  }
  resume(now = Date.now()) {
    if (this.hiddenAt === undefined) return
    this.catchUp(this.hiddenAt, now)
    this.hiddenAt = undefined
    this.save(now)
  }
  private catchUp(at: number, now: number) {
    if (!this.data.offline) {
      this.timeLeft = 0
      return
    }
    const elapsed = Math.max(0, now - at) + this.timeLeft
    const hours = Math.min(rounds, Math.floor(elapsed / 60000))
    this.timeLeft = elapsed % 60000
    this.away = hours
    for (let i = 0; i < hours; i++) this.advance()
  }
  tick() {
    if (++this.data.ticks >= ticksPerHour) {
      this.data.ticks = 0
      this.advance()
    }
  }
  private broadcast(site: number, line: string, kind: Entry['kind'] = 'news') {
    const news = this.data.news
    news.unshift({ h: this.hour, site, line, kind })
    if (news.length > 90) news.pop()
  }
  private note(i: number, line: string) {
    const notes = this.data.people[i].notes
    notes.unshift(stamp(this.hour) + '　' + line)
    if (notes.length > 7) notes.pop()
  }
  private remember(i: number, line: string) {
    const list = (this.visitor.mem[i] ??= [])
    list.unshift(stamp(this.hour) + '　' + line)
    if (list.length > 6) list.pop()
  }
  private change(i: number, j: number, amount: number) {
    const index = residents[i].bonds.findIndex((b) => b[0] === j)
    const p = this.data.people[i]
    if (index >= 0) p.ties[index] = limit(p.ties[index] + amount, -4, 4)
  }
  private grow(id: number, n: number) {
    const p = this.data.people[id],
      r = residents[id]
    if (p.stage === 3) return
    p.work += n
    const need = [12, 31, 56][p.stage]
    if (p.work >= need) {
      const line = '完成了「' + r.goals[p.stage] + '」'
      p.work -= need
      p.stage++
      this.note(id, line)
      if (p.stage === 3) this.broadcast(p.at, r.name + line + '，现在开始带新人。')
    }
  }
  private receive(from: number, count: number, who: string, receiver: number) {
    const to = target(from),
      d = this.data
    d.received[from] += count
    this.note(receiver, '收到' + who + '送来的' + goods[from] + ' × ' + count)
    this.grow(receiver, 2)
    this.broadcast(
      to,
      who + '把' + goods[from] + ' × ' + count + '交给了' + residents[receiver].name + '。',
      'goods',
    )
    // A late consignment still helps local work, without reversing history.
    if (this.phase > deadlines[from]) d.stocks[to] = Math.min(8, d.stocks[to] + 1)
  }
  private send(id: number, to: number, load: number) {
    const d = this.data,
      p = d.people[id],
      r = residents[id]
    const hours = Math.ceil(Math.abs(places[p.at].y - places[to].y) / 475)
    const weather = (this.hour + id) % 7 === 0 || (d.result[1] < 0 && (to === 2 || p.at === 2))
    const delay = weather && temperament[r.temper].risk < 2 ? 2 : 0
    p.journey = { from: p.at, to, start: d.h, end: d.h + hours + delay + 1, load }
    p.job = (load ? '运送' + goods[p.at] : '返程') + ' · ' + places[to].name
    this.note(id, p.job)
    if (load)
      this.broadcast(
        p.at,
        r.name + '带着' + goods[p.at] + ' × ' + load + '前往' + places[to].name + '。',
        'goods',
      )
  }
  private courier(id: number) {
    const d = this.data,
      p = d.people[id],
      r = residents[id],
      home = r.home
    if (p.journey) {
      if (p.journey.end > d.h) return
      const { from, to, load } = p.journey
      p.at = to
      p.journey = null
      p.lastRun = d.h
      if (load) {
        const receiver = r.bonds[0][0]
        this.receive(from, load, r.name, receiver)
        this.change(id, receiver, 1)
        this.change(receiver, id, 1)
        this.grow(id, 6)
        this.note(id, '把' + goods[from] + '交给' + residents[receiver].name)
      }
      p.job = load ? '交接货物，等候回执' : '检查车况'
      return
    }
    if (p.at !== home) {
      if (d.h - p.lastRun >= 2) this.send(id, home, 0)
      else p.job = '帮忙整理' + places[p.at].name + '的货架'
      return
    }
    const traits = temperament[r.temper]
    const recipient = r.bonds[0][0]
    const willing = p.ties[0] + traits.sharing
    const onDuty = (d.h + 8) % 24
    if (onDuty < 5 || onDuty > 21) {
      if (willing < 4 || !p.extra) {
        p.job = '休整，等天亮出发'
        return
      }
    }
    const earliest = [3, 9, 17, 28, 35][home]
    const wait = traits.risk < 2 ? 4 : 2
    if ((d.h < earliest && !p.extra) || d.h - p.lastRun < wait) {
      p.job = r.craft
      return
    }
    if (d.stocks[home] < (willing >= 3 ? 1 : 2)) {
      p.job = '在仓库等补给'
      return
    }
    const size = Math.min(d.stocks[home], p.extra ? 2 : 1)
    d.stocks[home] -= size
    p.extra = false
    this.send(id, residents[recipient].home, size)
  }
  private duty(id: number) {
    const d = this.data,
      p = d.people[id],
      r = residents[id],
      traits = temperament[r.temper]
    const clock = (d.h + 8) % 24
    if (p.rest > 0) {
      p.rest--
      p.job = '吃饭换班'
      return
    }
    if ((clock + r.slot * 3) % 24 < 6) {
      p.job = '睡觉，轮班休息'
      return
    }
    const k = (Math.floor(d.h / 4) + r.slot) % 2
    const friend = r.bonds[k][0],
      other = d.people[friend]
    const nearby = other.at === p.at && !other.journey
    if (d.h % 4 === r.slot && nearby && other.rest === 0) {
      if (p.ties[k] < 0) {
        p.job = '和' + residents[friend].name + '核对旧账'
        this.change(id, friend, 1)
        this.note(id, '和' + residents[friend].name + '谈起往事，愿意再见一面。')
        return
      }
      if (traits.sharing + p.ties[k] >= 3) {
        p.job = '帮' + residents[friend].name + '一起' + residents[friend].craft
        this.grow(friend, traits.sharing + 1)
        this.change(friend, id, 1)
        this.note(friend, r.name + '过来搭了一把手。')
        this.grow(id, 1)
        return
      }
    }
    p.job = r.craft
    this.grow(id, traits.work)
    if ((d.h + r.slot * 2) % 7 === 0) {
      d.stocks[p.at] = Math.min(8, d.stocks[p.at] + 1)
      p.rest = 1
    }
    if (d.h % 9 === r.slot && !nearby) {
      const name = residents[friend].name
      p.job = '用短波联系' + name
      if (!other.journey) {
        this.change(id, friend, 1)
        this.note(id, '接到' + name + '的报平安电话。')
        this.note(friend, r.name + '询问了沿路近况。')
      }
    }
  }
  private resolve(i: number) {
    const d = this.data,
      ok = d.received[i] >= needs[i],
      to = target(i)
    d.result[i] = ok ? 1 : -1
    d.stocks[to] = limit(d.stocks[to] + (ok ? 1 : -1), 0, 8)
    if (ok) d.people[to * 4 + 3].extra = true
    const r = residents[i * 4 + 3],
      j = r.bonds[0][0]
    this.change(r.id, j, ok ? 1 : -2)
    this.change(j, r.id, ok ? 1 : -2)
    const line = (d.h <= rounds ? results : repeat)[i][ok ? 0 : 1]
    this.note(j, line)
    this.note(r.id, line)
    this.broadcast(to, line, 'story')
  }
  // Independent encounters are gated by things that actually happened on the
  // route. If a shift misses a condition, a later shift can still resolve it.
  private encounters() {
    const d = this.data,
      p = d.people
    const scene = (id: number, ready: boolean, cast: number[], line: string, reward: number) => {
      if (!ready || d.episodes.includes(id) || cast.some((n) => p[n].journey)) return
      d.episodes.push(id)
      for (const i of cast) {
        this.note(i, line)
        this.grow(i, 3)
        for (const j of cast) this.change(i, j, 2)
      }
      d.stocks[reward] = Math.min(8, d.stocks[reward] + 1)
      this.broadcast(reward, line)
    }
    scene(
      0,
      p[0].stage > 0 && p[9].stage > 0 && p[1].ties[0] >= 0,
      [0, 1, 9],
      '小满把一段敲门声转给林晚。老骆终于打开手套箱，交出了那张沾油的油票。背后写着冰湖的频率，还有一枚备用电芯。',
      0,
    )
    scene(
      1,
      p[6].stage > 0 && p[10].stage > 0 && d.result[1] > 0,
      [6, 10, 7],
      '简舟借柳禾的车把冰里捞出的药箱送回急救所。杜衡当着他的面撕了借条，留下能用的密封药包。',
      1,
    )
    scene(
      2,
      p[5].stage > 0 && p[8].stage > 0 && d.result[1] < 0,
      [5, 8],
      '浮桥熄灯后，邱野在风口守了一夜。宋遥照他的风速表找回一条小艇，第一次主动把航线图发给他。',
      2,
    )
    scene(
      3,
      p[12].stage >= 1 && p[14].stage >= 1 && d.result[2] > 0,
      [12, 14, 18],
      '祝宁把一排苗床移进检票厅。苏葵和陈序试着让热水沿苗床回流，终于省出一只保温芯。',
      3,
    )
    scene(
      4,
      p[16].stage > 0 && p[17].stage > 0 && d.result[4] > 0,
      [16, 17, 19],
      '白梨把底片举到灯下。韩冬认出了旧路卡的副手，主动在胡栗的地图上补出一条岔路，盖上了自己的通行印。',
      4,
    )
  }
  advance() {
    const d = this.data
    d.h++
    if (this.phase === 0) {
      d.received.fill(0)
      this.broadcast(1, '新的两日轮班开始，急救所正在征集电芯。')
    }
    for (const r of residents)
      if (r.slot === 3) this.courier(r.id)
      else this.duty(r.id)
    const i = deadlines.indexOf(this.phase)
    if (i >= 0) this.resolve(i)
    else this.encounters()
  }
  pose(id: number): ResidentPose {
    const p = this.data.people[id],
      r = residents[id],
      b = places[p.at],
      j = p.journey
    const time = this.hour + this.data.ticks / ticksPerHour
    const front = b.y - b.d / 2
    if (j) {
      const end = places[j.to]
      const t = (time - j.start) / (j.end - j.start)
      const startY = front - 11,
        endY = end.y - end.d / 2 - 11
      const y = startY + (endY - startY) * limit((t - 0.05) / 0.9, 0, 1)
      const path = center(y) + (endY > startY ? 6.4 : -6.4)
      const x =
        t < 0.05
          ? b.x + ((path - b.x) * t) / 0.05
          : t > 0.95
            ? path + ((end.x - path) * (t - 0.95)) / 0.05
            : path
      return {
        id,
        x,
        y,
        angle:
          t < 0.05
            ? Math.sign(path - b.x) * 1.57
            : t > 0.95
              ? Math.sign(end.x - path) * 1.57
              : endY > startY
                ? 0
                : Math.PI,
        moving: true,
      }
    }
    const rest = p.job.includes('休') || p.job.includes('睡')
    const swing = Math.sin(time * 2 + id),
      offset = rest ? 0 : swing * 1.15
    const local = p.at === r.home
    const x = b.x + [-2.7, 2.8, -b.side * 6, local ? 0 : b.side * 6][r.slot]
    const y = [b.y - 0.3, b.y - 1.7, front - 7, front - 11][r.slot] + offset
    return {
      id,
      x,
      y,
      angle: rest ? Math.PI : r.slot === 0 ? 1.7 : r.slot === 1 ? -1.7 : -b.side * 1.57,
      moving: !rest && Math.abs(swing) < 0.88,
    }
  }
  visible(s: Road): ResidentPose[] {
    const a = actor(s)
    return residents.flatMap((r) => {
      const point = this.pose(r.id)
      return dist(a, point) < (s.driving ? 68 : 32) && (!s.driving || !inside(point)) ? [point] : []
    })
  }
  nearby(s: Road, id: number) {
    const person = this.data.people[id]
    if (!person || s.driving || person.journey) return false
    const p = this.pose(id)
    return dist(s.hero, p) < 4.8 && inside(p) === inside(s.hero)
  }
  meet(s: Road, id: number) {
    if (!this.nearby(s, id)) return false
    const v = this.visitor
    if (!v.met.includes(id)) {
      v.met.push(id)
      this.remember(id, '第一次在' + places[this.data.people[id].at].name + '见面。')
    }
    return true
  }
  act(s: Road, id: number, action: 'ask' | 'help' | 'take' | 'give') {
    if (!this.meet(s, id)) return '走近对方再交谈。'
    const d = this.data,
      v = this.visitor,
      r = residents[id],
      p = d.people[id],
      home = p.at
    const name = r.name
    if (action === 'ask') {
      const first = !v.asked.includes(id)
      if (first) v.asked.push(id)
      const progress =
        p.stage === 3
          ? '手里的三件事都办成了。这条路，接下来该交给年轻人。'
          : '我眼下想' + r.goals[p.stage] + '。'
      if (first) return progress
      const relation = r.bonds[(Math.floor(d.h / 3) + r.id) % 2]
      const other = d.people[relation[0]]
      const name = residents[relation[0]].name
      return (
        progress +
        (other.journey
          ? name + '正在去' + places[other.journey.to].name + '的路上。'
          : name + '在' + places[other.at].name + '，这会儿应该在' + other.job + '。')
      )
    }
    if (action === 'help') {
      if (v.helped === dayOf(d.h)) return '今天已经帮过一次忙了，明天再来吧。'
      if (p.job.includes('睡')) return '先让对方睡一会儿。'
      v.helped = dayOf(d.h)
      this.grow(id, 5)
      d.stocks[home] = Math.min(8, d.stocks[home] + 1)
      d.people[home * 4 + 3].extra = true
      this.remember(id, '你帮' + name + '备好一份' + goods[home] + '，下一班车可以多装一份。')
      const reply = {
        热心: '太好了，我这就给他们捎个信。',
        谨慎: '账对上了。收据给你留一联。',
        好强: '我一个人也能弄好。你来了，倒是能早些出发。',
        务实: '这一班能少等半天。',
      }
      return reply[r.temper] + '下一班可以多带一份' + goods[home] + '。'
    }
    if (action === 'take') {
      if (v.parcel !== -1) return '先把手上的货送到。'
      if (d.stocks[home] < 1) return '货架空了，等下一班备好货。'
      if (r.temper === '谨慎' && !v.asked.includes(id))
        return '先把收件人和缘由问清楚，我不会随便把东西交出去。'
      d.stocks[home]--
      v.parcel = home
      v.from = id
      const line = '带上' + name + '交付的' + goods[home] + '，送到' + places[target(home)].name + '。'
      this.remember(id, line)
      return line
    }
    if (v.parcel === -1 || target(v.parcel) !== home) return '这批货不在这里交接。'
    const from = v.parcel
    this.receive(from, 1, '过路的你', id)
    this.remember(v.from, '你已将' + goods[from] + '交给' + name + '。')
    this.remember(id, '你送来了' + residents[v.from].name + '托付的' + goods[from] + '。')
    v.parcel = v.from = -1
    return '货收到了。我会给南北两头报个平安。'
  }
}
