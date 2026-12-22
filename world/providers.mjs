import { ensure, PublicError } from './errors.mjs'
import { judgePrompt, readJudge } from './experiment.mjs'
import { livePrompt, chooseReply } from './live-api.mjs'
import { nightPrompt, readNight } from './overnight.mjs'
import { parseReply, promptFor } from '../src/world/engine.ts'

const sources = [
  [
    'deepseek',
    'DeepSeek',
    'https://api.deepseek.com/chat/completions',
    'deepseek-flash,deepseek-v4-pro',
  ],
  [
    'doubao',
    '豆包',
    'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
    'doubao-seed-2-2-turbo-261215',
  ],
  ['openai', 'GPT', 'https://api.openai.com/v1/responses', 'gpt-4.1-mini,gpt-4.1'],
]
export function choices(env) {
  const preferred = env.GAME_DEFAULT_PROVIDER || 'deepseek'
  return sources
    .flatMap(([source, provider, , defaults]) => {
      const prefix = 'GAME_' + source.toUpperCase()
      if (
        env.GAME_ENABLED_PROVIDERS &&
        !env.GAME_ENABLED_PROVIDERS.split(',')
          .map((x) => x.trim())
          .includes(source)
      )
        return []
      if (!env[prefix + '_KEY']?.trim()) return []
      const ids = (env[prefix + '_MODELS'] || defaults)
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(
          (s) => /^[\w.:-]{1,100}$/.test(s) && !s.startsWith('sk-') && s !== env[prefix + '_KEY'],
        )
      return [...new Set(ids)].map((label) => ({ id: source + '/' + label, provider, label }))
    })
    .sort(
      (a, b) => Number(b.id.startsWith(preferred + '/')) - Number(a.id.startsWith(preferred + '/')),
    )
}
export function normalizeReply(text, input) {
  const content = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
  let raw
  try {
    raw = JSON.parse(content)
  } catch (error) {
    // A clipped optional alternative must never turn partial dialogue into a published line.
    const index = content.search(/,\s*"reserve"\s*:\s*\{/)
    if (index < 0) throw error
    raw = JSON.parse(content.slice(0, index) + '}')
    if (typeof raw.body !== 'string' || !raw.to || !raw.kind) throw error
  }
  const item = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw
  const address = (value) => {
    if (typeof value !== 'string') return undefined
    const member =
      input.roster.find((p) => p.id === value.trim()) ||
      input.roster.find((p) => p.name === value.trim())
    return member?.id !== input.self.id ? member?.id : undefined
  }
  const body = item.body ?? item.words ?? item.content
  const kind = item.kind ?? 'speech'
  const impact = item.impact && { ...item.impact, to: address(item.impact.to) }
  return JSON.stringify({
    ...item,
    body,
    kind,
    to: address(item.to) || '*',
    gaze: address(item.gaze),
    impact,
  })
}
export async function respond(
  w,
  env,
  fetcher = fetch,
  id = choices(env)[0]?.id,
  live = false,
  signal,
  night = false,
  judge = false,
) {
  const choice = choices(env).find((c) => c.id === id)
  ensure(choice, '型号未启用，请重新选择。')
  const [source] = id.split('/')
  const model = choice.label
  const url = sources.find((x) => x[0] === source)[2]
  const key = env['GAME_' + source.toUpperCase() + '_KEY']
  const { instructions: rules, input } = judge
    ? judgePrompt(w)
    : night
      ? nightPrompt(w)
      : live
        ? livePrompt(w)
        : promptFor(w)
  const instructions =
    night || judge
      ? rules
      : rules +
        (live
          ? '\n返回有效JSON，正文里不使用英文双引号。只替换下列示例的内容 {"kind":"speech","to":"*","body":"主句","note":"心声","affect":"犹豫","wish":"愿望","recall":"","reserve":{"kind":"speech","to":"*","body":"另一种回答","note":"心声","affect":"平静","wish":"愿望","recall":""}}'
          : '\n输出 JSON 格式示例（替换文案，body 必须非空）：{"kind":"speech","body":"我也有过这样的经历。","to":"*","gaze":"","note":"有点犹豫。","notice":"有人先开口了。","wish":"多听一会儿。","recall":"","impact":null}。不要输出数组或多层包裹。')
  const data = JSON.stringify(input)
  ensure(data.length <= 24000, '本轮上下文过长，请缩短角色设定。')
  const openai = source === 'openai'
  const body = openai
    ? {
        model,
        instructions,
        input: data,
        store: false,
        max_output_tokens: night ? 3000 : live ? 950 : 700,
        text: { format: { type: 'json_object' } },
      }
    : {
        model,
        messages: [
          { role: 'system', content: instructions },
          { role: 'user', content: data },
        ],
        max_tokens: night ? 3000 : live ? 1300 : 700,
        ...(source === 'deepseek' ? { response_format: { type: 'json_object' } } : {}),
        ...(source === 'deepseek' || model.startsWith('doubao-seed-2')
          ? { thinking: { type: 'disabled' } }
          : {}),
      }
  const r = await fetcher(url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(24000)])
      : AbortSignal.timeout(24000),
    body: JSON.stringify(body),
  })
  ensure(r.ok, choice.provider + ' 暂时无法回应，请切换型号或联系站长。')
  const result = await r.json()
  try {
    const text = openai
      ? result.output.flatMap((x) => x.content || []).find((x) => x.type === 'output_text').text
      : result.choices[0].message.content
    if (judge) return readJudge(text, choice.provider + ' · ' + model)
    if (night) return readNight(w, text, choice.provider + ' · ' + model)
    if (live) return chooseReply(w, normalizeReply(text, input), choice.provider + ' · ' + model)
    return { ...parseReply(w, normalizeReply(text, input)), model: choice.provider + ' · ' + model }
  } catch (error) {
    if (error instanceof PublicError) throw error
    throw new PublicError('成员回应不完整，请重试或切换型号。')
  }
}
