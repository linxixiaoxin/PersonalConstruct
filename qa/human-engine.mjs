import assert from 'node:assert/strict'
import { stories } from '../src/human/stories.ts'
import {
  change,
  current,
  complete,
  fresh,
  play,
  observe,
  outcome,
  turningPoints,
  fork,
  blankTurn,
  wishes,
} from '../src/human/sim.ts'
function next(r) {
  assert.ok(current(r).closed && !complete(r))
  return { ...r, turns: [...r.turns, blankTurn()] }
}
function finish(r, pick, actions) {
  let pending = change(r, { pick })
  for (const id of actions) {
    assert.ok(
      play(pending).options.some((o) => o.id === id),
      id,
    )
    pending = change(pending, { actions: [...current(pending).actions, id] })
  }
  return change(pending, { closed: true })
}
for (const world of Object.keys(stories)) {
  const { chapters, cast, threads } = stories[world]
  const first = fresh(world)
  const held = finish(first, 0, ['ask0', 'hold0'])
  assert.equal(play(held).news[0].heard.size, 1)
  assert.equal(play(held).options.length, 0)
  assert.equal(play(next(held)).timeline[1].choices.length, 4)
  const normal = finish(first, 0, [])
  assert.equal(play(next(normal)).timeline[1].choices.length, 3)
  const n = play(normal).news[0]
  assert.equal(n.heard.size, 2)
  assert.equal(n.path.length, 1)
  const carrier = [...n.heard.keys()][1]
  const whisper = play(change(next(normal), { seat: carrier }))
  assert.equal(whisper.news[0].seen, 1)
  assert.match(whisper.witness, new RegExp(threads[0][4]))
  const abandoned = finish(next(held), 3, [])
  const back = fork(abandoned, 0)
  assert.deepEqual(play(back), play(first))
  assert.equal(play(abandoned).news[0].status, 'held')
  assert.notDeepEqual(play(back).ties, play(abandoned).ties)
  assert.throws(() => play(change(held, { actions: ['ask0', 'hold0', 'visit0'] })))
  const ids = new Set()
  for (let role = -2; role < cast.length; role++) {
    let r = fresh(world, role)
    for (let i = 0; i < chapters.length; i++) {
      if (i) r = next(r)
      r = role === -2 ? observe(r) : finish(r, role >= 0 && i === 0 ? 3 : 0, [])
      const s = play(r)
      if (role === -2) assert.equal(s.effort, 0)
      assert.ok(!s.timeline[i].pair.includes(role))
      assert.ok(s.timeline[i].hidden.length)
      assert.equal(complete(r), i === chapters.length - 1)
    }
    assert.equal(outcome(play(r)).fates.length, cast.length)
  }
  const met = new Set()
  for (const track of ['walk', 'guard', 'close', 'mend', 'lead']) {
    for (let end = 0; end < 3; end++) {
      let r = fresh(world)
      for (let i = 0; i < chapters.length; i++) {
        if (i) r = next(r)
        const choice = chapters[i][4]
        const pick =
          i === chapters.length - 1
            ? end
            : track === 'lead'
              ? Math.max(
                  0,
                  choice.findIndex((o) => o[1] === 'lead'),
                )
              : track === 'walk'
                ? 1
                : 0
        r = change(r, { pick, seat: track === 'close' ? 0 : -1 })
        for (let a = 0; a < 2 && track !== 'walk'; a++) {
          const opts = play(r).options
          const o =
            (track === 'mend' && opts.find((o) => o.id === 'mend')) ||
            (track === 'close' && opts.find((o) => o.id === 'visit0')) ||
            opts.find((o) => /^(hold|ask)/.test(o.id)) ||
            opts.find((o) => o.id === 'mend') ||
            opts[0]
          if (o) r = change(r, { actions: [...current(r).actions, o.id] })
        }
        r = change(r, { closed: true })
        assert.equal(play(r).options.length, 0)
      }
      const s = play(r)
      assert.deepEqual(s, play(JSON.parse(JSON.stringify(r))))
      const alternatives=turningPoints(r,s)
      if(track==='walk')assert.ok(alternatives.length)
      for(const alt of alternatives){
        const index=alt.night-1
        const pick=s.timeline[index].choices.findIndex(c=>c[0]===alt.choice)
        assert.notEqual(pick,r.turns[index].pick)
        const turns=r.turns.with(index,{...r.turns[index],pick})
        const changed=outcome(play({...r,turns}))
        assert.notDeepEqual(changed,outcome(s))
        if(alt.weight===3)assert.ok(alt.result.includes(changed.group[0]))
      }
      ids.add(outcome(s).index)
      for (let w = 0; w < wishes.length; w++) if (outcome({ ...s, wish: w }).met) met.add(w)
    }
  }
  assert.equal(ids.size, 6, world + ' group endings: ' + [...ids])
  assert.equal(met.size, wishes.length, world + ' goals: ' + [...met])
  console.log(
    'PASS',
    world,
    'all perspectives, branches, two-action budget, secrets, six group endings and seven goals',
  )
}
