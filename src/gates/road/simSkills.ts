import { paths } from '../catalog.ts'
import { actor, note, pump, radio, supplies, type Road } from './types.ts'
import { dist } from './simGeometry.ts'
import { n, visible, inside } from './simMotion.ts'

export function addItem(s: Road, ...items: string[]) {
  for (const item of items) s.bag.push(item)
}
export function spendItem(s: Road, item: string) {
  const i = s.bag.indexOf(item)
  if (i < 0) return false
  s.bag.splice(i, 1)
  return true
}
export function conscious(s: Road) {
  return s.ally.hp > 0 && visible(s, s.ally)
}
export const threatened = (s: Road) => s.foe.hp > 0 && visible(s, s.foe)

const descriptions = [
  '加固车辆，在油泵旁或维修间内修复对应设备',
  '辨读风向，利用地形搭起临时风障。首次采集饮用水',
  '预判下一次来袭，自动闪避一次致命攻击，并识别安全方向',
  '开箱估价，首次获得一份急救物资，短时缩短补给准备时间',
  '架起掩护，保护自己与身旁的伙伴',
  '安抚惊惧，恢复精神，让可见的袭击者短暂迟疑',
  '回到数秒前的落脚点，回溯刚受的伤。时间与物品照常流动',
  '号令撤退，短时提升移动速度与掩护效率',
  '倾听近旁的心声碎片，令可见的敌人短暂停手',
  '划定停火界线，暂缓视野内敌人的攻击',
  '借制服伪装，通过敌人巡逻范围，开火解除',
  '标出安全航路，短时加速并抵御风沙',
  '包扎你和附近同伴的伤口',
  '预报风沙并暂时抵御风蚀',
  '点亮应急火种，驱散寒意与可见的追兵',
  '以回声吸引注意，为附近同伴提供掩护',
  '在脚下搭建可长期避风的掩体',
  '复制最近的补给，每处据点限一份。施展时获得护盾',
  '读出维修记录里的标记，缩短后续操作时间',
  '藏入暗影，暂时避开追击，开火解除',
  '寻找落脚点，走出一条短暂加速的近路',
  '净化水源，每处据点可额外收集两份，恢复生命',
]
export const skillName = (s: Road) => paths[s.path]?.[11] ?? '集中精神'
const mastery: Record<number, string> = {
  0: '发电机完好时接通双路供电',
  1: '循风沙找到避风捷径，短时加速',
  2: '推演风墙致伤风险',
  6: '在电台边回看停电片段',
  8: '在补给箱旁听取遗物回响',
}
export function skillDescription(s: Road) {
  const base = descriptions[s.path] ?? '恢复精神'
  return s.site === 0 && s.rank <= 8 && mastery[s.path] ? base + '。' + mastery[s.path] : base
}
const level = (s: Road) => 1 + Math.floor((9 - s.rank) / 3)
export function barrier(s: Road) {
  const p = actor(s)
  s.flags.shelter = true
  s.local.tentX = p.x
  s.local.tentY = p.y
}
export function nextSkill(s: Road, over: boolean) {
  if (over && s.strain >= 5) return '失控已达上限，等待恢复'
  if (!over && s.spirit < 22) return '精神不足 22'
  return ''
}
export function castSkill(s: Road, over: boolean) {
  const blocked = nextSkill(s, over)
  if (blocked) return blocked
  const k = level(s) + (over ? 1 : 0),
    span = 5 + 2 * k
  const p = actor(s),
    l = s.local
  const advanced = s.site === 0 && s.rank <= 8
  const ally = conscious(s) && dist(p, s.ally) < 13
  const enemy = threatened(s)
  const protect = (t: number) => (l.shield = Math.max(t, n(s, 'shield')))
  const stun = (t: number) => {
    if (enemy) l.stun = Math.max(t, n(s, 'stun'))
  }
  const heal = (amount: number) => (s.hero.hp = Math.min(100, s.hero.hp + amount))
  const once = (id: string, ...items: string[]) => {
    if (s.flags[id]) return false
    s.flags[id] = true
    addItem(s, ...items)
    return true
  }
  if (over) {
    s.strain++
    s.cooldowns.strain = 36
    s.cooldowns.burst = 9
  } else {
    s.spirit -= 22
    s.cooldowns.skill = Math.max(5, 13 - k)
  }
  s.flags.skill = true
  let result = ''
  switch (s.path) {
    case 0: {
      const car = !s.car.gone && dist(p, s.car) < 12
      if (car) s.car.health = Math.min(100, s.car.health + 22 * k)
      const atPump = dist(p, pump) < 6
      const atRadio = inside(p)
      const dual = advanced && s.flags.power && (atPump || atRadio)
      if (dual) s.flags.cut = false
      if (atPump || dual) s.flags.pump = true
      if (atRadio || dual) s.flags.radio = true
      if (dual) result = '分接两条供电回路，油泵与电台同时恢复。'
      else if (!car && !atPump && !atRadio) {
        result = once('kit', '修理包') ? '利用废料制作了修理包。' : '手边没有需要修理的设备。'
      } else
        result =
          [car ? '车身加固' : '', atPump ? '油泵恢复运转' : '', atRadio ? '电台接上了备用电源' : '']
            .filter(Boolean)
            .join('，') + '。'
      l.reinforced = span + 3
      break
    }
    case 1:
      l.windbreak = span + 3
      once('herbs', '饮用水')
      result = '脚下的沙纹指向北方，维修间和北侧高地可以避风。临时风障持续 ' + (span + 3) + ' 秒。'
      if (advanced) {
        l.haste = span + 3
        result = '逆风侧有一行脚印，从补给箱向北通往维修间西门。移动加速、避风 ' + (span + 3) + ' 秒。'
      }
      break
    case 2:
      l.fate = span + 7
      s.slow = Math.max(s.slow, 1.5)
      result = enemy
        ? '你预见了枪口闪光。下一击可自动躲避。'
        : s.site === 0 && !s.cleared
          ? '两条生路重叠在眼前。穿过侧门躲进维修间，或驾车驶向北方高地。'
          : '下一次袭击的轨迹浮现在眼前。'
      if (s.flags.radio) {
        s.flags.clue = true
        result += '杂音中浮出 71.5 的刻度。'
      }
      if (advanced && !s.cleared) {
        const exposure = Math.max(0, s.stormEnd - Math.max(s.time, s.stormStart))
        result +=
          ' 风墙还会持续约 ' +
          Math.ceil(exposure) +
          ' 秒。按最强风速，你能在露天撑 ' +
          Math.floor(s.hero.hp / 5.4) +
          ' 秒。'
      }
      break
    case 3:
    case 17:
      result = once('extra', '绷带') ? '一卷新绷带已装入背包。' : '这里的补给已经取过了。'
      l.quick = span
      if (s.path === 17) protect(span)
      break
    case 4:
      protect(span)
      if (ally) l.allyShield = span
      result = ally ? '你和同伴得到了保护。' : '护盾已展开。'
      break
    case 5:
      s.spirit = Math.min(100, s.spirit + 18 + k)
      stun(span)
      result = '呼吸重新平稳。'
      break
    case 6: {
      const blackout = advanced && dist(p, radio) < 5 && visible(s, radio)
      const past = n(s, 'traceT')
      const recent =
        past > 0 && s.time - past < 5 && Boolean(l.traceDriving) === s.driving && (!s.driving || !s.car.gone)
      if (recent) {
        Object.assign(p, { x: n(s, 'traceX'), y: n(s, 'traceY') })
        if (s.driving) {
          s.car.cruise = false
          s.car.velocity = 0
          s.hero.x = p.x
          s.hero.y = p.y
        }
        s.hero.hp = Math.max(s.hero.hp, n(s, 'traceHP'))
        l.traceT = 0
        l.lastTrace = 0
        result = '回到刚才的位置。沙暴、他人和已用物资不会回退。'
      } else result = '还没有足够的残影，周围的动作慢了下来。'
      if (blackout) {
        s.flags.clue = true
        result += ' 停电前一秒，指针停在 71.5，北岸的呼号戛然而止。'
      }
      l.timeWarp = span
      break
    }
    case 7:
      l.haste = span
      if (ally) l.escort = span
      result = '快速撤退窗口开启。'
      break
    case 8:
      if (advanced && dist(p, supplies) < 5 && visible(s, supplies)) {
        s.flags.clue = true
        result = '旧照片里传来一个男人的声音。「小晚，调到 71.5，我在北岸等你。」'
      } else if (ally) {
        // This path can hear a fleeting impression, never the simulated relation or future intent.
        result =
          s.site === 0
            ? '一瞬间听见了「爸……别关掉那盏灯。」声音来自掌心的旧照片。'
            : '重叠的声音轻轻说，「至少让别人先过去。」'
        s.flags.clue = true
      } else if (enemy) result = '传来碎片般的耳语，「我只是想活下去。」'
      else result = '四周只剩风声。靠近他人后才能听见回响。'
      stun(span * 0.7)
      l.revealed = span
      break
    case 9:
      stun(span)
      result = enemy ? '敌人暂时放下了枪。' : '此地暂时平静。'
      break
    case 10:
    case 19:
      l.hidden = span
      result = '追兵短暂失去你的踪迹。'
      break
    case 11:
    case 13:
      l.windbreak = span + 5
      if (s.path === 11) l.haste = span
      result =
        s.site === 0 && !s.cleared
          ? '风眼距此约 ' + Math.max(0, Math.ceil(s.stormStart - s.time)) + ' 秒。北方高地可避风。'
          : '地平线上的能见度良好。'
      break
    case 12:
      heal(24 * k)
      if (ally) s.ally.hp = Math.min(100, s.ally.hp + 22 * k)
      result = '伤口已处理。'
      break
    case 14:
      heal(10 * k)
      stun(span * 0.6)
      result = '火光驱散了寒意。'
      break
    case 15:
      l.lure = span
      if (ally) l.allyShield = span
      result = '回声从西边的废车传来。'
      break
    case 16:
      barrier(s)
      result = '掩体覆盖周围 3.2 米，离开前留意风向。'
      break
    case 18:
      s.flags.clue = true
      l.quick = span
      result = s.site === 0 ? '旧工单夹着一张电台频率表，北岸联络频率 71.5。' : '图纸上的维护通道已标记。'
      break
    case 20:
      l.haste = span
      protect(3)
      result = '脚下的距离仿佛缩短了一半。'
      break
    case 21:
      heal(12 * k)
      result = once('water', '饮用水', '饮用水') ? '净水已存入背包。' : '水源已净化，伤口稍有好转。'
      break
  }
  note(s, skillName(s) + ' · ' + result)
  return ''
}
