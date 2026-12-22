import { advance } from '../../world/rules.mjs'
import { dynamics } from './interior'
import type { World, Beat } from './engine'
import { measure } from './trials'
self.onmessage = ({ data }) => {
  try {
    const { base, at, target, limit, turns, compare } = data
    const branches = []
    for (const label of compare
      ? ['沉默旁听', '主动支持', '提出质疑', '岔开话题', '散场私信', '缺席三夜']
      : ['长期静听']) {
      const w: World = { ...base, pilot: undefined, diaries: undefined, log: base.log.slice(0, at) }
      const start = dynamics(w).night
      const say = (body: string, to = target) =>
        advance(w, 'say', { seat: 'me', kind: 'speech', to, body })
      if (label === '主动支持') say('我站你这边。你还想说什么？')
      if (label === '提出质疑') say('我不同意。你为什么这么肯定？')
      if (label === '岔开话题') say('对了，散场后谁跟我一起走？', '*')
      let absent = label === '缺席三夜'
      if (absent) say('接下来三夜我得请假。', '*')
      const trend = []
      for (let n = 0; n <= limit; n++) {
        self.postMessage({ status: label + ' · 第 ' + (n + start) + ' 夜' })
        if (n > 0)
          advance(w, 'meet', {
            context: '第 ' + (n + start) + ' 夜，大家再次围坐。',
            seat: 'me',
            letter:
              label === '散场私信' && n === 1
                ? { id: target, body: '有句话我没好意思当着大家说。我在意你的想法。' }
                : undefined,
          })
        if (absent && n === 4) {
          absent = false
          say('我回来了。你们还好吗？', '*')
        }
        if (label === '缺席三夜' && n > 0 && n <= 3) {
          w.absentPlayer = true
        } else w.absentPlayer = false
        for (let j = 0; j < turns; j++) advance(w, 'listen', {})
        const d = dynamics(w),
          m = d.flow.by[target]
        trend.push({
          night: d.night,
          safety: d.group.安全感,
          pressure: m.pressure,
          trust: m.respect - m.distrust,
          spoken: m.spoken,
          rupture: d.edges.filter((e) => e.v[7] > 20).length,
          leader: w.log.filter((e) => e.who === 'T').length,
        })
      }
      const d = dynamics(w)
      branches.push({
        label,
        w,
        trend,
        image: d.flow.by[target].image,
        metrics: measure({ ...w, log: w.log.slice(at) }),
      })
    }
    self.postMessage({ branches })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
