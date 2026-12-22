import * as T from 'three'
import { Pack, placard, rand } from '../artModels'
import { country } from '../artCountry'
import { building, center, chunkLength, chunkOf, lane, nearest, places, walls, type Place } from './route'

const cream = 0xfff1ce,
  steel = 0x374955,
  glass = 0x47798b,
  brass = 0xf4af43
function roofAndRoom(root: T.Group, p: Pack, mat: T.Material, site: Place) {
  const { x, y, id, w, d, color } = site,
    z = -y,
    front = z + d / 2
  const top = new Pack()
  p.box(0xc5b48f, x, 0.012, z, w + 1, 0.06, d + 1)
  p.box(0xede3c6, x, 0.051, z, w, 0.045, d)
  for (let i = -3; i <= 3; i++) p.box(0xb7b095, x + i * 1.4, 0.075, z, 0.022, 0.003, d)
  for (const b of building(site)) {
    const { x: bx, y: by, w: bw, d: bd, height: h } = b
    if (b.kind === 'post') continue
    if (b.kind === 'pump') {
      p.box(steel, bx, 0.13, -by, 1.4, 0.26, 1.18)
      p.box(color, bx, 0.86, -by, 1.04, 1.58, 0.77)
      p.box(cream, bx, 1.62, -by, 1.18, 0.85, 0.82)
      p.box(steel, bx, 1.68, -by + 0.42, 0.87, 0.42, 0.05)
      p.box(0x86e8b8, bx, 1.73, -by + 0.46, 0.54, 0.13, 0.04)
      p.cyl(steel, bx + 0.59, 1, -by, 0.051, 1.52)
      p.line(steel, [bx + 0.56, 0.26, -by], [bx + 0.58, 1.3, -by + 0.47], 0.111)
    } else if (b.kind === 'wall') {
      p.box(color, bx, 0.27, -by, bw, 0.55, bd)
      top.box(cream, bx, h / 2, -by, bw, h, bd)
      top.box(color, bx, 0.65, -by, bw + 0.04, 0.22, bd + 0.04)
    } else if (b.kind === 'pylon') {
      p.cyl(steel, bx, h / 2, -by, 0.31, h)
      p.cyl(brass, bx, 0.68, -by, 0.34, 0.76)
      const sign = placard('0' + (id + 1) + '  ' + site.name, site.sign, '#fff7d5', 6.4, 1.62)
      sign.position.set(bx, h, -by + 0.35)
      root.add(sign)
    } else if (b.kind === 'desk') {
      p.box(steel, bx, 0.56, -by, bw, 1, bd)
      p.box(0xbe8052, bx, 1.12, -by, bw + 0.2, 0.12, bd + 0.12)
      p.box(cream, bx + 0.1, 1.21, -by, 0.75, 0.06, 0.54, [0, 0.25, 0])
      p.box(color, bx - 1, 0.89, -by + 0.52, 0.66, 0.3, 0.04)
      p.box(0x262e32, bx - 1, 1.46, -by, 0.69, 0.56, 0.36)
      p.box(0x60e9c5, bx - 1, 1.5, -by + 0.2, 0.45, 0.18, 0.04)
    } else if (id === 1) {
      // Two first-aid beds, complete with headrests and oxygen tanks.
      for (const q of [-1, 1]) {
        const zz = -by + q * 1.56
        p.box(steel, bx, 0.56, zz, 1.5, 0.82, 2.84)
        p.box(cream, bx, 1.08, zz, 1.5, 0.25, 2.8)
        p.box(0xa9d1c9, bx, 1.31, zz - 0.86, 1.16, 0.21, 0.57)
        p.box(0x358d87, bx, 1.27, zz + 0.59, 1.53, 0.25, 1.53)
        p.box(cream, bx, 1.41, zz + 0.59, 0.72, 0.03, 0.23)
        p.box(cream, bx, 1.413, zz + 0.59, 0.23, 0.03, 0.72)
      }
    } else if (id === 2) {
      p.box(steel, bx, 1, -by, bw, 2, bd)
      for (let i = -2; i <= 2; i++) {
        p.box(0x233239, bx, 2.13, -by + i * 1.3, 1.27, 0.25, 1.08)
        for (const r of [-1, 0, 1])
          p.box(r === 1 ? brass : 0x63eabf, bx + r * 0.33, 2.26, -by + i * 1.3, 0.21, 0.06, 0.25)
      }
    } else if (id === 3) {
      for (const j of [-1, 1]) {
        p.cyl(steel, bx + j * 0.41, 1.1, -by, 0.38, bd, Math.PI / 2)
        for (const a of [-2, 0, 2]) p.cyl(brass, bx + j * 0.41, 1.1, -by + a, 0.46, 0.32, Math.PI / 2)
      }
    } else {
      p.box(steel, bx, 0.7, -by, bw, 1.3, bd)
      for (let q = -2; q <= 2; q++) {
        p.box(id === 1 ? cream : 0xb58150, bx, 1.48, -by + (bd * q) / 5, bw - 0.14, 0.47, bd * 0.18)
        p.box(color, bx, 1.73, -by + (bd * q) / 5, 0.23, 0.04, bd * 0.18)
      }
    }
  }
  // Cutaway keeps the rear wall, letting each location retain its identity on foot.
  p.box(cream, x, 1.36, z - d / 2, w, 2.72, 0.35)
  for (const side of [-1, 1]) {
    p.box(glass, x + side * w * 0.315, 1.65, z - d / 2 + 0.2, w * 0.255, 1.33, 0.12)
    p.box(steel, x + side * w * 0.315, 1.65, z - d / 2 + 0.3, 0.11, 1.33, 0.11)
    p.box(color, x + side * 1.18, 0.93, front, 0.28, 1.86, 0.38)
    const ex = x + side * w * 0.29
    top.box(glass, ex, 2, front + 0.2, w * 0.26, 1.57, 0.09)
    top.box(cream, ex, 2, front + 0.27, 0.11, 1.57, 0.11)
    top.box(steel, ex, 1.2, front + 0.28, w * 0.27, 0.09, 0.24)
    top.box(color, x + side * 1.13, 1.4, front + 0.2, 0.16, 2.8, 0.16)
    p.box(cream, x + side * 1.32, 0.15, front + 3, 0.11, 0.04, 5.8)
  }
  const tablet = placard(site.ledger, site.sign, '#fff2c9', 3.3, 1.25)
  tablet.position.set(x, 2, z - d / 2 + 0.5)
  tablet.rotation.x = -0.44
  root.add(tablet)
  top.box(color, x, 3.72, z, w + 1.25, 0.46, d + 1.55)
  top.box(cream, x, 4, z, w + 1, 0.13, d + 1.3)
  top.box(steel, x, 3.1, front + 0.7, 4.2, 0.17, 1.68)
  if (id === 0) {
    // Petrol canopy over the southern approach.
    top.box(color, x, 4, front + 3.5, 9, 0.5, 6.7)
    top.box(cream, x, 3.86, front + 3.5, 9.03, 0.13, 6.73)
    for (const a of [-1, 1]) top.box(cream, x + 4.2 * a, 2, front, 0.31, 4, 0.31)
  } else if (id === 1) {
    top.box(cream, x, 5, z, 4.7, 3.7, 0.35)
    top.box(0xcc3628, x, 5, z + 0.2, 0.83, 2.9, 0.1)
    top.box(0xcc3628, x, 5, z + 0.21, 2.9, 0.83, 0.1)
  } else if (id === 2) {
    for (let i = 0; i < 8; i++) {
      const a = 1.9 - i * 0.2,
        b = a - 0.2
      for (const side of [-1, 1]) {
        top.line(i % 2 ? cream : color, [x + side * a, 4 + 3 * i, z], [x + side * b, 7 + 3 * i, z], 0.19)
        top.line(steel, [x + side * a, 4 + 3 * i, z], [x - side * b, 7 + 3 * i, z], 0.11)
      }
    }
    top.rock(0xff512d, x, 28, z, 0.46, 0.62, 0.46)
  } else if (id === 3) {
    for (const a of [-1, 1]) {
      top.cyl(steel, x + a * 4, 10, z, 1.65, 12)
      for (const h of [8, 11, 14, 16]) top.cyl(color, x + a * 4, h, z, 1.7, 0.5)
    }
  } else {
    top.box(steel, x, 6, z, 6, 4, 5)
    top.box(glass, x, 7, z, 6.15, 1.6, 5.1)
    top.box(color, x, 8.22, z, 7, 0.42, 6)
    top.cyl(cream, x, 11, z, 0.08, 6)
    top.box(0xef6538, x + 1.25, 13, z, 2.5, 1.25, 0.06)
  }
  const roof = top.mesh(mat)
  const label = placard(site.name, site.sign, '#fff7da', 7.4, 1.45)
  label.position.set(x, 4.43, front + (id === 0 ? 6.91 : 1.0))
  roof.add(label)
  root.add(roof)
  return roof
}

