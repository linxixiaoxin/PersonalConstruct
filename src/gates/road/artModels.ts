import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Local mesh coordinates: X is right, Y is height, -Z points up the road.
const cube = new T.BoxGeometry()
const ball = new T.IcosahedronGeometry(1, 0)
const tube = new T.CylinderGeometry(1, 1, 1, 10)
const prism = new T.CylinderGeometry(0, 1, 1, 5)
const align = new T.Vector3(0, 1, 0)
const q = new T.Quaternion()
const v = new T.Vector3()
const tint = new T.Color()
const rot = new T.Euler()
type XYZ = [number, number, number]

export function rand(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

// Batch each static prop cluster into a single vertex-coloured mesh. Avoid
// creating one material and draw call per stone, window frame or fence post.
export class Pack {
  private pos: number[] = []
  private color: number[] = []
  private norm: number[] = []
  private idx: number[] = []
  add(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    r?: XYZ | T.Quaternion,
  ) {
    const { position: p, normal: n } = g.attributes
    const start = this.pos.length / 3
    tint.set(c)
    if (r instanceof T.Quaternion) q.copy(r)
    else if (r) q.setFromEuler(rot.set(...r))
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i) * w, p.getY(i) * h, p.getZ(i) * d)
      if (r) v.applyQuaternion(q)
      this.pos.push(x + v.x, y + v.y, z + v.z)
      v.set(n.getX(i) / w, n.getY(i) / h, n.getZ(i) / d).normalize()
      if (r) v.applyQuaternion(q)
      this.norm.push(v.x, v.y, v.z)
      this.color.push(tint.r, tint.g, tint.b)
    }
    const index = g.index
    for (let i = 0; i < (index ? index.count : p.count); i++)
      this.idx.push(start + (index ? index.getX(i) : i))
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, r?: XYZ) {
    this.add(cube, c, x, y, z, w, h, d, r)
  }
  round(c: number, x: number, y: number, z: number, w: number, h: number, d: number, radius: number) {
    this.add(new RoundedBoxGeometry(w, h, d, 2, radius), c, x, y, z)
  }
  rock(c: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    this.add(ball, c, x, y, z, w, h, d, [0, angle, 0])
  }
  cyl(c: number, x: number, y: number, z: number, r: number, h: number, rx = 0, rz = 0) {
    this.add(tube, c, x, y, z, r, h, r, [rx, 0, rz])
  }
  line(c: number, a: XYZ, b: XYZ, width: number, cone = false) {
    const vec = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const h = vec.length()
    if (h < 0.00001) return
    const rotation = new T.Quaternion().setFromUnitVectors(align, vec.normalize())
    this.add(
      cone ? prism : cube,
      c,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      width,
      h,
      width,
      rotation,
    )
  }
  tri(c: number, a: XYZ, b: XYZ, d: XYZ) {
    const base = this.pos.length / 3
    const n = new T.Vector3()
      .crossVectors(
        new T.Vector3().fromArray(b).sub(v.fromArray(a)),
        new T.Vector3().fromArray(d).sub(v.fromArray(a)),
      )
      .normalize()
    tint.set(c)
    this.pos.push(...a, ...b, ...d)
    for (let i = 0; i < 3; i++) {
      this.norm.push(n.x, n.y, n.z)
      this.color.push(tint.r, tint.g, tint.b)
    }
    this.idx.push(base, base + 1, base + 2)
  }
  mesh(mat: T.Material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.norm, 3))
    geo.setIndex(this.idx)
    const m = new T.Mesh(geo, mat)
    m.castShadow = m.receiveShadow = true
    return m
  }
}

export function paint(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  return t
}

export function placard(text: string, bg: string, fg: string, w: number, h: number) {
  const map = paint(512, Math.round((512 * h) / w), (g) => {
    const H = g.canvas.height
    g.fillStyle = bg
    g.fillRect(0, 0, 512, H)
    g.strokeStyle = fg
    g.lineWidth = 4
    g.strokeRect(9, 9, 494, H - 18)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = fg
    g.font = '900 ' + Math.floor(H * 0.61) + 'px "Microsoft YaHei", sans-serif'
    g.fillText(text, 256, H * 0.55, 457)
  })
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
}

