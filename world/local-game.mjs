import { game } from './online.mjs'
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { atomic } from './auth.mjs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
const folder = resolve(process.env.GAME_DIR || 'private/players')
const file = (k) => resolve(folder, k.replaceAll('/', '-') + '.json')
const read = (k) => (existsSync(file(k)) ? JSON.parse(readFileSync(file(k), 'utf8')) : null)
const db = {
  getWithMetadata: read,
  setJSON(k, data, opt) {
    mkdirSync(folder, { recursive: true })
    const prev = read(k)
    if (opt.onlyIfNew ? prev : prev?.etag !== opt.onlyIfMatch) return { modified: false }
    atomic(file(k), JSON.stringify({ data, etag: randomUUID() }))
    return { modified: true }
  },
}
export async function localGame(req, res) {
  const host = '127.0.0.1:' + req.socket.localPort
  if (req.headers.host !== host || req.method !== 'POST') {
    res.writeHead(403)
    return res.end()
  }
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    if (body.length > 180000) {
      res.writeHead(413)
      return res.end()
    }
  }
  const result = await game(
    new Request('http://' + host + req.url, { method: 'POST', headers: req.headers, body }),
    db,
    req.socket.remoteAddress,
    existsSync('.env')
      ? { ...process.env, ...parseEnv(readFileSync('.env', 'utf8')) }
      : process.env,
  )
  res.writeHead(result.status, Object.fromEntries(result.headers))
  res.end(await result.text())
}
