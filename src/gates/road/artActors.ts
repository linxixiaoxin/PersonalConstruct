import * as T from 'three'
import { Pack, paint, rand } from './artModels'
import { actor, type Road, type Unit } from './types'

const leather = 0x533526,
  boot = 0x2e2728,
  skin = 0xc98154,
  iron = 0x273441
function circle(inner: number, outer: number, color: number, opacity = 1, arc = Math.PI * 2) {
  const m = new T.Mesh(
    new T.RingGeometry(inner, outer, 52, 1, Math.PI / 2 - arc / 2, arc),
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}

export function figure(mat: T.Material, role: 'hero' | 'foe' | 'ally' | 'traveler', jacket?: number) {
  const hero = role === 'hero',
    foe = role === 'foe',
    ally = role === 'ally',
    traveler = role === 'traveler'
  const coat = jacket ?? (foe ? 0xa23226 : ally ? 0xe48a24 : traveler ? 0x515094 : 0x13867e)
  const hair = foe ? 0x412626 : ally ? 0x332224 : 0x512d21
  const scarf = foe ? 0x342831 : ally ? 0x186370 : traveler ? 0xbad8fc : 0xffb52d
  const ring = jacket ?? (foe ? 0xf45342 : ally ? 0xf6bc46 : traveler ? 0xb3adff : 0x34fcd1)
  const root = new T.Group(),
    body = new T.Group(),
    arms: T.Mesh[] = [],
    legs: T.Mesh[] = []
  const torso = new Pack()
  torso.round(iron, 0, 0.896, 0, 0.437, 0.308, 0.39, 0.102)
  torso.round(coat, 0, 1.148, 0, 0.514, 0.556, 0.426, 0.113)
  torso.box(leather, 0, 0.984, 0, 0.521, 0.099, 0.433)
  torso.box(0xe4bb74, 0.007, 0.984, -0.228, 0.121, 0.073, 0.038)
  torso.box(0xcfaf77, 0.248, 1.028, 0.042, 0.137, 0.145, 0.265)
  torso.round(0x51392c, 0, 1.232, 0.268, 0.482, 0.537, 0.273, 0.089)
  torso.box(0x9b653a, 0, 1.252, 0.409, 0.387, 0.273, 0.073)
  for (const s of [-1, 1]) {
    torso.box(leather, s * 0.139, 1.222, 0.451, 0.053, 0.287, 0.037)
    torso.box(leather, s * 0.141, 1.258, -0.212, 0.048, 0.339, 0.053)
  }
  torso.cyl(scarf, 0, 1.421, 0, 0.272, 0.127)
  torso.round(skin, 0, 1.651, -0.026, 0.435, 0.417, 0.433, 0.142)
  torso.round(hair, 0, 1.78, 0.018, 0.476, 0.264, 0.47, 0.119)
  for (const s of [-1, 1]) torso.box(boot, 0.09 * s, 1.649, -0.246, 0.042, 0.056, 0.023)
  if (ally) {
    torso.rock(hair, 0, 1.597, 0.27, 0.118, 0.29, 0.112)
    torso.rock(0xf9ba4c, 0, 1.861, 0.009, 0.278, 0.19, 0.279)
    torso.box(0xca781b, 0, 1.82, -0.188, 0.536, 0.044, 0.344)
  } else if (traveler) {
    torso.cyl(0x303558, 0, 1.899, 0, 0.253, 0.133)
    torso.cyl(0xb2aca4, 0, 1.812, 0, 0.266, 0.062)
    torso.box(0x3a4861, 0, 1.823, -0.185, 0.443, 0.04, 0.319)
  } else if (hero) {
    torso.cyl(0xdbc185, 0, 1.854, 0, 0.336, 0.047)
    torso.cyl(0xe7c784, 0, 1.936, 0, 0.237, 0.197)
    torso.cyl(0x996232, 0, 1.911, 0, 0.241, 0.088)
    torso.cyl(0x2e6c6d, 0, 1.942, -0.224, 0.072, 0.047, Math.PI / 2)
  } else {
    torso.cyl(0x91281d, 0, 1.759, 0, 0.263, 0.115)
    torso.box(iron, 0, 1.535, -0.212, 0.389, 0.134, 0.14)
  }
  body.add(torso.mesh(mat))
  const tail = new Pack()
  tail.box(scarf, 0, -0.229, 0.048, 0.131, 0.464, 0.054)
  tail.box(scarf, 0.089, -0.174, 0.05, 0.126, 0.36, 0.047, [0, 0, 0.296])
  const scarfEnd = tail.mesh(mat)
  scarfEnd.position.set(-0.195, 1.468, 0.364)
  body.add(scarfEnd)
  for (const s of [-1, 1]) {
    const arm = new Pack()
    arm.round(coat, 0, -0.139, 0, 0.189, 0.376, 0.22, 0.079)
    arm.line(skin, [0, -0.267, 0], [0, -0.501, -0.152], 0.136)
    arm.rock(leather, 0, -0.517, -0.174, 0.105, 0.139, 0.109)
    if (s === 1 && !traveler) {
      if (ally) {
        arm.box(0x92a4aa, 0, -0.541, -0.228, 0.056, 0.067, 0.535)
        arm.cyl(iron, 0, -0.543, -0.462, 0.094, 0.058)
      } else {
        arm.box(iron, -0.012, -0.682, -0.187, 0.096, 0.573, 0.153)
        arm.box(leather, -0.016, -0.286, -0.164, 0.125, 0.322, 0.162)
        arm.box(boot, -0.01, -0.992, -0.201, 0.065, 0.257, 0.079)
      }
    }
    const a = arm.mesh(mat)
    a.position.set(s * 0.31, 1.345, 0)
    body.add(a)
    arms.push(a)
    const leg = new Pack()
    leg.box(iron, 0, -0.226, 0, 0.195, 0.422, 0.265)
    leg.box(0x3d5262, 0, -0.508, 0, 0.17, 0.26, 0.209)
    leg.box(boot, 0, -0.689, -0.041, 0.217, 0.238, 0.34)
    leg.box(leather, 0, -0.568, 0.008, 0.225, 0.095, 0.259)
    const l = leg.mesh(mat)
    l.position.set(s * 0.127, 0.819, 0)
    body.add(l)
    legs.push(l)
  }
  const mark = circle(0.566, 0.624, ring)
  mark.position.y = 0.082
  const shadow = circle(0, 0.379, 0x24172b, 0.245)
  shadow.position.y = 0.026
  shadow.scale.y = 0.75
  const glow = circle(0.48, 0.666, ring, 0.18)
  glow.position.y = 0.079
  const facing = circle(0.67, 0.818, ring, 0.91, 0.706)
  facing.position.y = 0.088
  root.add(body, mark, glow, facing, shadow)
  if (ally) body.scale.setScalar(0.96)
  function update(unit: Unit, s: Road) {
    root.visible = unit.hp > 0 && (!hero || !s.driving)
    if (!root.visible) return
    root.position.set(unit.x, 0.045, -unit.y)
    root.rotation.y = -unit.angle
    const phase = s.time * 12.75 + (foe ? 1.3 : ally ? 0.69 : 0)
    const stride = unit.moving ? Math.sin(phase) : 0
    body.position.y = unit.moving ? 0.088 * Math.abs(stride) : 0.016 * Math.sin(s.time * 3 + unit.x)
    const evading = hero && Number(s.local.evade) > 0
    body.rotation.x = evading ? -0.752 : unit.moving ? -0.139 : 0
    body.position.z = evading ? 0.206 : 0
    for (let i = 0; i < 2; i++) {
      const swing = stride * (i === 0 ? 1 : -1)
      legs[i].rotation.x = swing * 0.595
      arms[i].rotation.x = i === 1 && (hero || foe) ? 1.31 + 0.08 * swing : -0.536 * swing + 0.217
    }
    scarfEnd.rotation.x = -0.531 - 0.26 * Math.sin(s.time * 5.19) - 0.536 * (unit.moving ? 1 : 0)
    scarfEnd.rotation.z = -0.394 + 0.201 * Math.cos(s.time * 3.847)
  }
  return { root, update }
}

function dust(count: number, size: number) {
  const map = paint(64, 64, (g) => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, '#ffffffff')
    gradient.addColorStop(0.29, '#ffffff90')
    gradient.addColorStop(1, '#ffffff00')
    g.fillStyle = gradient
    g.fillRect(0, 0, 64, 64)
  })
  const attr = new T.BufferAttribute(new Float32Array(count * 3), 3)
  attr.setUsage(T.DynamicDrawUsage)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', attr)
  const material = new T.PointsMaterial({
    color: 0xffdda4,
    map,
    size,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  return { attr, material, points }
}

export function actors(mat: T.Material) {
  const root = new T.Group()
  const hero = figure(mat, 'hero'),
    ally = figure(mat, 'ally'),
    foe = figure(mat, 'foe')
  const travelers: ReturnType<typeof figure>[] = []
  const shield = new T.Mesh(
    new T.SphereGeometry(1.34, 18, 11),
    new T.MeshBasicMaterial({ color: 0x45ffcf, transparent: true, opacity: 0.17, depthWrite: false }),
  )
  const reveal = circle(0.97, 1, 0xffdf78, 0.624)
  const tent = new Pack()
  for (const x of [-2, 2]) {
    tent.line(leather, [x, 0.034, -2.16], [x, 2.42, -2.16], 0.084)
    tent.line(leather, [x, 0.034, 2.16], [x, 2.42, -2.16], 0.069)
  }
  tent.line(leather, [-2, 2.42, -2.16], [2, 2.42, -2.16], 0.08)
  tent.box(0xb87945, 0, 1.266, -2.17, 4.11, 2.313, 0.078)
  tent.box(0xf9d488, 0, 2.292, -1.52, 4.166, 0.067, 1.43, [0.191, 0, 0])
  const shelter = tent.mesh(mat),
    border = circle(3.094, 3.2, 0x6fffc3, 0.77)
  const grit = dust(660, 0.218),
    wake = dust(48, 1.83)
  const random = rand(177)
  const mult = Array.from({ length: grit.attr.count }, () => [random(), random(), random()])
  const traces = new T.BufferAttribute(new Float32Array(96 * 6), 3)
  traces.setUsage(T.DynamicDrawUsage)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', traces)
  const beams = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({ color: 0xffef8f, transparent: true, opacity: 0.93 }),
  )
  beams.frustumCulled = false
  root.add(hero.root, ally.root, foe.root, shield, reveal, shelter, border, grit.points, wake.points, beams)
  function update(s: Road) {
    hero.update(s.hero, s)
    ally.update(s.ally, s)
    foe.update(s.foe, s)
    // The simulation only exposes people within perception range. Reuse the
    // same pool across changes of focus, never retain a hidden person's pose.
    const present = s.neighbors ?? []
    for (let i = 0; i < present.length; i++) {
      if (!travelers[i]) {
        travelers[i] = figure(mat, 'traveler')
        root.add(travelers[i].root)
      }
      travelers[i].update({ ...present[i], hp: 100, moving: false }, s)
    }
    for (let i = present.length; i < travelers.length; i++) travelers[i].root.visible = false
    const u = actor(s)
    shield.visible = Number(s.local.shield) > 0
    shield.position.set(u.x, 0.96, -u.y)
    shield.scale.setScalar(s.driving ? 2.4 : 1)
    reveal.visible = Number(s.local.revealed) > 0
    reveal.position.set(u.x, 0.106, -u.y)
    reveal.scale.setScalar(1 + (s.time % 1.41) * 5.6)
    reveal.material.opacity = 0.81 * (1 - (s.time % 1.41) / 1.41)
    shelter.visible = border.visible = !!s.flags.shelter
    shelter.position.set(Number(s.local.tentX) || 0, 0, -(Number(s.local.tentY) || 0))
    border.position.copy(shelter.position)
    border.position.y = 0.095
    const count = Math.min(s.shots.length, traces.count / 2)
    for (let i = 0; i < count; i++) {
      const shot = s.shots[i]
      traces.setXYZ(2 * i, shot.from.x, 1.321, -shot.from.y)
      traces.setXYZ(2 * i + 1, shot.to.x, 1.082, -shot.to.y)
    }
    geometry.setDrawRange(0, 2 * count)
    if (count) traces.needsUpdate = true
    grit.points.visible = s.storm > 0.01
    if (grit.points.visible) {
      grit.material.color.setHex(s.site === 2 ? 0xeafaff : 0xffda92)
      grit.material.opacity = 0.97 * s.storm
      for (let i = 0; i < grit.attr.count; i++) {
        const [a, b, c] = mult[i]
        grit.attr.setXYZ(
          i,
          u.x + (((a + s.time * (0.28 + b * 0.36)) % 1) - 0.5) * 46,
          0.2 + b * 9,
          -u.y + (((c + s.time * 0.132) % 1) - 0.5) * 51,
        )
      }
      grit.attr.needsUpdate = true
    }
    const velocity = Math.abs(s.car.velocity)
    wake.points.visible = !s.car.gone && velocity > 1
    if (wake.points.visible) {
      wake.points.position.set(s.car.x, 0, -s.car.y)
      wake.points.rotation.y = -s.car.angle
      wake.material.opacity = Math.min(1, velocity / 13) * (Math.abs(s.car.x) > 5 ? 0.32 : 0.115)
      for (let i = 0; i < wake.attr.count; i++) {
        const [a, b, c] = mult[i],
          age = (a + s.time * 1.28) % 1
        wake.attr.setXYZ(
          i,
          (i % 2 === 0 ? 1 : -1) * (1 + b * age * 1.35),
          0.166 + age * c * 1.07,
          1.68 + age * velocity * 0.335,
        )
      }
      wake.attr.needsUpdate = true
    }
  }
  return { root, update }
}