const dark = 0x252d36,
  trim = 0x384955,
  metal = 0x96a6a1,
  ivory = 0xffecd1,
  cream = 0xeac994
const teal = 0x0f908d,
  deep = 0x145960,
  glass = 0x234253,
  gold = 0xfaae39,
  rust = 0xba5432
export function camper(mat: T.Material) {
  const root = new T.Group()
  const body = new T.Group()
  const p = new Pack()
  root.add(body)
  // Steel ladder chassis, two-tone coachwork, rubber trim.
  p.round(dark, 0, 0.58, 0, 2.22, 0.49, 4.97, 0.16)
  p.round(deep, 0, 0.88, 0, 2.42, 0.51, 5.15, 0.12)
  p.round(teal, 0, 1.19, 0, 2.48, 0.84, 5.23, 0.15)
  p.round(ivory, 0, 2.01, 0, 2.44, 1.07, 5.16, 0.16)
  p.round(teal, 0, 2.57, 0, 2.53, 0.13, 5.22, 0.065)
  p.round(ivory, 0, 2.68, 0, 2.49, 0.24, 5.16, 0.12)
  p.round(gold, 0, 1.54, 0, 2.488, 0.09, 5.235, 0.04)
  // Rear hatch, window, raked reflections, small ventilation slats.
  p.round(deep, 0, 1.31, 2.61, 1.96, 0.46, 0.052, 0.025)
  p.round(teal, 0, 1.32, 2.636, 1.89, 0.41, 0.05, 0.022)
  p.round(trim, 0, 2.05, 2.575, 1.94, 0.845, 0.085, 0.04)
  p.round(glass, 0, 2.05, 2.616, 1.84, 0.746, 0.04, 0.02)
  p.box(0x396375, 0, 2.21, 2.638, 1.82, 0.37, 0.009)
  for (const x of [-0.6, -0.41, 0.53]) p.box(0x547989, x, 2.12, 2.644, 0.077, 0.54, 0.009, [0, 0, -0.54])
  p.box(dark, 0, 2.053, 2.65, 0.045, 0.77, 0.04)
  for (let i = 0; i < 4; i++) p.box(deep, -0.59, 1.2 + i * 0.071, 2.666, 0.46, 0.022, 0.018)
  p.box(dark, 0.27, 1.4, 2.675, 0.26, 0.056, 0.045)
  p.box(metal, 0.27, 1.42, 2.7, 0.22, 0.023, 0.05)
  p.round(dark, 0, 0.648, 2.635, 2.65, 0.23, 0.276, 0.09)
  p.round(metal, 0, 0.678, 2.733, 2.6, 0.12, 0.108, 0.048)
  p.box(trim, 0.13, 0.804, 2.648, 0.723, 0.252, 0.05)
  const plate = placard('G · 017', '#ffce60', '#483527', 0.59, 0.18)
  plate.position.set(0.13, 0.83, 2.675)
  body.add(plate)
  p.round(trim, 0, 2, -2.58, 2.23, 0.88, 0.07, 0.03)
  p.box(glass, 0, 2, -2.619, 2.12, 0.785, 0.017)
  p.box(ivory, 0, 2, -2.64, 0.053, 0.805, 0.024)
  p.round(dark, 0, 0.6, -2.62, 2.58, 0.27, 0.24, 0.07)
  p.round(deep, 0, 1.06, -2.62, 1.24, 0.29, 0.04, 0.018)
  for (let i = 0; i < 4; i++) p.box(trim, 0, 0.94 + i * 0.081, -2.65, 1.18, 0.03, 0.02)
  for (const s of [-1, 1]) {
    p.box(gold, s * 0.93, 2.694, 2.571, 0.191, 0.075, 0.042)
    p.round(trim, s * 1.064, 1.072, 2.592, 0.243, 0.509, 0.132, 0.05)
    p.box(0xff4c37, s * 1.064, 1.07, 2.661, 0.193, 0.184, 0.045)
    p.box(0xffb025, s * 1.064, 1.24, 2.661, 0.193, 0.109, 0.045)
    p.box(ivory, s * 1.064, 0.91, 2.661, 0.193, 0.081, 0.045)
    p.cyl(trim, s * 0.884, 1.178, -2.605, 0.218, 0.133, Math.PI / 2)
    p.cyl(0xffecb1, s * 0.884, 1.178, -2.681, 0.161, 0.045, Math.PI / 2)
    p.box(dark, s * 0.815, 0.627, 2.756, 0.127, 0.286, 0.155)
    p.box(dark, s * 1.02, 0.433, 2.177, 0.373, 0.54, 0.066)
    for (let i = 0; i < 3; i++) {
      const z = -1.643 + i * 1.618
      p.round(trim, s * 1.22, 2.04, z, 0.069, 0.81, 1.426, 0.034)
      p.box(glass, s * 1.256, 2.05, z, 0.014, 0.7, 1.318)
      p.box(0x467589, s * 1.266, 2.224, z, 0.014, 0.34, 1.314)
      p.box(cream, s * 1.276, 2.05, z + 0.475, 0.017, 0.715, 0.35)
      p.box(dark, s * 1.279, 2.044, z - 0.354, 0.026, 0.738, 0.04)
    }
    p.box(deep, s * 1.243, 1.144, -0.812, 0.014, 0.7, 0.04)
    p.box(trim, s * 1.26, 1.38, -1.082, 0.041, 0.059, 0.268)
    p.line(trim, [s * 1.224, 1.721, -2.252], [s * 1.541, 1.93, -2.193], 0.052)
    p.round(dark, s * 1.557, 2, -2.167, 0.235, 0.369, 0.13, 0.063)
    p.box(metal, s * 1.557, 2, -2.088, 0.187, 0.295, 0.028)
    p.box(trim, s * 0.976, 2.884, 0.047, 0.074, 0.182, 4.136)
    p.box(metal, s * 0.955, 3.041, 0.108, 0.039, 0.05, 4.151)
    for (let j = 0; j < 5; j++) p.box(trim, s * 0.955, 2.92, -1.88 + j, 0.048, 0.24, 0.053)
  }
  for (let j = 0; j < 8; j++) p.box(trim, 0, 2.861, -1.9 + j * 0.56, 2, 0.062, 0.086)
  // Canvas bedroll, two strapped trunks, jerry can, spare wheel and ladder.
  p.cyl(0xc8803e, 0, 3.159, -1.217, 0.369, 1.79, 0, Math.PI / 2)
  for (const x of [-0.556, 0.551]) p.cyl(trim, x, 3.159, -1.217, 0.377, 0.083, 0, Math.PI / 2)
  for (const [x, z, w, h, d, c] of [
    [-0.38, 0.014, 1.058, 0.681, 1.06, 0x627870],
    [0.554, 0.108, 0.736, 0.475, 0.935, 0xcd6639],
    [-0.293, 1.327, 1.16, 0.52, 1.02, 0xbb7436],
  ]) {
    p.round(c, x, 2.897 + h / 2, z, w, h, d, 0.052)
    p.box(dark, x, 2.897 + h * 0.69, z, w + 0.014, 0.037, d + 0.017)
    for (const s of [-1, 1]) p.box(0x42352c, x + s * w * 0.315, 2.9 + h / 2, z, 0.068, h + 0.03, d + 0.035)
    p.box(cream, x, 2.9 + h * 0.54, z + d / 2, 0.211, 0.08, 0.028)
  }
  p.round(rust, 0.627, 3.276, 1.434, 0.504, 0.705, 0.529, 0.07)
  p.box(dark, 0.628, 3.649, 1.448, 0.349, 0.081, 0.24)
  p.line(gold, [0.469, 3.02, 1.702], [0.788, 3.551, 1.702], 0.028)
  p.line(gold, [0.469, 3.551, 1.702], [0.788, 3.02, 1.702], 0.028)
  p.cyl(dark, -0.539, 1.441, 2.839, 0.499, 0.329, Math.PI / 2)
  p.cyl(cream, -0.539, 1.441, 3.001, 0.307, 0.051, Math.PI / 2)
  p.cyl(trim, -0.539, 1.441, 3.038, 0.222, 0.044, Math.PI / 2)
  p.cyl(metal, -0.539, 1.441, 3.076, 0.104, 0.066, Math.PI / 2)
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12
    p.box(0x32353a, -0.539 + Math.cos(a) * 0.489, 1.441 + Math.sin(a) * 0.489, 2.834, 0.069, 0.102, 0.344, [
      0,
      0,
      a,
    ])
  }
  for (const x of [0.428, 0.86]) {
    p.box(trim, x, 1.954, 2.77, 0.054, 2.202, 0.054)
    p.line(trim, [x, 3.044, 2.77], [x, 3.06, 2.161], 0.055)
  }
  for (let j = 0; j < 8; j++) p.box(metal, 0.644, 0.99 + j * 0.28, 2.781, 0.482, 0.048, 0.048)
  p.line(trim, [-1.1, 2.78, 2.111], [-1.13, 3.99, 2.51], 0.022)
  p.tri(0xf05a36, [-1.13, 3.99, 2.51], [-1.15, 3.7, 2.419], [-1.51, 3.849, 2.976])
  body.add(p.mesh(mat))
  // Separate light geometry keeps the lenses legible in afternoon sunlight.
  const stop = new Pack()
  const reverse = new Pack()
  for (const sign of [-1, 1]) {
    stop.box(0xff3324, sign * 1.064, 1.07, 2.69, 0.196, 0.186, 0.022)
    stop.box(0xffb59a, sign * 1.064, 1.07, 2.706, 0.119, 0.105, 0.016)
    reverse.box(0xffffec, sign * 1.064, 0.91, 2.69, 0.197, 0.085, 0.025)
  }
  stop.box(0xff4031, 0, 2.548, 2.596, 0.647, 0.061, 0.06)
  const lights = new T.MeshBasicMaterial({ vertexColors: true })
  const brakes = stop.mesh(lights)
  const backups = reverse.mesh(lights)
  brakes.castShadow = backups.castShadow = false
  const halo = new T.MeshBasicMaterial({
    map: paint(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, '#ff7666f4')
      g.addColorStop(0.29, '#ff362194')
      g.addColorStop(1, '#ff241900')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 64, 64)
    }),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const glowShape = new T.PlaneGeometry(0.87, 0.779)
  for (const sign of [-1, 1]) {
    const glow = new T.Mesh(glowShape, halo)
    glow.position.set(sign * 1.064, 1.07, 2.732)
    brakes.add(glow)
  }
  body.add(brakes, backups)
  const guard = new Pack()
  for (const sign of [-1, 1]) {
    guard.box(trim,sign*1.259,1.09,.682,.093,.521,2.596)
    guard.box(metal,sign*1.308,1.165,.682,.016,.07,2.463)
    guard.box(dark,sign*.716,.939,-2.784,.109,.871,.117)
    guard.box(trim,sign*1.031,.662,2.806,.308,.282,.138)
  }
  guard.box(trim,0,1.291,-2.806,2.364,.124,.104)
  guard.box(trim,0,.917,-2.806,2.364,.116,.104)
  guard.box(metal,0,.547,2.782,2.188,.124,.121)
  guard.box(dark,0,.573,2.856,.809,.114,.042)
  const armor=guard.mesh(mat)
  body.add(armor)
  const wheels: T.Mesh[] = []
  for (const x of [-1.097, 1.097])
    for (const z of [-1.689, 1.632]) {
      const k = new Pack()
      k.cyl(dark, 0, 0, 0, 0.493, 0.396, 0, Math.PI / 2)
      k.cyl(metal, 0, 0, 0, 0.298, 0.42, 0, Math.PI / 2)
      k.cyl(trim, 0, 0, 0, 0.228, 0.44, 0, Math.PI / 2)
      k.cyl(gold, 0, 0, 0, 0.1, 0.449, 0, Math.PI / 2)
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        k.box(0x37393b, 0, Math.cos(a) * 0.477, Math.sin(a) * 0.477, 0.406, 0.068, 0.121, [a, 0, 0])
      }
      const wheel = k.mesh(mat)
      wheel.rotation.order = 'YXZ'
      wheel.position.set(x, 0.489, z)
      root.add(wheel)
      wheels.push(wheel)
    }
  return { root, body, wheels, brakes, backups, armor }
}
