import * as T from 'three'
import { Pack, placard } from './artModels'
import { garage, generator, radio, supplies, pump, type Road } from './types'
import type { Layout } from './artRoutes'
import { country } from './artCountry'

const tyre = 0x27292c,
  iron = 0x3c4852,
  steel = 0x849494,
  glass = 0x30566a,
  sand = 0xe8c692
const rust = 0xb44a2b,
  cream = 0xffedca,
  yellow = 0xffbf37,
  green = 0x1d786b,
  gasRed = 0xd94132

function roadblock(p: Pack, x: number, z: number, w: number) {
  for (const side of [-1, 1]) {
    p.box(0x655446, x + side * w * 0.388, 0.15, z, 0.48, 0.3, 1.32)
    p.box(iron, x + side * w * 0.388, 0.752, z, 0.184, 1.504, 0.172)
    p.cyl(tyre, x + side * w * 0.388, 1.45, z, 0.174, 0.219)
    p.cyl(0xff9700, x + side * w * 0.388, 1.702, z, 0.135, 0.31)
  }
  p.box(cream, x, 0.897, z, w, 0.727, 0.245)
  for (let j = -3; j <= 3; j++) p.box(gasRed, x + w * j * 0.136, 0.897, z, 0.365, 0.724, 0.271, [0, 0, -0.47])
  for (let j = 0; j < 3; j++) {
    const dx = x + w * (j * 0.328 - 0.326)
    p.box(iron, dx, 0.054, z + 0.92, 0.492, 0.108, 0.492)
    p.line(0xf25d23, [dx, 0.087, z + 0.92], [dx, 0.901, z + 0.92], 0.235, true)
    p.cyl(cream, dx, 0.475, z + 0.92, 0.126, 0.112)
  }
  p.box(iron, x, 1.511, z, 1.39, 1, 0.25)
  p.box(yellow, x, 1.521, z + 0.15, 0.908, 0.144, 0.08)
  for (const sign of [-1, 1])
    p.box(yellow, x + 0.3, 1.521 + sign * 0.133, z + 0.15, 0.489, 0.14, 0.089, [0, 0, -sign * 0.763])
}

function wreck(p: Pack, x: number, z: number, w: number, d: number) {
  p.box(tyre, x, 0.42, z, w * 0.91, 0.47, d * 0.99)
  p.box(0x783528, x, 0.735, z, w, 0.72, d)
  p.box(0xa75531, x, 0.993, z, w * 0.982, 0.27, d)
  p.box(iron, x, 1.432, z - d * 0.073, w * 0.906, 0.836, d * 0.581)
  p.box(0x283e4b, x, 1.41, z - d * 0.073, w * 0.92, 0.684, d * 0.61)
  p.box(rust, x, 1.892, z - d * 0.073, w * 0.946, 0.16, d * 0.605)
  for (const s of [-1, 1]) {
    for (const n of [-1, 1]) {
      p.box(0x673331, x + w * s * 0.447, 1.445, z + d * (n * 0.296 - 0.073), 0.126, 0.84, 0.113)
      p.cyl(tyre, x + s * w * 0.468, 0.414, z + n * d * 0.323, 0.47, 0.367, 0, Math.PI / 2)
      p.cyl(0x604738, x + s * w * 0.486, 0.414, z + n * d * 0.323, 0.255, 0.338, 0, Math.PI / 2)
    }
    p.box(0x713720, x + s * w * 0.471, 1.462, z, 0.103, 0.861, 0.124)
    p.box(steel, x + s * w * 0.391, 0.824, z + d * 0.502, 0.411, 0.272, 0.092)
  }
  p.box(iron, x, 0.491, z + d * 0.502, w, 0.218, 0.205)
  p.box(iron, x, 0.907, z + d * 0.5, 1.372, 0.317, 0.118)
  p.box(0x904125, x, 1.36, z + d * 0.398, w * 0.797, 0.095, d * 0.234, [0.416, 0, 0])
  p.box(0x774530, x + 0.633, 1.036, z - d * 0.477, 0.52, 0.32, 0.31)
  for (let j = 0; j < 3; j++) p.cyl(tyre, x - w * 0.375, 0.141 + j * 0.259, z - d * 0.402, 0.43, 0.25)
}

