import * as T from 'three'
import { actor, type Point, type Road } from './types'
import { camper, paint } from './artModels'
import { landscape } from './artCountry'
import { depot } from './artDepot'
import { actors } from './artActors'
import { terrain as layoutOf } from './terrain'

function release(root: T.Object3D, shared?: T.Material) {
  const mats = new Set<T.Material>()
  root.traverse((node) => {
    if (!(node instanceof T.Mesh || node instanceof T.Line || node instanceof T.Points)) return
    node.geometry.dispose()
    const list = Array.isArray(node.material) ? node.material : [node.material]
    for (const m of list) if (m !== shared) mats.add(m)
  })
  for (const m of mats) {
    if ('map' in m && m.map instanceof T.Texture) m.map.dispose()
    m.dispose()
  }
}

function region(mat: T.Material, site: number,layout:ReturnType<typeof layoutOf>) {
  const land = landscape(mat, site,layout)
  const station = depot(mat, site,layout)
  land.root.add(station.root)
  return { ...land, station, layout }
}

export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(53, 1, 0.12, 645)
  const fog = new T.FogExp2('#ffdbad', 0.0085)
  scene.fog = fog
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const skyLight = new T.HemisphereLight(0xfff8ed, 0xd0ad9c, 1.86)
  const light = new T.DirectionalLight(0xffedd2, 2.41)
  const gl = renderer.getContext()
  const deviceInfo = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    !!deviceInfo &&
    /swiftshader|llvmpipe|software|warp|basic render/i.test(
      gl.getParameter(deviceInfo.UNMASKED_RENDERER_WEBGL),
    )
  renderer.shadowMap.enabled = !software
  renderer.shadowMap.type = T.PCFSoftShadowMap
  light.castShadow = true
  const mobile = window.matchMedia('(pointer: coarse)').matches
  const resolution = mobile ? 1024 : 1536
  light.shadow.mapSize.set(resolution, resolution)
  Object.assign(light.shadow.camera, { top: 25, left: -25, bottom: -25, right: 25, near: 1, far: 146 })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.bias = -0.000156
  light.shadow.normalBias = 0.019
  const vanMat = material.clone()
  const van = camper(vanMat)
  const contact = new T.Mesh(
    new T.PlaneGeometry(4.83, 8.31),
    new T.MeshBasicMaterial({
      map: paint(128, 128, (g) => {
        const gradient = g.createRadialGradient(64, 64, 24, 64, 64, 64)
        gradient.addColorStop(0, '#160e29a6')
        gradient.addColorStop(0.5, '#21132569')
        gradient.addColorStop(1, '#27112b00')
        g.fillStyle = gradient
        g.fillRect(0, 0, 128, 128)
      }),
      transparent: true,
      depthWrite: false,
    }),
  )
  contact.rotation.x = -Math.PI * 0.5
  contact.position.y = 0.042
  van.root.add(contact)
  const cast = actors(material)
  scene.add(skyLight, light, light.target, van.root, cast.root)
  let terrain: ReturnType<typeof region> | undefined
  let width = 0,
    height = 0,
    disposed = false
  const ray = new T.Raycaster(),
    pointer = new T.Vector2(),
    vector = new T.Vector3()
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const haze = new T.Color(),
    stormTint = new T.Color()
  // Integrate suspension and chase-camera lag in simulation time so a
  // tactical pause also stops wheel spin, lean and the camera's return.
  const motion = { heading:0, roll:0, pitch:0, spin:0, speed:0, time:-1, x:0, y:0, site:-1, driving:false }
  const clamp = T.MathUtils.clamp
  function drivePose(s:Road){
    const c=s.car
    const dt=s.time-motion.time
    const vx=c.x-motion.x, vy=c.y-motion.y
    const jump=dt<0||dt>.6||motion.site!==s.site||motion.driving!==s.driving||Math.hypot(vx,vy)>Math.max(1,dt*30)
    const steer=clamp(Number(s.local.steer)||0,-.61,.61)
    const slip=clamp(Number(s.local.slip)||0,-6,6)
    if(jump||!s.driving){
      motion.heading=c.angle
      motion.pitch=motion.roll=motion.spin=0
    } else if(dt>0){
      const delta=c.angle-motion.heading
      const lag=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.exp(-dt*6.9)
      motion.heading=c.angle-clamp(lag,-.26,.26)
      const acceleration=(c.velocity-motion.speed)/dt
      const sideways=(c.velocity*c.velocity)*Math.tan(steer)/3.32
      motion.pitch=T.MathUtils.damp(motion.pitch,clamp(acceleration*.0028,-.044,.026),7,dt)
      motion.roll=T.MathUtils.damp(motion.roll,clamp(sideways*.0046+slip*.008,-.085,.085),8,dt)
      motion.spin-=(vx*Math.sin(c.angle)+vy*Math.cos(c.angle))/.493
    }
    Object.assign(motion,{speed:c.velocity,time:s.time,x:c.x,y:c.y,site:s.site,driving:s.driving})
    van.root.visible=!c.gone
    van.root.position.set(c.x,.02,-c.y)
    van.root.rotation.y=-c.angle
    const bump=Math.min(1,Math.abs(c.velocity)/7)
    van.body.position.y=bump*(Math.sin(s.time*11)*.026+Math.sin(s.time*5.71)*.018)
    van.body.rotation.x=motion.pitch
    van.body.rotation.z=motion.roll+bump*.011*Math.sin(s.time*5.19)
    van.brakes.visible=s.driving&&!!s.local.braking
    van.backups.visible=s.driving&&c.velocity<-.15
    van.armor.visible=!!c.armor
    for(const wheel of van.wheels){
      wheel.rotation.y=wheel.position.z<0?-steer:0
      wheel.rotation.x=motion.spin
      wheel.scale.x=c.tires?1.36:1
    }
  }
  function updateCamera(s: Road) {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1
    if (width !== w || height !== h) {
      width = w
      height = h
      const maxArea = software ? 460800 : mobile ? 1250000 : 2260000
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.76, Math.sqrt(maxArea / (w * h))))
      renderer.setSize(w, h, false)
      camera.aspect = w / h
    }
    const u = actor(s)
    const narrow = T.MathUtils.clamp((1.23 - camera.aspect) / 0.74, 0, 1)
    if (s.driving) {
      const { velocity } = s.car
      const angle=motion.heading
      const dx = Math.sin(angle),
        dz = -Math.cos(angle)
      const distance = 11.82 + narrow * 3.65 + T.MathUtils.clamp((748 - height) * 0.009, 0, 2.1)
      const offset = 2.07 * (1 - narrow * 0.83)
      const speed = Math.min(Math.abs(velocity) / 17, 1)
      const crash = clamp(Number(s.local.impact)||0,0,.33)
      const bounce = 0.033 * speed * Math.sin(s.time * 8.9)+crash*.32*Math.sin(s.time*55)
      camera.position.set(
        u.x - dx * distance - dz * offset,
        5.138 + narrow * 1.67 + bounce,
        -u.y - dz * distance + dx * offset,
      )
      camera.lookAt(u.x + dx * 11.58, 0.744, -u.y + dz * 11.58)
      camera.rotateZ(-motion.roll*.19)
      camera.fov = 52 + 14 * narrow + speed * 3.1
    } else {
      // Keep north near the top, but offset the camera enough to read depth.
      camera.position.set(u.x + 5.24, 15.48 + narrow * 3.93, -u.y + 11.91 + narrow * 2.74)
      camera.lookAt(u.x, 0.441, -u.y - 0.664)
      camera.fov = 43 + narrow * 7
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function render(s: Road) {
    if (disposed) return
    const layout=layoutOf(s)
    if (!terrain || terrain.layout !== layout) {
      if (terrain) {
        scene.remove(terrain.root)
        release(terrain.root, material)
      }
      terrain = region(material,s.site,layout)
      scene.add(terrain.root)
    }
    drivePose(s)
    updateCamera(s)
    const u = actor(s),
      car = s.car
    terrain.sky.position.copy(camera.position)
    terrain.sky.rotation.y = 0.025 * Math.sin(s.time * 0.042)
    for (const blade of terrain.turbineBlades) blade.rotation.z = -0.42 * s.time
    terrain.station.update(s)
    cast.update(s)
    const storm = T.MathUtils.clamp(s.storm, 0, 1)
    haze.set(terrain.palette.mist)
    stormTint.setHex(s.site === 2 ? 0xcfe9f8 : 0xe6ab61)
    fog.color.copy(haze).lerp(stormTint, storm)
    fog.density = 0.00834 + storm * (s.driving ? 0.062 : 0.025)
    terrain.sky.material.color.set(0xffffff).lerp(stormTint, storm * 0.92)
    const sunX = u.x + (s.driving ? Math.sin(car.angle) * 8 : 0)
    const sunZ = -u.y - (s.driving ? Math.cos(car.angle) * 8 : 0)
    light.position.set(sunX - 43, 51, sunZ - 23)
    light.target.position.set(sunX, 0, sunZ)
    light.intensity = 2.41 - storm * 1.02
    // Fade the camper only when it obscures the player on foot.
    const dx = car.x - u.x,
      dz = u.y - car.y
    const faded =
      !s.driving &&
      Math.hypot(dx, dz) < 4.7 &&
      Math.abs(dx * 0.92 - dz * 0.39) < 2.08 &&
      dx * 0.39 + dz * 0.92 > 0
    if (vanMat.transparent !== faded) {
      vanMat.transparent = faded
      vanMat.opacity = faded ? 0.32 : 1
      vanMat.depthWrite = !faded
      vanMat.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  function project(p: Point) {
    vector.set(p.x, 0, -p.y).project(camera)
    const visible = vector.z >= -1 && vector.z < 1 && Math.abs(vector.x) <= 1 && Math.abs(vector.y) <= 1
    return { x: (1 + vector.x) * width * 0.5, y: (1 - vector.y) * height * 0.5, visible }
  }
  function ground(x: number, y: number): Point | null {
    if (!width || !height) return null
    pointer.set((x * 2) / width - 1, 1 - (y * 2) / height)
    ray.setFromCamera(pointer, camera)
    const hit = ray.ray.intersectPlane(plane, vector)
    return hit ? { x: hit.x, y: -hit.z } : null
  }
  function dispose() {
    if (disposed) return
    disposed = true
    release(scene)
    light.shadow.dispose()
    renderer.dispose()
  }
  return { render, project, ground, dispose }
}
