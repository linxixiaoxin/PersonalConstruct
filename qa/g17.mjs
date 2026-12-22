import assert from 'node:assert/strict'
import { createTrip as openTrip } from '../src/gates/road/g17/trip.ts'
import { places, center, nearbyChunks, roadKind, north } from '../src/gates/road/g17/route.ts'
for (const planar of [true, false]) {
  const createTrip = (data) => openTrip(data, planar)
  let trip = await createTrip()
  assert.equal(trip.mode, planar ? 'planar' : 'rapier')
  console.log('Checking', trip.mode)
  const idle = { x: 0, y: 0, brake: false }
  function until(condition, max, keys = idle) {
    for (let j = 0; j < max && !condition(); j++) {
      trip.tick(keys)
      assert.equal(trip.chunks, 5)
    }
    assert.ok(condition(), JSON.stringify([trip.message, trip.snapshot()]))
  }
  const run = (n) => {
    for (let i = 0; i < n; i++) trip.tick(idle)
  }
  const checkPaused = trip.snapshot()
  run(60)
  assert.equal(trip.snapshot(), checkPaused)
  assert.equal(roadKind({ x: center(1700), y: 1700 }), 'ice')
  assert.equal(north, 4000)
  assert.ok(!nearbyChunks(north).includes(0))
  let distance = 0
  for (let i = 1; i <= north; i++) distance += Math.hypot(1, center(i) - center(i - 1))
  assert.ok(distance > 4000 && distance < 5000)
  for (const place of places) {
    trip.cruise(place.id)
    until(() => !trip.s.car.cruise, 6000)
    assert.ok(Math.abs(trip.s.car.y - place.checkpoint.y) < 0.6)
    assert.ok(Math.abs(trip.s.car.x - place.checkpoint.x) < 0.4)
    trip.mount()
    assert.equal(trip.s.driving, false)
    trip.interact()
    until(() => !trip.autoWalk, 700)
    assert.equal(trip.reading?.id, place.id)
    trip.interact()
    assert.equal(trip.records.length, place.id + 1)
    if (place.id === 2) {
      const data = trip.snapshot()
      trip.dispose()
      trip = await createTrip(data)
      assert.equal(trip.here?.id, place.id)
      assert.deepEqual(trip.records, [0, 1, 2])
    }
    trip.interact()
    until(() => !trip.autoWalk, 700)
    trip.mount()
    assert.ok(trip.s.driving)
    console.log('PASS', place.name, 'enter, investigate, return to vehicle')
  }
  trip.dispose()
  trip = await createTrip()
  trip.cruise(1)
  run(150)
  trip.tick({ x: 1, y: 1, brake: false })
  assert.ok(!trip.s.car.cruise)
  until(() => trip.s.car.velocity < 0.1, 150, { ...idle, brake: true })
  trip.dispose()
  trip = await createTrip(
    JSON.stringify({
      version: 1,
      next: 0,
      records: [],
      car: { x: 25, y: 103, angle: 0 },
      hero: { x: 25, y: 103 },
      driving: true,
    }),
  )
  trip.s.paused = false
  for (let k = 0; k < 240; k++) trip.tick({ ...idle, y: 1 })
  assert.ok(trip.s.car.y > 109 && trip.s.car.y < 113, 'vehicle should stop in front of the narrow door')
  trip.dispose()
  console.log(
    'PASS',
    Math.round(distance),
    'm, fixed step physics, checkpoint restore, manual takeover, braking and building collision',
  )
}