function tower(p: Pack, x: number, z: number) {
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      p.line(iron, [x + i * 2, 0, z + j * 2], [x + i * 1.54, 7.79, z + j * 1.54], 0.217)
      p.line(iron, [x + i * 1.8, 1, z + j * 1.8], [x - i * 1.58, 6.92, z + j * 1.58], 0.088)
      p.line(iron, [x + i * 1.8, 1, z + j * 1.8], [x + i * 1.58, 6.92, z - j * 1.58], 0.088)
    }
  p.cyl(rust, x, 9.3, z, 2.558, 3.94)
  p.cyl(cream, x, 9.3, z, 2.57, 0.62)
  for (const y of [7.4, 8.367, 10.246, 11.21]) p.cyl(iron, x, y, z, 2.632, 0.161)
  p.cyl(iron, x, 11.31, z, 2.768, 0.163)
  p.line(0x88503a, [x, 11.273, z], [x, 12.725, z], 3.04, true)
  for (const i of [-1, 1]) p.box(iron, x + i * 0.219, 5.96, z + 2.68, 0.047, 11.92, 0.04)
  for (let i = 1; i < 31; i++) p.box(iron, x, i * 0.381, z + 2.68, 0.476, 0.05, 0.049)
}

function machine(mat: T.Material, kind: 'generator' | 'radio' | 'supplies') {
  const p = new Pack()
  if (kind === 'generator') {
    p.box(iron, 0, 0.4, 0, 1.5, 0.8, 1.21)
    p.box(0xeb9d24, 0, 0.6, 0, 1.39, 0.798, 1.239)
    p.box(tyre, -0.306, 0.66, 0.629, 0.66, 0.435, 0.038)
    for (let i = 0; i < 5; i++) p.box(steel, -0.31, 0.5 + 0.08 * i, 0.653, 0.55, 0.021, 0.018)
    for (const x of [-0.703, 0.703]) p.box(iron, x, 0.625, 0, 0.1, 1.07, 1.348)
    for (const z of [-0.62, 0.62]) p.box(iron, 0, 1.131, z, 1.51, 0.1, 0.104)
    p.cyl(iron, 0.28, 1, 0, 0.15, 0.119)
    p.cyl(tyre, 0.31, 0.64, 0.64, 0.16, 0.064, Math.PI / 2)
  } else if (kind === 'radio') {
    p.box(0x85502b, 0, 0.583, 0, 1.98, 0.126, 1.1)
    for (const x of [-0.881, 0.881]) p.box(iron, x, 0.293, 0, 0.164, 0.585, 0.909)
    p.box(green, 0, 0.938, 0, 1.156, 0.618, 0.522)
    p.box(tyre, -0.257, 0.955, 0.277, 0.45, 0.3, 0.05)
    for (const x of [0.125, 0.372]) p.cyl(iron, x, 0.916, 0.259, 0.098, 0.199, Math.PI / 2)
    p.line(iron, [-0.452, 1.15, 0], [-0.751, 2.229, 0.182], 0.034)
    p.box(cream, 0.779, 0.67, 0.123, 0.292, 0.05, 0.54)
  } else {
    p.box(0x8c552b, 0, 0.351, 0, 1.31, 0.702, 1.125)
    p.box(0x4b3429, 0, 0.713, 0, 1.18, 0.02, 1.024)
    for (const x of [-0.536, 0.536]) p.box(0xc78045, x, 0.39, 0, 0.161, 0.791, 1.193)
    for (const z of [-0.54, 0.54]) p.box(0xcc8e54, 0, 0.73, z, 1.301, 0.126, 0.12)
    p.box(iron, 0, 0.552, 0.578, 0.381, 0.212, 0.047)
  }
  return p.mesh(mat)
}

