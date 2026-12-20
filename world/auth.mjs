import { randomUUID, randomBytes, createHash, verify, createPublicKey } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const issuer = 'https://auth.openai.com',
  resource = 'https://api.openai.com/v1'
const grant = 'chatgpt.tokens.use.direct',
  scope = 'openid profile email offline_access resource.invoke ' + grant
const nonce = () => randomBytes(32).toString('base64url')
export class PublicError extends Error {}
export function ensure(value, message = '请求格式不正确') {
  if (!value) throw new PublicError(message)
}
export function atomic(file, data) {
  const tmp = file + '.' + randomUUID() + '.tmp'
  writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 })
  renameSync(tmp, file)
}
// Never place secrets in command arguments, the web root, JS storage or logs.
function protect(bytes, encrypt) {
  if (process.platform !== 'win32') return bytes
  const ps =
    'Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd());$v=[Security.Cryptography.ProtectedData]::' +
    (encrypt ? 'Protect' : 'Unprotect') +
    '($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);[Console]::Out.Write([Convert]::ToBase64String($v))'
  const p = spawnSync(
    join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile', '-NonInteractive', '-Command', ps],
    { input: bytes.toString('base64'), windowsHide: true, timeout: 15000 },
  )
  ensure(
    p.status === 0 && p.stdout?.length,
    '无法使用当前 Windows 账户保护授权，请检查系统凭据服务。',
  )
  return Buffer.from(p.stdout.toString(), 'base64')
}
const safe = (u, base) => new URL(u).origin === base
async function readJSON(fetcher, url, options = {}) {
  const r = await fetcher(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(22000),
    ...options,
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok || data.error) {
    if (data.error === 'invalid_grant') throw new PublicError('授权已失效，请重新登录。')
    throw failure(data.error, r.status)
  }
  return data
}
function failure(error, status) {
  const code = error?.code || error?.type || error
  if (code === 'subscription_sharing_user_not_eligible')
    return new PublicError('该账号或工作区未开放套餐授权。已保留现场。')
  if (status === 429 || String(code).includes('limit_exceeded'))
    return new PublicError('已达到使用限额。请在 ChatGPT 设置中查看用量。')
  if (status === 401 || status === 403 || String(code).includes('revoked'))
    return new PublicError('当前授权不可用，请检查套餐权限或重新登录。')
  return new PublicError(
    'OpenAI 请求没有完成' + (status ? '（' + status + '）' : '') + '。已暂停并保留现场。',
  )
}
const decode = (s) => JSON.parse(Buffer.from(s, 'base64url').toString())
async function validateIdentity(raw, client, n, fetcher) {
  const [h, p, s, ...rest] = raw.split('.')
  ensure(s && !rest.length)
  const header = decode(h)
  ensure(header.alg === 'RS256' && typeof header.kid === 'string')
  const keys = await readJSON(fetcher, issuer + '/.well-known/jwks.json')
  const key = keys.keys.find(
    (k) => k.kid === header.kid && k.kty === 'RSA' && (!k.use || k.use === 'sig'),
  )
  ensure(
    key &&
      verify(
        'RSA-SHA256',
        Buffer.from(h + '.' + p),
        createPublicKey({ key, format: 'jwk' }),
        Buffer.from(s, 'base64url'),
      ),
    '无法验证 OpenAI 的签名。',
  )
  const x = decode(p),
    aud = [x.aud].flat(),
    now = Date.now() / 1000
  ensure(
    x.iss === issuer &&
      aud.includes(client) &&
      (!x.azp || x.azp === client) &&
      Number.isFinite(x.exp) &&
      x.exp > now &&
      (!x.nbf || x.nbf <= now + 30) &&
      x.nonce === n &&
      typeof x.sub === 'string' &&
      x.sub,
    '登录信息不匹配。',
  )
  return x
}
export function createAuth(dir, fetcher = fetch) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const vault = join(dir, 'accounts.bin')
  const app = existsSync(vault)
    ? JSON.parse(protect(readFileSync(vault), false).toString())
    : { host: 'urn:uuid:' + randomUUID(), users: [] }
  const save = () => atomic(vault, protect(Buffer.from(JSON.stringify(app)), true))
  const pending = new Map(),
    locks = new Map()
  const find = (owner, id) => app.users.find((x) => x.owner === owner && x.id === id)
  const acquire = async (user, fn) => {
    const prev = locks.get(user.id) || Promise.resolve()
    const task = prev.catch(() => {}).then(fn)
    locks.set(user.id, task)
    try {
      return await task
    } finally {
      if (locks.get(user.id) === task) locks.delete(user.id)
    }
  }
  const token = (body) =>
    readJSON(fetcher, issuer + '/api/accounts/oauth/token', {
      method: 'POST',
      body: new URLSearchParams({ ...body, resource }),
    })
  const storeTokens = (user, t) => {
    ensure(
      typeof t.access_token === 'string' && t.access_token && Number(t.expires_in) > 0,
      '登录未返回有效的会话。',
    )
    user.auth = {
      access: t.access_token,
      refresh: t.refresh_token || user.auth?.refresh,
      id: t.id_token || user.auth?.id,
      scope: t.scope ?? user.auth?.scope ?? '',
      until: Date.now() + t.expires_in * 1000,
    }
  }
  const enabled = (u) => !!u?.auth?.scope.split(/\s+/).includes(grant)
  async function access(user) {
    ensure(enabled(user), '请为当前座位授权使用 ChatGPT 套餐。')
    if (user.auth.until > Date.now() + 60000) return user.auth.access
    return acquire(user, async () => {
      if (user.auth?.until > Date.now() + 60000) return user.auth.access
      ensure(user.auth?.refresh, '请重新登录 ChatGPT。')
      const updated = await token({
        client_id: user.client,
        refresh_token: user.auth.refresh,
        grant_type: 'refresh_token',
      })
      storeTokens(user, updated)
      save()
      ensure(enabled(user), 'ChatGPT 套餐权限不可用。')
      return user.auth.access
    })
  }
  async function models(owner, id) {
    const user = find(owner, id)
    const data = await readJSON(fetcher, resource + '/models', {
      headers: { Authorization: 'Bearer ' + (await access(user)) },
    })
    const choices = (data.models || [])
      .filter((m) => m.visibility === 'list' && m.slug)
      .map((m) => ({ id: m.slug, label: m.display_name || m.slug }))
    ensure(choices.length, '当前工作区没有可用的对话模型。')
    user.models = choices.map((x) => x.id)
    return choices
  }
  function begin(owner, id, base, seat) {
    const old = id && find(owner, id)
    ensure(!id || old)
    if (!existsSync(vault)) save()
    const state = nonce(),
      pkce = nonce(),
      challenge = createHash('sha256').update(pkce).digest('base64url'),
      n = nonce(),
      uri = base + '/auth/callback'
    for (const [k, v] of pending)
      if (v.until < Date.now() || (v.owner === owner && v.seat === seat)) pending.delete(k)
    pending.set(state, { owner, id, pkce, n, uri, until: Date.now() + 600000, seat })
    const q = new URLSearchParams({
      client_id: old?.client || 'dynamic_agent_client',
      ext_agent_host_id: app.host,
      response_type: 'code',
      redirect_uri: uri,
      scope,
      resource,
      state,
      nonce: n,
      code_challenge_method: 'S256',
      code_challenge: challenge,
    })
    if (!old) q.set('agent_name_hint', '团体观察室')
    else if (!enabled(old)) q.set('prompt', 'consent')
    return issuer + '/api/accounts/authorize?' + q
  }
  async function complete(url, owner) {
    const q = url.searchParams,
      state = q.get('state'),
      p = pending.get(state)
    ensure(
      p && p.owner === owner && p.until > Date.now() && p.uri === url.origin + url.pathname,
      '登录已过期，请从团体设置重新开始。',
    )
    pending.delete(state)
    ensure(!q.has('error') && q.get('code'), '登录已取消或未获得授权。')
    const old = p.id && find(owner, p.id)
    const client = q.get('client_id') || old?.client
    ensure(
      client &&
        client !== 'dynamic_agent_client' &&
        (!old || client === old.client) &&
        (!p.id || old),
    )
    const t = await token({
      code: q.get('code'),
      code_verifier: p.pkce,
      client_id: client,
      redirect_uri: p.uri,
      grant_type: 'authorization_code',
    })
    const x = await validateIdentity(t.id_token, client, p.n, fetcher)
    const user = old ||
      app.users.find((u) => u.client === client && u.owner === owner) || {
        id: randomUUID(),
        owner,
        client,
        sub: x.sub,
        uses: 0,
        tokens: 0,
      }
    ensure(user.sub === x.sub, '请使用原来绑定的账号重新登录。')
    user.email = x.email || x.name || 'ChatGPT'
    user.auth = undefined
    storeTokens(user, t)
    if (!app.users.includes(user)) app.users.push(user)
    delete user.models
    save()
    return { seat: p.seat, id: user.id }
  }
  async function logout(owner, id) {
    const user = find(owner, id)
    ensure(user)
    return acquire(user, async () => {
      let confirmed = !user.auth?.refresh
      try {
        if (!confirmed) {
          const meta = await readJSON(fetcher, issuer + '/.well-known/openid-configuration')
          ensure(safe(meta.revocation_endpoint, issuer))
          for (let attempt = 0; attempt < 2; attempt++) {
            const r = await fetcher(meta.revocation_endpoint, {
              method: 'POST',
              redirect: 'error',
              signal: AbortSignal.timeout(8000),
              body: new URLSearchParams({
                token: user.auth.refresh,
                token_type_hint: 'refresh_token',
                client_id: user.client,
              }),
            }).catch(() => null)
            if (r?.status === 200) {
              confirmed = true
              break
            }
            if (r && r.status < 500) break
            await new Promise((resolve) => setTimeout(resolve, 500))
          }
        }
      } catch {
      } finally {
        delete user.auth
        delete user.models
        save()
      }
      return { confirmed }
    })
  }
  async function reply(owner, id, model, request, signal) {
    const user = find(owner, id)
    if (!user?.models) await models(owner, id)
    ensure(user.models.includes(model), '请重新选择可用模型。')
    const bearer = await access(user)
    const r = await fetcher(resource + '/responses', {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + bearer, 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        model,
        store: false,
        stream: true,
        instructions: request.instructions,
        input: [{ role: 'user', content: JSON.stringify(request.input) }],
      }),
    })
    if (!r.ok) throw failure((await r.json().catch(() => ({}))).error, r.status)
    const { text, usage } = await readStream(r.body)
    ensure(user.auth?.access === bearer, '授权已切换，已停止本次回复。')
    user.uses++
    user.tokens += usage?.total_tokens || 0
    return text
  }
  return {
    begin,
    complete,
    models,
    logout,
    reply,
    distinct(owner, a, b) {
      return find(owner, a)?.sub !== find(owner, b)?.sub
    },
    list(owner) {
      return app.users
        .filter((u) => u.owner === owner)
        .map((u) => ({
          id: u.id,
          label: u.email + ' · ' + u.id.slice(0, 4),
          signed: !!u.auth,
          enabled: enabled(u),
          uses: u.uses,
          tokens: u.tokens,
        }))
    },
  }
}

export async function readStream(body) {
  let buf = '',
    text = ''
  for await (const part of body.pipeThrough(new TextDecoderStream())) {
    buf += part
    ensure(buf.length < 4000000)
    const lines = buf.split(/\r?\n/)
    buf = lines.pop()
    for (const l of lines) {
      if (!l.startsWith('data:')) continue
      const value = l.slice(5).trim()
      if (!value || value === '[DONE]') continue
      const event = JSON.parse(value)
      if (event.type === 'response.output_text.delta') text += event.delta
      if (event.type === 'response.completed') {
        const r = event.response
        return {
          text:
            text ||
            r.output
              ?.flatMap((x) => x.content || [])
              .filter((x) => x.type === 'output_text')
              .map((x) => x.text)
              .join('') ||
            '',
          usage: r.usage,
        }
      }
      if (['response.failed', 'error', 'response.incomplete'].includes(event.type))
        throw failure(event.response?.error || event.error || event)
    }
  }
  throw new PublicError('回复中断，未将不完整的内容写入团体。')
}
