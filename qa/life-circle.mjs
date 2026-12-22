import assert from 'node:assert/strict'
import { minds, nightPages } from '../src/world/minds.ts'
import { advance } from '../world/rules.mjs'
import { promptFor } from '../src/world/engine.ts'

export async function checkLife({ p, original, get, click, line }) {
  const w = { ...original, log: [] }
  const say = (who, to, body) =>
    w.log.push({ who, to, id: String(w.log.length), body, kind: 'speech' })
  const state = () => minds(w).bonds.find((l) => l.a === 'L' && l.b === 'X')?.state
  say('L', 'X', '我在听')
  say('X', 'L', '谢谢')
  say('L', 'X', '慢慢来')
  assert.equal(state(), '联盟')
  say('X', 'L', '我不同意')
  assert.equal(state(), '冲突')
  assert.notEqual(minds(w).by.L.memory.at(-1).meaning, minds(w).by.X.memory.at(-1).meaning)
  say('X', 'L', '对不起')
  assert.equal(state(), '修复')
  const pages = nightPages(w)
  assert.equal(pages.L.mail.length, 2)
  assert.equal(pages.H.mail.length, 0)
  advance(w, 'meet', { context: '回来看看' })
  const input = promptFor(w).input
  assert.deepEqual(input.inner.night, pages[input.self.id])
  for (const [id, page] of Object.entries(w.log.at(-1).night)) {
    if (id !== input.self.id) page.diary = 'UNRELATED_PRIVATE_ENTRY'
  }
  assert.doesNotMatch(JSON.stringify(promptFor(w).input), /UNRELATED_PRIVATE_ENTRY/)
  const contest = { ...original, log: [] }
  for (const who of ['L', 'X', 'L', 'X'])
    contest.log.push({ who, to: 'H', body: '让我先来吧', kind: 'speech' })
  assert.equal(minds(contest).bonds[0]?.state, '竞争')
  const free = structuredClone(original),
    states = new Set()
  for (let i = 0; i < 120; i++) {
    advance(free, 'listen', {})
    minds(free).bonds.forEach((l) => states.add(l.state))
  }
  for (const state of ['冲突', '竞争', '联盟', '修复']) assert.ok(states.has(state), state)
  console.log('Free interaction states', [...states])
  const role = p.getByLabel('现场身份')
  await role.selectOption('watch')
  assert.equal(await p.locator('.cwCompose').isVisible(), false)
  await click('沉浸')
  await click('退出沉浸')
  await role.selectOption('L')
  const count = await line.count()
  await p.locator('.cwCompose textarea').fill('想跟大家说说我的心事。')
  await click('发言')
  await line.nth(count).waitFor()
  const save = await get()
  assert.equal(save.log.at(-1).who, 'L')
  assert.ok(save.log.at(-1).performed)
  await click('接一句')
  await line.nth(count + 1).waitFor()
  assert.notEqual((await get()).log.at(-1).who, 'L')
  await role.selectOption('')
  await click('心境与关系')
  await p.getByText('没说出口的愿望').waitFor()
  await click('关闭')
  await click('散场')
  await p.getByRole('button', { name: /进入下一夜/ }).click()
  await p
    .locator('.glPage')
    .getByText(/的日记/)
    .waitFor()
  assert.equal(Object.keys((await get()).log.at(-1).night).length, 9)
  console.log('PASS moods, bonds, roles, immersive view, diaries, private mail')
}