// Keep chapter-specific landmarks in the same space as the underlying
// interactions. A changed outcome must still be visible on the next visit.
function chapter(root: T.Group, mat: T.Material, site: number) {
  const fixed = new Pack(),
    change = new Pack()
  let hideAfter: (s: Road) => boolean = () => false
  if (site === 1) {
    // Pharmacy refrigerator, compressor light, medical rescue flag.
    fixed.box(cream, 19, 0.83, -100, 1.813, 1.56, 1.178)
    fixed.box(steel, 19, 1.631, -100, 1.865, 0.129, 1.22)
    for (const dx of [-0.417, 0.417]) {
      fixed.box(glass, 19 + dx, 0.963, -99.392, 0.751, 0.935, 0.064)
      for (let j = 0; j < 3; j++) fixed.box(0x7dcbd7, 19 + dx, 0.667 + j * 0.28, -99.349, 0.67, 0.06, 0.052)
    }
    fixed.box(cream, 18, 2.173, -102.441, 1.201, 1.186, 0.064)
    fixed.box(green, 18, 2.173, -102.382, 0.833, 0.28, 0.05)
    fixed.box(green, 18, 2.173, -102.382, 0.28, 0.835, 0.05)
    change.box(0x38fac5, 19.566, 1.645, -99.362, 0.449, 0.065, 0.055)
    change.box(0x456457, 18.15, 0.239, -99.547, 0.426, 0.436, 0.466)
    for (const z of [-68, -129]) {
      fixed.cyl(iron, -13, 3.5, z, 0.121, 7)
      fixed.cyl(cream, -13, 7, z, 1.548, 0.87)
      fixed.rock(0xf3f1e3, -13, 8.255, z, 2.146, 2.097, 2.146)
      fixed.cyl(rust, -13, 8.4, z, 2.142, 0.166)
    }
    hideAfter = (s) => !s.flags.power
  } else if (site === 2) {
    // Slabs of ice along the shoulder, partly exposed rescue dinghy.
    for (let i = 0; i < 27; i++) {
      const z = -73 - i * 2.18,
        x = -14 + Math.sin(i * 0.711) * 2.9
      fixed.rock(i % 2 === 0 ? 0xdaf6f4 : 0x92c5db, x, 0.034, z, 2.73, 0.621, 1.68, i * 0.62)
    }
    change.box(0xe85529, -10.13, 0.37, -95.13, 1.35, 0.612, 2.894)
    change.rock(0xf98229, -10.13, 0.406, -96.472, 0.718, 0.463, 1.239)
    change.box(iron, -10.13, 0.666, -95.13, 1.057, 0.102, 2.536)
    for (const z of [-94.65, -95.815]) change.box(cream, -10.13, 0.747, z, 1.297, 0.121, 0.246)
    hideAfter = (s) => s.cleared
  } else if (site === 3) {
    for (let j = 0; j < 2; j++) {
      const x = -19 - j * 11,
        z = -114 + j * 35
      fixed.cyl(0x994d3c, x, 8.05, z, 1.8, 16.1)
      for (let i = 0; i < 4; i++) fixed.cyl(cream, x, 12.5 + i, z, 1.831, 0.52)
      fixed.cyl(iron, x, 16.1, z, 1.916, 0.421)
    }
    for (let i = 0; i < 2; i++) {
      const z = -94.5 - i * 4.86
      fixed.box(0x55675d, 26.697, 1.11, z, 7.433, 2.18, 4.76)
      for (const side of [-1, 1]) {
        fixed.box(0x91ada6, 26.7, 2.751, z + side * 1.162, 7.463, 0.143, 2.664, [side * 0.485, 0, 0])
        change.box(0xffb950, 26.7, 1.173, z + side * 2.393, 7.36, 1.619, 0.06)
        for (let j = 0; j < 8; j++) fixed.box(iron, 23.134 + j, 1.172, z + side * 2.448, 0.089, 2.217, 0.093)
      }
      change.box(0xffda71, 22.969, 1.145, z, 0.066, 1.603, 4.265)
    }
    fixed.cyl(0xad5d33, 15.15, 0.53, -101.92, 0.279, 11.967, 0, Math.PI / 2)
    hideAfter = (s) => !s.flags.sharedHeat
  } else if (site === 4) {
    for (const sign of [-1, 1]) {
      fixed.box(0x305865, sign * 7.6, 2.696, -117, 0.416, 5.392, 0.498)
      fixed.box(sand, sign * 7.6, 1.313, -117, 0.848, 2.626, 0.916)
      for (let i = 0; i < 3; i++) fixed.box(gasRed, sign * 7.6, 0.72 + i * 0.64, -117, 0.895, 0.364, 0.967)
      change.box(0x73512c, sign * 9, 0.927, -117, 1.426, 1.813, 1.626)
    }
    fixed.box(iron, 0, 5.586, -117, 16.093, 0.471, 0.401)
    for (let x = -6; x < 7; x++)
      fixed.tri(x % 2 ? yellow : rust, [x - 0.344, 5.35, -117], [x, 4.376, -117], [x + 0.344, 5.35, -117])
    for (let i = 0; i < 3; i++) {
      const z = -124 - i * 9
      change.box(iron, -9, 0.751, z, 2.623, 1.48, 6.434)
      change.box(0x526c4a, -9, 2.31, z - 1.3, 2.612, 2.199, 4.229)
      change.box(0xc58d4d, -9, 1.861, z + 2.062, 2.799, 1.795, 2.241)
      change.box(glass, -9, 2.177, z + 3.209, 2.524, 0.788, 0.064)
      for (const s of [-1, 1])
        for (const dz of [-2, 2])
          change.cyl(tyre, -9 + s * 1.252, 0.473, z + dz, 0.541, 0.431, 0, Math.PI / 2)
    }
    const crossing = placard('南北商路', '#24574b', '#fff9e8', 5, 0.995)
    crossing.position.set(0, 5.632, -116.721)
    root.add(crossing)
    hideAfter = (s) => !s.flags.convoy
  } else return () => {}
  const prop = change.mesh(mat)
  root.add(fixed.mesh(mat), prop)
  return (s: Road) => {
    prop.visible = !hideAfter(s)
  }
}

