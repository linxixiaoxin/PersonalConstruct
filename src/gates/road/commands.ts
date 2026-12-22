import { garage, pump, radio, supplies, generator, type Action, type Road, type Card } from './types.ts'

const verbs: [RegExp, string][] = [
  [/拉闸|拉下电闸|合闸|合上电闸|切断供电/, 'breaker'],
  [/下车|上车|登车|离开驾驶/, 'ride'],
  [/巡航|自动驾/, 'cruise'],
  [/掩护|支援|帮忙/, 'help'],
  [/吸引|声东击西|鸣笛|车笛|喇叭|音响|引开/, 'horn'],
  [/回避|闪避|翻滚/, 'dodge'],
  [/躲|找掩体|隐蔽/, 'cover'],
  [/攻击|开枪|射击|开火/, 'fire'],
  [/包扎|疗伤|绷带/, 'bandage'],
  [/超限/, 'burst'],
  [/能力|技能|施法|超凡/, 'skill'],
  [/喝水|饮水/, 'drink'],
  [/交谈|招呼|问问|说话|聊聊/, 'talk'],
  [/照片|调查|搜索线索/, 'scan'],
  [/搭|帐篷|滤芯/, 'tent'],
  [/修车|检修车辆/, 'service'],
  [/加油|抽油|取油/, 'refuel'],
  [/电台|短波|收音/, 'radio'],
  [/泵/, 'pump'],
  [/拾|捡|物资|补给|扳手|搜刮/, 'loot'],
]
export function parseAction(text: string, s: Road, menu: Card[]): Action[] | null {
  const clauses = text
    .trim()
    .split(/(?:然后|接着|随后|最后|[、，,。.；;\n]|再(?=[^次]))/)
    .map((x) => x.trim())
    .filter(Boolean)
  if (!clauses.length || clauses.length > 10) return null
  const out: Action[] = []
  for (const line of clauses) {
    if (/不要|停止|取消|别|不想|放弃|如果|除非|是否|不要/.test(line)) return null
    if (!s.driving && /前往|移到|移动|过去|跑到|走到|靠近|去往|绕到|赶到|进入|躲进|前进到/.test(line)) {
      const to = /侧门/.test(line)
        ? { x: 9, y: 98 }
        : /车尾|车后/.test(line)
          ? { x: s.car.x, y: s.car.y - 3.6 }
          : /房车|车旁/.test(line)
            ? { x: s.car.x + 2, y: s.car.y }
            : /电台/.test(line)
              ? radio
              : /油泵/.test(line)
                ? pump
                : /物资/.test(line)
                  ? supplies
                  : /发电机|电闸/.test(line)
                    ? generator
                    : /维修|屋|室|车库|避难|修理/.test(line)
                      ? garage
                      : null
      if (to) {
        out.push({ id: 'move', point: { x: to.x, y: to.y }, label: line.slice(0, 22) })
        continue
      }
    }
    const id =
      menu.find((c) => line.includes(c.label))?.id ??
      (/发电机/.test(line)
        ? menu.find(
            (c) =>
              c.id.startsWith('world:') &&
              (/换油|拆|卖/.test(line) ? /拆|换油|卖/ : /供电|留下|留给|接通/).test(c.label),
          )?.id
        : verbs.find(([pattern]) => pattern.test(line))?.[1])
    const choice = menu.find((c) => c.id === id)
    if (!choice) return null
    out.push({ id: choice.id, label: choice.label })
  }
  return out
}
export function simple(a: Action[], menu: Card[]) {
  return (
    a.length === 1 && ['loot', 'talk', 'scan'].includes(a[0].id) && !menu.find((c) => c.id === a[0].id)?.risky
  )
}
export async function request<T>(op: string, data: unknown, signal: AbortSignal): Promise<T> {
  const response = await fetch('/world/' + op, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal,
  })
  if (!response.ok) throw Error('协作暂不可用，仍可使用本地操作。')
  return response.json()
}
