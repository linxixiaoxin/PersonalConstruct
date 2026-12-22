import * as T from 'three'
import { Pack, paint, placard, rand } from './artModels'
import { roadX } from './terrain'
import { clearOfRoute, roadway, type Layout } from './artRoutes'

// The same road leads through a sunlit canyon, wind-scoured flats, ice,
// a geothermal valley and finally a green frontier.
export const country = [
  { ground: '#e2ac72', sky: '#318ac1', mist: '#ffdbad', rock: 0xb65335, grass: 0x747848, sign: '北岸车站' },
  { ground: '#dbb587', sky: '#61869c', mist: '#ffe8ba', rock: 0x99513b, grass: 0x86784e, sign: '风暴服务区' },
  { ground: '#c3e3eb', sky: '#559cce', mist: '#e3f7fa', rock: 0x6788a0, grass: 0x418485, sign: '北岸渡口' },
  { ground: '#a0a5a1', sky: '#496e90', mist: '#ffc9a1', rock: 0x6a5360, grass: 0x658658, sign: '地下热井' },
  { ground: '#c5b378', sky: '#3c9cbf', mist: '#ffe0ba', rock: 0x956045, grass: 0x518050, sign: '春回国道' },
]
type ColorSet = (typeof country)[number]

export function horizon(palette: ColorSet) {
  const random = rand(28374)
  const w = 4096,
    h = 2048
  const texture = paint(w / 2, h / 2, (g) => {
    g.scale(0.5, 0.5)
    const gradient = g.createLinearGradient(0, h * 0.28, 0, h * 0.51)
    gradient.addColorStop(0, palette.sky)
    gradient.addColorStop(0.57, '#37aade')
    gradient.addColorStop(0.81, '#b2e2ea')
    gradient.addColorStop(0.91, '#ffe0b6')
    gradient.addColorStop(1, palette.mist)
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
    const sunX = w * 0.785,
      sunY = h * 0.432
    const glow = g.createRadialGradient(sunX, sunY, 20, sunX, sunY, 309)
    glow.addColorStop(0, '#ffefb9')
    glow.addColorStop(0.28, '#ffdda679')
    glow.addColorStop(1, '#ffd59000')
    g.fillStyle = glow
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fffbea'
    g.beginPath()
    g.arc(sunX, sunY, 27, 0, Math.PI * 2)
    g.fill()
    // Hand-built banks of clouds, compressed towards the horizon.
    for (let i = 0; i < 69; i++) {
      const cx = random() * w,
        cy = 670 + random() * 325
      const size = (0.22 + random() * 0.91) * (1.35 - (cy - 670) / 420)
      if (Math.abs(cx - sunX) < 141 && Math.abs(cy - sunY) < 50) continue
      const lobes = Array.from({ length: 12 }, () => ({
        x: random() * 224 - 112,
        y: -random() * 11,
        r: random() * 49 + 23,
      }))
      for (const seam of [-w, 0, w]) {
        if (cx + seam < -210 || cx + seam > w + 210) continue
        g.save()
        g.translate(cx + seam, cy)
        g.scale(size, size * 0.61)
        const grad = g.createLinearGradient(0, -78, 0, 14)
        grad.addColorStop(0, '#fffcf5')
        grad.addColorStop(0.63, '#ffefd3')
        grad.addColorStop(1, '#f0d9c8')
        g.fillStyle = grad
        g.globalAlpha = 0.48 + random() * 0.42
        g.save()
        g.beginPath()
        g.rect(-220, -102, 440, 118)
        g.clip()
        g.beginPath()
        for (const l of lobes) {
          g.moveTo(l.x + l.r, l.y)
          g.ellipse(l.x, l.y, l.r, l.r * (1 - Math.abs(l.x) / 170), 0, 0, Math.PI * 2)
        }
        g.ellipse(0, 1, 173, 10, 0, 0, Math.PI * 2)
        g.fill()
        g.restore()
        g.fillStyle = '#fff6eb'
        g.fillRect(21, 31, 84, 4)
        g.fillRect(-92, 27, 91, 2)
        g.restore()
      }
    }
  })
  texture.wrapS = T.RepeatWrapping
  const m = new T.Mesh(
    new T.SphereGeometry(505, 48, 28),
    new T.MeshBasicMaterial({ map: texture, side: T.BackSide, fog: false, depthWrite: false }),
  )
  m.renderOrder = -100
  return m
}