export function depot(mat: T.Material, site: number, layout: Layout) {
  const root = new T.Group(),
    upper = new T.Group()
  const p = new Pack(),
    walls = new Pack(),
    roof = new Pack()
  const accent = [0x188886, 0x487c93, 0x377cb1, 0xa14228, 0x608754][site] ?? green
  const fascia = [0xda4933, 0xbd7137, 0x147791, 0xd9642e, 0x397864][site] ?? gasRed
  const { x, y, w, h } = garage
  p.box(0xb5a48d, x, 0.012, -y, w, 0.07, h)
  for (let i = 0; i <= w; i++) p.box(0x8f8678, x - w / 2 + i, 0.051, -y, 0.035, 0.012, h)
  for (let i = 0; i <= h; i++) p.box(0x8f8678, x, 0.051, -y - h / 2 + i, w, 0.012, 0.035)
  for (const i of [-1, 1]) p.box(0xe5ba62, x + i * 1.99, 0.055, -y + 1.572, 0.131, 0.029, h * 0.682)
  for (const b of layout.blocks) {
    const z = -b.y
    if (b.kind === 'crate') {
      p.box(0xb17741,b.x,.8,z,b.w,1.6,b.h)
      for (const side of [-.36,.36]) p.box(iron,b.x+side*b.w,.81,z,.1,1.63,b.h+.03)
    }
    if (b.kind === 'barrier') roadblock(p, b.x, z, b.w)
    if (b.kind === 'wreck') wreck(p, b.x, z, b.w, b.h)
    if (b.kind === 'wall') {
      // A cutaway edge remains at full footprint even with the roof hidden.
      const tall = b.y >= 102 || b.x === 22
      const base = tall ? 2.63 : 0.68
      p.box(sand, b.x, base / 2, z, b.w, base, b.h)
      p.box(accent, b.x, 0.28, z, b.w + 0.045, 0.56, b.h + 0.045)
      p.box(iron, b.x, base + 0.008, z, b.w + 0.075, 0.091, b.h + 0.075)
      walls.box(cream, b.x, (base + 4.27) / 2, z, b.w, 4.27 - base, b.h)
      walls.box(accent, b.x, 1.03, z, b.w + 0.035, 0.509, b.h + 0.035)
      if (b.w > b.h) {
        for (let j = 0.28; j < b.w; j += 0.484)
          walls.box(0xd8bb8b, b.x - b.w * 0.5 + j, (base + 4.19) * 0.5, z, 0.039, 4.19 - base, b.h + 0.041)
      } else {
        for (let j = 0.28; j < b.h; j += 0.484)
          walls.box(0xd8bb8b, b.x, (base + 4.19) * 0.5, z - b.h * 0.5 + j, b.w + 0.035, 4.19 - base, 0.041)
      }
    }
  }
  // Tools, workshop shelving and a back wall window.
  for (const left of [11.71, 20.01]) {
    p.box(iron, left, 1.557, -102.76, 2.6, 1.07, 0.176)
    p.box(glass, left, 1.557, -102.616, 2.451, 0.959, 0.121)
    for (const i of [-1, 1]) p.box(cream, left + i * 0.413, 1.557, -102.548, 0.065, 0.959, 0.132)
    p.box(steel, left, 1.56, -102.547, 2.483, 0.057, 0.124)
  }
  p.box(0x7e4b31, 16, 1.49, -102.729, 4, 1.69, 0.123)
  for (let i = 0; i < 9; i++) {
    const x = 14.452 + i * 0.385
    p.box(i % 2 ? cream : steel, x, 1.54, -102.611, 0.067, 0.746, 0.066)
    p.box(i % 3 ? green : rust, x, 1.16, -102.581, 0.106, 0.273, 0.099)
    p.box(iron, x, 1.876, -102.609, 0.212, 0.091, 0.071)
  }
  for (const z of [-95, -97.4, -100.54]) {
    p.cyl(iron, 21.27, 0.586, z, 0.435, 1.123)
    p.cyl(z === -95 ? rust : accent, 21.27, 0.611, z, 0.45, 0.726)
    p.cyl(steel, 21.27, 1.166, z, 0.414, 0.06)
  }
  // Roof, corrugated top deck, garage beam, aerial.
  walls.box(iron, x, 3.79, -93.101, 5.331, 0.804, 0.408)
  for (let i = 0; i < 6; i++) walls.box(steel, x, 3.45 + 0.13 * i, -92.864, 5.09, 0.065, 0.119)
  roof.box(iron, x, 4.31, -y, 13, 0.19, 10.9)
  roof.box(fascia, x, 4.539, -y, 13.203, 0.453, 11.096)
  roof.box(cream, x, 4.842, -y, 13, 0.229, 10.9)
  for (let i = 0; i < 20; i++) roof.box(0xc7c0ab, x - 6.184 + i * 0.651, 4.988, -y, 0.068, 0.102, 10.722)
  roof.box(iron, 19.44, 5.4, -100.46, 2.03, 0.812, 1.36)
  for (let i = 0; i < 5; i++) roof.box(steel, 19.44, 5.085 + i * 0.137, -99.74, 1.864, 0.053, 0.081)
  roof.box(iron, 16, 5.335, -92.55, 8.21, 1.781, 0.31)
  roof.cyl(iron, 11.44, 7.742, -101.068, 0.066, 5.83)
  for (let i = 0; i < 5; i++)
    roof.box(iron, 11.44, 8.7 + i * 0.444, -101.068, 2.471 - 0.354 * i, 0.054, 0.054)
  const title = placard(country[site]?.sign || '北岸车站', '#fdf1ce', '#18535c', 8.047, 1.625)
  title.position.set(x, 5.335, -92.36)
  upper.add(title, walls.mesh(mat), roof.mesh(mat))
  // Old filling station.
  p.box(iron, pump.x, 0.17, -pump.y, 1.399, 0.33, 1.712)
  p.box(gasRed, pump.x, 0.97, -pump.y, 1.013, 1.391, 0.827)
  p.round(cream, pump.x, 1.737, -pump.y, 1.214, 0.949, 0.96, 0.13)
  p.box(iron, pump.x, 1.769, -pump.y + 0.49, 0.816, 0.362, 0.077)
  p.box(gasRed, pump.x, 2.27, -pump.y, 1.21, 0.181, 0.924)
  p.box(cream, pump.x, 0.865, -pump.y + 0.421, 0.544, 0.275, 0.042)
  p.line(tyre, [7.463, 1.69, -89], [7.203, 0.494, -88.834], 0.061)
  p.line(tyre, [7.203, 0.494, -88.834], [6.975, 0.368, -89.001], 0.063)
  p.line(tyre, [6.975, 0.368, -89.001], [6.904, 1.39, -89.089], 0.063)
  p.line(iron, [6.904, 1.39, -89.089], [7.44, 1.69, -89.074], 0.117)
  tower(p, 27, -104)
  // A free-standing roadside beacon gives the stop a recognisable silhouette.
  const beacon = new Pack()
  p.cyl(iron, 16.45, 0.72, -85.246, 0.164, 1.44)
  beacon.cyl(iron, 16.45, 5, -85.246, 0.164, 7.2)
  beacon.box(fascia, 16.45, 7.99, -85.246, 3.151, 2.85, 0.368)
  beacon.box(cream, 16.45, 6.148, -85.246, 2.915, 0.623, 0.307)
  beacon.box(fascia, 16.45, 6.148, -85.04, 2.445, 0.179, 0.1)
  const landmark = placard(['油', '药', '渡', '热', '路'][site] ?? '油', '#c74329', '#fff2c8', 2.97, 2.67)
  landmark.position.set(16.45, 7.99, -85.032)
  upper.add(landmark, beacon.mesh(mat))
  // Beyond the last danger zone the road crosses a marked safe pass.
  for (const side of [-1, 1]) {
    p.box(iron, 7.2 * side, 3.45, -174, 0.29, 6.9, 0.28)
    p.box(cream, 7.2 * side, 0.72, -174, 0.372, 1.44, 0.371)
  }
  p.box(iron, 0, 6.79, -174, 14.8, 0.31, 0.332)
  const summit = placard('北侧高地   ↑', '#11685c', '#ffefcd', 6.08, 1.685)
  summit.position.set(0, 6.8, -173.789)
  const gen = machine(mat, 'generator'),
    set = machine(mat, 'radio'),
    crate = machine(mat, 'supplies')
  gen.position.set(generator.x, 0.055, -generator.y)
  set.position.set(radio.x, 0.055, -radio.y)
  crate.position.set(supplies.x, 0.014, -supplies.y)
  const lid = new Pack()
  lid.box(0xcf8a4d, 0, 0.049, 0.582, 1.35, 0.154, 1.157)
  for (const i of [-1, 1]) lid.box(iron, i * 0.487, 0.064, 0.582, 0.106, 0.173, 1.167)
  lid.box(cream, 0, 0.131, 0.582, 0.494, 0.021, 0.128)
  lid.box(cream, 0, 0.131, 0.582, 0.128, 0.021, 0.494)
  const cover = lid.mesh(mat)
  cover.position.set(supplies.x, 0.839, -supplies.y - 0.582)
  const pumpLamp = new T.Mesh(
    new T.BoxGeometry(0.704, 0.238, 0.039),
    new T.MeshBasicMaterial({ color: 0xffb351 }),
  )
  pumpLamp.position.set(pump.x, 1.746, -pump.y + 0.541)
  const radioLamp = new T.Mesh(
    new T.BoxGeometry(0.385, 0.177, 0.045),
    new T.MeshBasicMaterial({ color: 0x5dfbda }),
  )
  radioLamp.position.set(radio.x - 0.249, 1.008, -radio.y + 0.32)
  const workLight = new T.Mesh(
    new T.BoxGeometry(1.8, 0.12, 0.12),
    new T.MeshBasicMaterial({ color: 0xffe199 }),
  )
  workLight.position.set(16, 2.15, -102.75)
  root.add(workLight)
  root.add(p.mesh(mat), gen, set, crate, cover, upper, summit, pumpLamp, radioLamp)
  const chapterUpdate = chapter(root, mat, site)
  function update(s: Road) {
    chapterUpdate(s)
    upper.visible = s.driving || Math.hypot(s.hero.x - x, s.hero.y - y) > 29
    gen.visible = s.site === 0 && s.flags.power !== false
    workLight.visible = gen.visible && !s.flags.cut && !!s.flags.shared
    cover.rotation.x = s.flags.looted ? -1.75 : 0
    pumpLamp.material.color.setHex(s.flags.spent ? 0x362d2b : s.flags.pump ? 0x73ffcd : 0xff8840)
    radioLamp.visible = !!s.flags.radio
  }
  return { root, update }
}
