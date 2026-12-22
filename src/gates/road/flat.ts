import { actor, type Road, type Point, garage, radio, generator, supplies } from './types'
import { terrain } from './terrain'
import type { View } from './session'

// Lightweight navigable map for browsers without a GPU context.
export function createFlat(canvas: HTMLCanvasElement): View {
  const ctx = canvas.getContext('2d')!
  let x = 0,
    y = 0,
    u = 10
  const project = (p: Point) => ({ x: x + p.x * u, y: y - p.y * u, visible: true })
  const ground = (a: number, b: number) => ({ x: (a - x) / u, y: (y - b) / u })
  function rect(a: number, b: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x + (a - w / 2) * u, y - (b + h / 2) * u, w * u, h * u)
  }
  function render(s: Road) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w
      canvas.height = h
    }
    const p = actor(s)
    u = Math.min(w / 32, h / 36) * (s.driving ? 0.75 : 1)
    x = w / 2 - p.x * u
    y = h * (s.driving ? 0.68 : 0.52) + p.y * u
    ctx.fillStyle = ['#e7bc81', '#dbb984', '#bfdee4', '#938d89', '#e4c88c'][s.site]
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 950; i++) {
      const a = ((i * 31.41) % 160) - 80,
        b = ((i * 57.321) % 350) - 65
      if (Math.abs(a) < 10 || (a < 25 && b > 80 && b < 115)) continue
      ctx.beginPath()
      ctx.arc(x + a * u, y - b * u, ((i % 4) + 1) * 0.17 * u, 0, Math.PI * 2)
      ctx.fillStyle = ['#b87345', '#dea468', '#709873', '#c18d57'][i % 4]
      ctx.fill()
    }
    const {route,branches,blocks,stops} = terrain(s)
    function line(path: Point[], size: number, color: string) {
      ctx.beginPath()
      for (const node of path) ctx.lineTo(x+node.x*u,y-node.y*u)
      ctx.lineWidth=size*u
      ctx.strokeStyle=color
      ctx.stroke()
    }
    for (const b of branches) line(b,5,'#d0ad78')
    line(route,12,'#fffee8')
    line(route,11.4,'#45565d')
    ctx.setLineDash([3*u,4*u])
    line(route,.19,'#f2c76a')
    ctx.setLineDash([])
    for (const t of stops) rect(t.x,t.y,1.8,1.8,s.flags[t.id]?'#71675a':'#138677')
    rect(14, 96, 16, 24, '#c9b594')
    rect(16, 98, 12, 10, '#eee7d0')
    for (const a of blocks)
      rect(
        a.x,
        a.y,
        a.w,
        a.h,
        { barrier: '#ee5920', wall: '#134e49', wreck: '#914f32', pump: '#e8562f', crate: '#895734', gap:'#186786' }[a.kind],
      )
    if (s.flags.power) rect(generator.x, generator.y, 1.1, 1.2, '#ca7f26')
    rect(radio.x, radio.y, 1, 1, '#326369')
    if (!s.flags.looted) rect(supplies.x, supplies.y, 1, 1, '#467934')
    if (!s.car.gone) {
      const a = project(s.car)
      ctx.save()
      ctx.translate(a.x, a.y)
      ctx.rotate(s.car.angle)
      ctx.fillStyle = '#153e3d'
      ctx.fillRect(-1.3 * u, -2.6 * u, 2.6 * u, 5.2 * u)
      ctx.fillStyle = '#15968a'
      ctx.fillRect(-1.22 * u, -2.45 * u, 2.44 * u, 4.9 * u)
      ctx.fillStyle = '#fff2ce'
      ctx.fillRect(-1.11 * u, -1.3 * u, 2.22 * u, 3.35 * u)
      ctx.fillStyle = '#224756'
      ctx.fillRect(-u, -2 * u, 2 * u, 0.63 * u)
      ctx.fillRect(-0.7 * u, 0, 1.4 * u, 1.4 * u)
      ctx.restore()
    }
    for (const a of [s.hero, s.ally, s.foe]) {
      if (a.hp <= 0 || (a === s.hero && s.driving)) continue
      const q = project(a)
      ctx.fillStyle = a === s.hero ? '#e78e28' : a === s.ally ? '#197769' : '#b6322c'
      ctx.beginPath()
      ctx.arc(q.x, q.y, 0.55 * u, 0, 2 * Math.PI)
      ctx.fill()
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    for (const shot of s.shots) {
      const a = project(shot.from),
        b = project(shot.to)
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.strokeStyle = '#ffe793'
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(250,195,129,' + s.storm * 0.42 + ')'
    ctx.fillRect(0, 0, w, h)
  }
  return { project, ground, render, dispose() {} }
}