function strip(
  p: Pack,
  a: number,
  b: number,
  x: number,
  u: number,
  h: number,
  offset: number,
  width: number,
  color: number,
) {
  const l = offset - width / 2,
    r = offset + width / 2
  p.tri(color, [x + l, h, -a], [x + r, h, -a], [u + l, h, -b])
  p.tri(color, [x + r, h, -a], [u + r, h, -b], [u + l, h, -b])
}
function terrainTone(y: number) {
  const stop = nearest(y),
    shade = new T.Color(country[stop.id].ground)
  const other = places[stop.id + Math.sign(y - stop.y)]
  if (other) {
    const t = Math.max(0, 0.5 - (Math.abs(other.y - y) - Math.abs(stop.y - y)) / 440)
    shade.lerp(new T.Color(country[other.id].ground), t)
  }
  return shade.getHex()
}
export function section(k: number, mat: T.Material) {
  const root = new T.Group(),
    p = new Pack(),
    random = rand(k * 3812 + 9157)
  const a = k * chunkLength,
    b = a + chunkLength
  const site = places.find((q) => chunkOf(q.y) === k)
  const roof = site ? roofAndRoom(root, p, mat, site) : undefined
  for (const box of walls) {
    if (chunkOf(box.y) !== k) continue
    if (box.kind === 'pine') {
      const snowy = nearest(box.y).id === 2
      p.cyl(0x785139, box.x, 1.6, -box.y, 0.21, 3.2)
      for (let j = 0; j < 3; j++)
        p.line(
          j === 2 && snowy ? 0xe2f5ff : 0x457254,
          [box.x, 1 + j * 1.3, -box.y],
          [box.x, 5.4 + j * 1.3, -box.y],
          2.1 - j * 0.39,
          true,
        )
    }
  }
  for (let y = a; y < b; y += 4) {
    const n = y + 4,
      x = center(y),
      u = center(n),
      stop = nearest(y)
    const ice = y >= 1620 && y < 1810
    strip(p, y, n, x, u, -0.035, 0, 655, terrainTone(y))
    if (ice) {
      strip(p, y, n, x, u, -0.019, 0, 170, 0x66b3c4)
      strip(p, y, n, x, u, -0.008, 0, 18, 0xb2d2d1)
      for (const side of [-1, 1]) {
        p.box(steel, center(y + 2) + side * 9, 0.52, -y - 2, 0.29, 1.04, 0.32)
        p.line(cream, [x + side * 9, 0.96, -y], [u + side * 9, 0.96, -n], 0.22)
        p.line(steel, [x + side * 9, 0.52, -y], [u + side * 9, 0.52, -n], 0.15)
        p.rock(0xd7f3f9, x + side * (22 + random() * 33), 0, -y, 2 + random() * 4, 0.38, 1.4, y)
      }
    }
    if (Math.abs(y - stop.checkpoint.y) < 99)
      strip(p, y, n, lane(y, stop), lane(n, stop), -0.007, 0, 8, 0xc6ad87)
    strip(p, y, n, x, u, 0.002, 0, 13.6, ice ? 0xe6edf0 : 0xb39c83)
    strip(p, y, n, x, u, 0.009, 0, 12.2, ice ? 0x87bbc8 : 0x4b5055)
    for (const s of [-1, 1]) {
      strip(p, y, n, x, u, 0.014, s * 5.69, 0.13, cream)
      strip(p, y, n, x, u, 0.013, s * 2.58, 2.4, ice ? 0x92c7d2 : 0x4d5359)
    }
    if (y % 8 === 0) strip(p, y, n, x, u, 0.019, 0, 0.17, brass)
    for (let r = 0; r < 6; r++) {
      const start = random() * 3.1
      const xpos = x + ((u - x) * start) / 4
      const end = xpos + (u - x) * 0.12
      strip(
        p,
        y + start,
        y + start + 0.48,
        xpos,
        end,
        0.021,
        (random() - 0.5) * 11,
        0.12,
        ice ? 0xb4dade : 0x55595c,
      )
    }
    if (y % 32 === 0) {
      // High voltage lines continue on both sides of a chunk boundary.
      const towerX = x - 42,
        next = center(y + 32) - 42
      p.cyl(0x775039, towerX, 4.9, -y, 0.155, 9.8)
      p.box(0x5e422e, towerX, 9, -y, 3.4, 0.17, 0.22)
      for (const v of [-1.4, 1.4]) {
        p.cyl(steel, towerX + v, 9.21, -y, 0.12, 0.41)
        p.line(steel, [towerX + v, 9.4, -y], [(towerX + next) / 2 + v, 8.5, -y - 16], 0.051)
        p.line(steel, [(towerX + next) / 2 + v, 8.5, -y - 16], [next + v, 9.4, -y - 32], 0.051)
      }
    }
    if (y % 16 === 0 && Math.abs(y - stop.y) > 112 && !ice) {
      for (const s of [-1, 1]) {
        p.box(cream, x + s * 7, 0.41, -y, 0.19, 0.84, 0.25)
        p.box(steel, x + s * 7, 0.62, -y, 0.2, 0.2, 0.26)
        p.box(brass, x + s * 7, 0.65, -y + 0.138, 0.11, 0.11, 0.04)
      }
    }
    for (const sign of [-1, 1]) {
      const pal = country[stop.id]
      if (y % 16 === 0) {
        const h = 12 + random() * 44
        const cx = x + sign * (79 + random() * 49)
        p.rock(pal.rock, cx, 2, -y, 28, h, 32, random() * 6)
        p.rock(stop.id === 2 ? 0xe6faff : 0xd99864, cx, h * 0.67, -y, 14, h * 0.36, 19)
        p.rock(pal.rock, x + sign * 53, 0, -y, 7, 2 + random() * 6, 16)
      }
      if (ice) continue
      for (let r = 0; r < 4; r++) {
        const tx = x + sign * (8 + random() * 37),
          z = -y - r
        if (Math.abs(y - stop.y) < 105 && sign === stop.side && Math.abs(tx - x) < 40) continue
        const h = 0.18 + random() * 0.44
        if (r > 0) {
          p.rock(r === 1 ? pal.grass : pal.rock, tx, 0, z, h, h * 0.57, h * 0.85, tx)
        } else if (stop.id === 2 || stop.id === 4) {
          p.rock(pal.grass, tx, 0, z, 0.84, 0.41, 0.58)
        } else if (random() < 0.26) {
          p.cyl(pal.grass, tx, 1, z, 0.21, 2.3)
          p.cyl(pal.grass, tx + 0.37, 1, z, 0.13, 0.75, 0, Math.PI / 2)
          p.cyl(pal.grass, tx + 0.69, 1.25, z, 0.13, 0.62)
        } else p.rock(pal.grass, tx, 0, z, 1, 0.41, 0.85)
      }
    }
  }
  if (site) {
    const { x, y, side } = site
    p.box(0xc8ae89, x, -0.012, -y, site.w + 10, 0.031, 52)
    for (const i of [-1, 1])
      p.box(cream, site.checkpoint.x + i * 1.69, 0.037, -site.checkpoint.y, 0.12, 0.024, 6.9)
    p.box(cream, site.checkpoint.x, 0.037, -site.checkpoint.y - 3.45, 3.5, 0.024, 0.13)
    const sign = placard(site.name + (side === 1 ? '   ↗' : '   ↖'), '#17665d', '#fff8d6', 6.9, 1.72)
    sign.position.set(center(y) + side * 12.9, 4.3, -y + 71)
    for (const dx of [-2.44, 2.44]) p.cyl(steel, sign.position.x + dx, 2, -y + 70.88, 0.091, 4.4)
    root.add(sign)
  }
  root.add(p.mesh(mat))
  const beacon = site
    ? new T.Mesh(new T.BoxGeometry(0.32, 0.28, 0.4), new T.MeshBasicMaterial({ color: 0xffd56a }))
    : undefined
  if (site && beacon) {
    beacon.position.set(site.x + 1.18, 1.99, -site.y + site.d / 2)
    root.add(beacon)
  }
  return { root, roof, site, beacon }
}