function asphalt(ice: boolean) {
  const random = rand(77)
  const t = paint(768, 1536, (g) => {
    const w = g.canvas.width,
      h = g.canvas.height
    const gradient = g.createLinearGradient(0, 0, w, 0)
    for (const [x, c] of [
      [0, '#80726b'],
      [0.09, '#6b6362'],
      [0.15, '#5b595c'],
      [0.45, '#666064'],
      [0.51, '#766b66'],
      [0.85, '#5b595c'],
      [1, '#8f7f74'],
    ] as const)
      gradient.addColorStop(x, c)
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
    for (let j = 0; j < 340; j++) {
      const x = random() * w,
        y = random() * h
      g.fillStyle = random() < 0.5 ? '#ffe5bf0d' : '#2529420c'
      g.fillRect(x, y, random() * 16, random() * 255)
    }
    for (const sign of [-1, 1]) {
      g.fillStyle = '#fff2d7'
      g.fillRect(w / 2 + sign * 351 - 6, 0, 12, h)
      g.fillStyle = '#f8bc53'
      g.fillRect(w / 2 + sign * 9 - 5, 0, 10, h)
      // worn asphalt and a scattering of sand on either shoulder
      for (let i = 0; i < 1600; i++) {
        g.fillStyle = ['#b7967859', '#f5d59945', '#463f4350'][i % 3]
        g.fillRect(w / 2 + sign * (384 - 87 * random() ** 3), random() * h, random() * 7, random() * 31)
      }
    }
    for (let i = 0; i < 27; i++) {
      let x = random() * w,
        y = random() * h
      g.beginPath()
      g.moveTo(x, y)
      for (let j = 0; j < 11; j++) {
        x += random() * 26 - 7
        y += random() * 33 - 15
        g.lineTo(x, y)
      }
      g.lineWidth = 0.65 + random() * 1.9
      g.strokeStyle = '#27263770'
      g.stroke()
    }
    const pixels = g.getImageData(0, 0, w, h)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const factor = (random() - 0.5) * 29
      for (let j = 0; j < 3; j++) pixels.data[i + j] += factor
    }
    g.putImageData(pixels, 0, 0)
    if (ice) {
      g.fillStyle = '#b7e0fa70'
      g.fillRect(0, 0, w, h)
    }
  })
  t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}

