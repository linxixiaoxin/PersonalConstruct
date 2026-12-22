import { chromium } from 'playwright'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { choices, respond } from '../world/providers.mjs'
process.env.GAME_DIR = mkdtempSync(join(tmpdir(), 'game-test-'))
const { default: server } = await import('../server.mjs')
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),
})
try {
  const errors = []
  const page = async (width) => {
    const p = await browser.newPage({ viewport: { width, height: 850 } })
    p.setDefaultTimeout(8000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(base + '/?online')
    return p
  }
  async function enter(p, name, create) {
    if (create) await p.getByText('第一次来？注册账号').click()
    await p.locator('[name=name]').fill(name)
    await p.locator('[name=password]').fill('test-play-only-984')
    await p.getByRole('button', { name: create ? '注册并开始' : '登录', exact: true }).click()
    await p.locator('.cwLive').waitFor()
  }
  const p = await page(1360)
  await enter(p, '小雨', true)
  await p.locator('.cwCompose textarea').fill('今天我想和你们聊聊下雨。')
  await p.getByRole('button', { name: '发言', exact: true }).click()
  await p.locator('.cwStream').getByText('今天我想和你们聊聊下雨。').waitFor()
  await p.getByText('我的', { exact: true }).click()
  await p.locator('.pgBeat').last().click()
  await p.waitForURL(/world=replay/)
  await p.getByText('我的', { exact: true }).click()
  await p.getByText('开始第一夜').click()
  await p.locator('.tnChoice').first().click()
  await p.locator('.tnChoice[aria-pressed=true]').waitFor()
  const post = async (p, op, data = {}) =>
    (await p.request.post(base + '/play/' + op, { headers: { origin: base }, data })).json()
  const info = await post(p, 'status'),
    id = info.saves[0].id
  assert.equal(info.player.story.path, '0')
  const { world } = await post(p, 'get', { id })
  assert.equal(world.log.length, 5)
  assert.ok((await post(p, 'say', { id, rev: 0 })).error)
  const config = { GAME_DEEPSEEK_KEY: 'test1', GAME_DOUBAO_KEY: 'test2', GAME_OPENAI_KEY: 'test3' }
  assert.equal(choices(config)[0].provider, 'DeepSeek')
  assert.equal(choices({ ...config, GAME_ENABLED_PROVIDERS: 'deepseek' }).length, 2)
  await assert.rejects(respond(world, config, () => assert.fail(), 'unlisted'))
  for (const { id } of choices(config).filter((m) => m.provider !== 'GPT')) {
    const reply = await respond(
      world,
      config,
      async (url, options) => {
        assert.equal(JSON.parse(options.body).model, id.split('/')[1])
        assert.equal(
          new URL(url).hostname,
          id.startsWith('deepseek/') ? 'api.deepseek.com' : 'ark.cn-beijing.volces.com',
        )
        return Response.json({
          choices: [
            { message: { content: JSON.stringify({ body: '好', kind: 'speech', to: 'me' }) } },
          ],
        })
      },
      id,
    )
    assert.equal(reply.body, '好')
  }
  const simulated = await respond(world, { GAME_OPENAI_KEY: 'test' }, async (url, options) => {
    assert.equal(JSON.parse(options.body).store, false)
    return Response.json({
      output: [
        {
          content: [
            {
              type: 'output_text',
              text: JSON.stringify({ body: '我喜欢下雨。', kind: 'speech', to: 'me' }),
            },
          ],
        },
      ],
    })
  })
  assert.equal(simulated.to, 'me')
  const mobile = await page(390)
  await enter(mobile, '小雨', false)
  await mobile.getByText('我的', { exact: true }).click()
  await mobile.getByText('继续故事').waitFor()
  assert.equal(await mobile.locator('.pgBeat').count(), 5)
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await mobile.getByText('退出登录').click()
  await enter(mobile, '另一个人', true)
  assert.ok((await post(mobile, 'get', { id })).error)
  assert.equal((await post(mobile, 'status')).player.story.path, '')
  assert.deepEqual(errors, [])
  console.log(
    'PASS online registration, play, profile, story, mobile login, isolation, stale writes, mock GPT',
  )
} finally {
  await browser.close()
  server.close()
}
