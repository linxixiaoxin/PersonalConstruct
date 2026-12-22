import * as T from 'three'
import { figure } from '../artActors'
import { Pack } from '../artModels'
import { residents } from './residents'
import { actor } from '../types'
import { dist } from '../simGeometry'
import type { Trip } from './trip'

function model(mat: T.Material, id: number) {
  const r = residents[id]
  const body = figure(mat, r.slot === 0 ? 'ally' : 'traveler', r.color)
  const group = new T.Group()
  // Load box and wheels are visible only on the road between two shifts.
  if (r.slot === 3) {
    const p = new Pack()
    p.box(0x314645, 0, 0.58, 0, 0.73, 0.41, 1.85)
    p.box(r.color, 0, 0.71, 0.89, 1.15, 0.82, 0.86)
    p.box(0xffd488, 0, 0.89, 0.91, 1.17, 0.12, 0.87)
    p.box(0x23373e, 0, 1, -0.83, 0.65, 0.64, 0.42)
    p.box(0xffebbd, 0, 1.04, -1.08, 0.41, 0.24, 0.09)
    p.cyl(0x253139, 0, 0.36, -0.77, 0.35, 0.27, 0, Math.PI / 2)
    for (const dx of [-1, 1]) p.cyl(0x253139, dx * 0.44, 0.34, 0.8, 0.34, 0.29, 0, Math.PI / 2)
    group.add(p.mesh(mat))
    body.root.add(group)
  }
  body.root.scale.setScalar([0.98, 1.04, 0.94, 1.02][r.slot])
  return { body, group }
}

export function residentCast(scene: T.Scene, mat: T.Material) {
  const pool = new Map<number, ReturnType<typeof model>>()
  const tag = new T.Vector3()
  const labels = new Map<number, { x: number; y: number }>()
  function draw(t: Trip, camera: T.Camera, width: number, height: number) {
    labels.clear()
    for (const npc of pool.values()) npc.body.root.visible = false
    for (const pos of t.people.visible(t.s)) {
      let npc = pool.get(pos.id)
      if (!npc) {
        npc = model(mat, pos.id)
        pool.set(pos.id, npc)
        scene.add(npc.body.root)
      }
      const riding = !!t.people.data.people[pos.id].journey
      npc.body.update({ ...pos, hp: 100, moving: pos.moving && !riding }, t.s)
      npc.group.visible = riding
      if (t.s.driving || riding || dist(actor(t.s), pos) > 14) continue
      tag.set(pos.x, 2.32, -pos.y).project(camera)
      if (tag.z < 1 && tag.z > -1 && Math.abs(tag.x) < 0.94 && Math.abs(tag.y) < 0.94)
        labels.set(pos.id, { x: ((tag.x + 1) * width) / 2, y: ((1 - tag.y) * height) / 2 })
    }
  }
  return { draw, labels }
}