function earth(palette: ColorSet) {
  const r = rand(812)
  const t = paint(512, 512, (g) => {
    g.fillStyle = palette.ground
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 3200; i++) {
      const x = r() * 512,
        y = r() * 512,
        k = r() ** 4 * 17 + 1
      g.fillStyle = i % 2 ? '#fff6e52a' : '#73341c1c'
      g.beginPath()
      g.moveTo(x - k, y)
      g.lineTo(x - 0.5 * k, y - 0.25 * k)
      g.lineTo(x + k, y + 0.07 * k)
      g.lineTo(x + 0.15 * k, y + 0.23 * k)
      g.fill()
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(47, 47)
  return t
}

function shade(c: number, n: number) {
  return new T.Color(c).multiplyScalar(n).getHex()
}

// Irregular sediment bands share a single outline; their upper lips catch
// sunlight. Only outcrops beyond the playable strip are tall enough to block.
function mesa(p: Pack, x: number, z: number, r: number, h: number, c: number, random: () => number) {
  const count = 8
  const topScale = 0.63 + random() * 0.3
  const ring = Array.from({ length: count }, (_, i) => {
    const a = (Math.PI * 2 * i) / count
    return [
      Math.sin(a) * r * (0.77 + random() * 0.37),
      Math.cos(a) * r * (0.62 + random() * 0.41),
      0.91 + random() * 0.14,
    ]
  })
  const layers = [
    [1.65, 0, 1.12],
    [1.13, 0.21, 0.78],
    [1.05, 0.24, 1.32],
    [0.93, 0.41, 0.92],
    [0.95, 0.43, 1.19],
    [0.89, 0.67, 0.87],
    [0.88, 0.75, 1.42],
    [0.83, 0.77, 1.03],
    [0.8, 0.93, 0.8],
    [0.82, 0.952, 0.71],
    [0.76, 1, 1.5],
  ]
  type Pt = [number, number, number]
  const point = (i: number, j: number): Pt => {
    const [rad, height] = layers[j],
      s = rad * (1 - (1 - topScale) * height)
    const [dx, dz, dh] = ring[i % count]
    return [x + dx * s, h * dh * height - 0.12, z + dz * s]
  }
  for (let i = 0; i < count; i++) {
    const varied = 0.83 + random() * 0.31
    for (let j = 1; j < layers.length; j++) {
      const a = point(i, j - 1),
        b = point(i + 1, j - 1),
        d = point(i, j),
        e = point(i + 1, j)
      const color = shade(c, layers[j][2] * varied)
      p.tri(color, a, b, d)
      p.tri(color, d, b, e)
    }
    const end = layers.length - 1
    p.tri(shade(c, 1.8), point(i, end), point(i + 1, end), [x, h, z])
  }
}

function pole(p: Pack, x: number, z: number, nextX:number) {
  const wood = 0x734632
  p.cyl(wood, x, 4.18, z, 0.135, 8.5)
  p.box(0x443636, x, 7.71, z, 3.4, 0.16, 0.14)
  p.box(0x494341, x, 6.91, z, 2.32, 0.11, 0.151)
  for (const s of [-1, 1]) {
    p.line(wood, [x, 6.4, z], [x + s * 0.97, 7.72, z], 0.082)
    p.cyl(0x283a44, x + 1.44 * s, 7.884, z, 0.076, 0.28)
    p.cyl(0x436169, x + 1.44 * s, 7.971, z, 0.131, 0.079)
  }
  p.box(0xdec391, x, 0.89, z, 0.304, 0.403, 0.298)
  p.box(0x42393a, x, 1.25, z, 0.312, 0.282, 0.301)
  for (const dx of [-1.44, 0, 1.44]) {
    const y = dx === 0 ? 8.36 : 8
    const dy = (i: number) => y - 0.95 * Math.sin((Math.PI * i) / 9)
    const cableX=(i:number)=>x+dx+(nextX-x)*i/9
    for (let i = 0; i < 9; i++)
      p.line(0x433943, [cableX(i), dy(i), z - (28 * i) / 9], [cableX(i+1), dy(i + 1), z - (28 * (i + 1)) / 9], 0.034)
  }
}
function cactus(p: Pack, x: number, z: number, s: number) {
  p.cyl(0x467959, x, s, z, 0.142 * s, s * 2)
  p.rock(0x569467, x, 2 * s, z, 0.15 * s, 0.18 * s, 0.15 * s)
  for (const side of [-1, 1]) {
    const y = side === 1 ? s : s * 0.59
    p.line(0x356e54, [x, y, z], [x + side * 0.506 * s, y + 0.235 * s, z], 0.189 * s)
    p.cyl(0x528452, x + side * 0.462 * s, y + 0.473 * s, z, 0.1 * s, 0.592 * s)
    p.rock(0x6d975a, x + side * 0.462 * s, y + 0.757 * s, z, 0.109 * s, 0.139 * s, 0.109 * s)
  }
}
function marker(p: Pack, x: number, z: number) {
  p.box(0xe5dac0, x, 0.51, z, 0.183, 1.02, 0.18)
  p.box(0x443c39, x, 0.795, z, 0.192, 0.283, 0.19)
  p.box(0xffb23d, x, 0.816, z + 0.096, 0.135, 0.152, 0.026)
}
export function landscape(mat: T.Material, site: number,layout:Layout) {
  const root = new T.Group()
  const palette = country[site] ?? country[0],
    sky = horizon(palette)
  const ice = site === 2,
    random = rand(1781 + site)
  root.add(sky)
  roadway(root,mat,layout,ice,asphalt(ice),earth(palette))
  const center=(y:number)=>roadX(layout.route,y)
  const poleX=(y:number)=>{
    let x=center(y)-10.6
    while(x>-42&&!clearOfRoute(layout,x,y,1.29))x-=2.76
    return x
  }
  const ridge = new Pack()
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) {
      const x = side * (102 + random() * 93),
        z = 152 - i * 31
      mesa(ridge, x, z, 23 + random() * 50, 21 + random() * 78, shade(palette.rock, 1.18), random)
    }
    for (let i = 0; i < 13; i++) {
      const x = side * (67 + random() * 21),
        z = 37 - i * 28
      const width = 7 + random() * 12,
        height = 9 + random() * 34
      mesa(ridge, x, z, width, height, palette.rock, random)
      mesa(
        ridge,
        x + random() * 12,
        z + random() * 14,
        width * 0.53,
        height * 0.58,
        shade(palette.rock, 0.79),
        random,
      )
    }
    for (const south of [true, false])
      for (let i = 0; i < 7; i++)
        mesa(
          ridge,
          side * (i * 35 + 1),
          south ? 78 + random() * 51 : -298 - random() * 33,
          22 + random() * 11,
          10 + random() * 39,
          palette.rock,
          random,
        )
  }
  mesa(ridge, 53, -78, 7, 17, palette.rock, random)
  mesa(ridge, -59, -109, 9, 29, palette.rock, random)
  mesa(ridge, -48, -102, 4.2, 21, palette.rock, random)
  const hills = ridge.mesh(mat)
  hills.receiveShadow = hills.castShadow = false
  root.add(hills)
  const turbineBlades: T.Mesh[] = []
  for (const [x, z, h] of [
    [-34, -109, 21],
    [-51, -125, 18],
    [-39, -148, 25],
    [43, -206, 19],
  ]) {
    const base = new Pack()
    base.cyl(0xfff1ca, x, h / 2, z, 0.46, h)
    base.box(0xa44d37, x, h, z, 1.46, 1.36, 2.6)
    const rotor = new Pack()
    rotor.cyl(0xf1ebdb, 0, 0, 0, 0.74, 1.24, Math.PI / 2)
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3
      rotor.line(0xf9f0cb, [0, 0, 0], [Math.sin(a) * h * 0.45, Math.cos(a) * h * 0.45, 0], 0.76, true)
    }
    const blades = rotor.mesh(mat)
    blades.position.set(x, h, z + 1.5)
    turbineBlades.push(blades)
    root.add(blades, base.mesh(mat))
  }
  for (let tile = 0; tile < 6; tile++) {
    const p = new Pack()
    const start = tile * 56 - 42
    for (const side of [-1, 1]) {
      if (side === -1) {
        for(const y of [start+17,start+45])pole(p,poleX(y),-y,poleX(y+28))
      }
      for (let i = 0; i < 7; i++) {
        const y = start + i * 8
        if (y > 74 && y < 116) continue
        const x=center(y)+side*6.65
        if(clearOfRoute(layout,x,y,.45)) marker(p, x, -y)
      }
      for (let i = 0; i < 106; i++) {
        const dx = side * (6.11 + 29 * random() ** 2),
          z = -start - random() * 56,
          x=center(-z)+dx
        if (((x > 0 && x < 25) || (x < 0 && x > -11)) && z < -79 && z > -110) continue
        if(!clearOfRoute(layout,x,-z,Math.abs(dx)>12?1.96:.37)) continue
        if (i < 34) {
          const size = random() * 0.58 + 0.15
          for (let j = 0; j < 7; j++) {
            const a = j * 2.4,
              len = (0.35 + random() * 0.83) * size
            p.line(
              shade(palette.grass, 0.71 + random() * 0.91),
              [x, 0.013, z],
              [x + Math.sin(a) * len, size * (0.4 + random() * 0.92), z + Math.cos(a) * len],
              0.092 * size,
              true,
            )
          }
        } else if (i < 39 && Math.abs(x) > 12) {
          if (!ice && site < 2) cactus(p, x, z, 0.63 + random() * 0.88)
          else {
            p.cyl(0x774b39, x, 1, z, 0.147, 2)
            for (let j = 0; j < 3; j++)
              p.line(
                j === 2 && ice ? 0xc4e6e8 : palette.grass,
                [x, 0.65 + j * 0.9, z],
                [x, 3 + j * 0.91, z],
                1.35 - j * 0.33,
                true,
              )
          }
        } else {
          const size = 0.056 + random() ** 3 * (Math.abs(dx) > 16 ? 1.86 : 0.36)
          p.rock(
            shade(palette.rock, 0.97 + random() * 0.97),
            x,
            size * 0.058,
            z,
            size,
            size * 0.65,
            size * 0.89,
            random() * 3,
          )
        }
      }
    }
    root.add(p.mesh(mat))
  }
  const roadSign = new Pack()
  // Low scrub, roadside patches and water-cut gullies just outside the
  // carriageway. Keep human-height obstructions off the driving route.
  for (let i = 0; i < 97; i++) {
    const side = i % 2 === 0 ? 1 : -1
    const x = side * (6.85 + random() * 15),
      z = 18 - random() * 226
    if ((z < -78 && z > -110)||!clearOfRoute(layout,x+1,-z-.5,2)) continue
    const tone = shade(palette.grass, 0.73 + 0.64 * random())
    for (let j = 0; j < 5; j++) {
      const dx = x + random() * 2,
        dz = z + random(),
        w = 0.24 + random() * 0.619
      roadSign.rock(tone, dx, 0.053, dz, w, w * 0.51, w * 0.67, random() * 3)
    }
    for (let j = 0; j < 6; j++) {
      const dx = x + 0.416 + random() * 2,
        dz = z + random()
      roadSign.line(
        ice ? 0xc1dee9 : 0xd99b4b,
        [dx, 0.033, dz],
        [dx - 0.133, 0.469 + random() * 0.293, dz + 0.17],
        0.07,
        true,
      )
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 51; i++) {
      const x = side * (23 + random() * 24),
        z = 40 - i * 5.16
      if (z < -78 && z > -109) continue
      const w = 2.43 + random() * 5.12
      const tint = ice ? 0xd5e4df : site === 4 ? 0xa4924f : site === 3 ? 0x918687 : 0xdb9654
      if(clearOfRoute(layout,x,-z,w*1.32))roadSign.rock(shade(tint, 0.78 + random() * 0.446), x, -0.24, z, w, w * 0.11, w * 1.4, random() * 3)
    }
  }
  if (site === 0) {
    cactus(roadSign, -8.32, -5, 1.18)
    cactus(roadSign, 13.17, -12, 1.41)
    cactus(roadSign, 14.32, -11, 0.78)
    cactus(roadSign, -14.1, -32, 1.73)
  }
  const signX=center(17.3)+9.69
  roadSign.box(0x3d4848, signX, 3.21, -17.3, 4.9, 1.91, 0.18)
  for (const x of [signX-1.78,signX+1.78]) roadSign.box(0x787466, x, 1.51, -17.3, 0.143, 3.02, 0.143)
  const sign = placard(palette.sign + '  ↑', '#126c69', '#f4f6dd', 4.76, 1.79)
  sign.position.set(signX, 3.21, -17.19)
  root.add(sign, roadSign.mesh(mat))
  return { root, sky, turbineBlades, palette }
}
