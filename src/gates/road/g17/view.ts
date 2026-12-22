import * as T from 'three'
import { camper, paint } from '../artModels'
import { country, horizon } from '../artCountry'
import { actors } from '../artActors'
import { residentCast } from './cast'
import { actor } from '../types'
import { dist, turn } from '../simGeometry'
import type { Trip } from './trip'
import { section } from './land'
import { nearest, nearbyChunks } from './route'

function release(group: T.Object3D, keep?: T.Material) {
  group.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Line) {
      obj.geometry.dispose()
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material])
        if (m !== keep) {
          m.map?.dispose()
          m.dispose()
        }
    }
  })
  group.removeFromParent()
}
export function view(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const gl = renderer.getContext(),
    info = gl.getExtension('WEBGL_debug_renderer_info')
  const low =
    info &&
    /swiftshader|llvmpipe|software|warp|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.11, 600)
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const locals = residentCast(scene, mat)
  const light = new T.DirectionalLight(0xffedd8, 2.3)
  scene.fog = new T.FogExp2('#ffe0bc', 0.0088)
  const sky = horizon(country[0]),
    van = camper(mat),
    cast = actors(mat)
  const shade = new T.Mesh(
    new T.PlaneGeometry(5.2, 8.8),
    new T.MeshBasicMaterial({
      map: paint(64, 64, (g) => {
        const f = g.createRadialGradient(32, 32, 15, 32, 32, 32)
        f.addColorStop(0, '#261e27aa')
        f.addColorStop(1, '#251b2100')
        g.fillStyle = f
        g.fillRect(0, 0, 64, 64)
      }),
      transparent: true,
      depthWrite: false,
    }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.position.y = 0.055
  van.root.add(shade)
  renderer.shadowMap.enabled = !low
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  Object.assign(light.shadow.camera, { top: 30, left: -30, bottom: -30, right: 30, near: 1, far: 120 })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.normalBias = 0.032
  scene.add(new T.HemisphereLight(0xfff6ec, 0xd7bfac, 1.9), sky, light, light.target, van.root, cast.root)
  const loaded = new Map<number, ReturnType<typeof section>>()
  const pointer = new T.Vector2(),
    ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const pin = new T.Mesh(new T.OctahedronGeometry(0.36), new T.MeshBasicMaterial({ color: 0xffbc34 }))
  const marker = new T.Mesh(
    new T.RingGeometry(0.76, 0.94, 32),
    new T.MeshBasicMaterial({ color: 0xffdf72, side: T.DoubleSide }),
  )
  marker.rotation.x = -Math.PI / 2
  scene.add(pin, marker)
  let width = 0,
    height = 0,
    clock = -1,
    spin = 0,
    heading = 0
  function draw(trip: Trip) {
    const s = trip.s,
      c = s.car,
      a = actor(s)
    const dt = Math.max(0, s.time - clock)
    if (clock < 0 || !s.driving) heading = c.angle
    clock = s.time
    const chunks = nearbyChunks(a.y)
    for (const [k, m] of loaded)
      if (!chunks.includes(k)) {
        release(m.root, mat)
        loaded.delete(k)
      }
    for (const k of chunks)
      if (!loaded.has(k)) {
        const part = section(k, mat)
        loaded.set(k, part)
        scene.add(part.root)
      }
    for (const m of loaded.values())
      if (m.roof && m.site) {
        m.roof.visible = s.driving || dist(a, m.site) > 40
        const status = trip.people.outcome[(m.site.id + 4) % 5]
        m.beacon?.material.color.setHex(status > 0 ? 0x36ffc5 : status < 0 ? 0xff5230 : 0xffd56a)
      }
    const site = nearest(a.y)
    pin.visible = marker.visible = !s.driving && dist(site, a) < 50 && !trip.records.includes(site.id)
    pin.position.set(site.x, 2.1 + 0.2 * Math.sin(s.time * 3.4), -site.y - 2.1)
    pin.rotation.y = s.time
    marker.position.set(site.x, 0.104, -site.y)
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (w !== width || h !== height) {
      width = w
      height = h
      renderer.setPixelRatio(
        Math.min(1.75, window.devicePixelRatio, Math.sqrt((low ? 420000 : 1900000) / (w * h))),
      )
      renderer.setSize(w, h, false)
      camera.aspect = w / h
    }
    const narrow = T.MathUtils.clamp((1.25 - w / h) * 1.3, 0, 1)
    van.root.position.set(c.x, 0.025, -c.y)
    van.root.rotation.y = -c.angle
    van.brakes.visible = !!s.local.braking
    van.backups.visible = c.velocity < -0.13
    van.armor.visible = false
    spin -= (dt * c.velocity) / 0.493
    for (const wheel of van.wheels) {
      wheel.rotation.y = wheel.position.z < 0 ? -Number(s.local.steer || 0) : 0
      wheel.rotation.x = spin
    }
    van.body.rotation.z = Number(s.local.steer || 0) * c.velocity * 0.012
    cast.update(s)
    light.position.set(a.x - 28, 47, -a.y - 29)
    light.target.position.set(a.x, 0, -a.y)
    scene.fog!.color.set(country[site.id].mist)
    if (s.driving) {
      heading = c.angle - T.MathUtils.clamp(turn(c.angle - heading) * Math.exp(-dt * 8), -0.23, 0.23)
      const x = Math.sin(heading),
        z = -Math.cos(heading),
        d = 12.3 + narrow * 4
      camera.position.set(a.x - x * d - z * 1.4, 5.1 + narrow * 1.7, -a.y - z * d + x * 1.4)
      camera.lookAt(a.x + 12 * x, 0.76, -a.y + 12 * z)
      camera.fov = 53 + narrow * 13
    } else {
      const zoom = trip.here?.id !== undefined ? 1 : 1.36
      camera.position.set(a.x, 13.6 * zoom, -a.y + 9.6 * zoom)
      camera.lookAt(a.x, 0, -a.y - 1)
      camera.fov = 49 + narrow * 12
    }
    sky.position.copy(camera.position)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    locals.draw(trip, camera, w, h)
    renderer.render(scene, camera)
  }
  function pick(x: number, y: number) {
    const rect = canvas.getBoundingClientRect()
    pointer.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2)
    ray.setFromCamera(pointer, camera)
    const v = ray.ray.intersectPlane(ground, new T.Vector3())
    if (v) return { x: v.x, y: -v.z }
  }
  return {
    labels: locals.labels,
    draw,
    pick,
    dispose() {
      release(scene)
      renderer.dispose()
    },
  }
}
