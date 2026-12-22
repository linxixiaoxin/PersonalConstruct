import * as T from 'three'
import { Pack, paint, placard, rand } from './artModels'
import { roadX, type Stop, type terrain } from './terrain'
import { type Block, type Point, type Road } from './types'
import { segmentDistance } from './simGeometry'

export type Layout = ReturnType<typeof terrain>
const iron=0x334350, pale=0xf8ead0, pipe=0x788889, red=0xcf4c35, ochre=0xe99531
const up = new T.Vector3(0,1,0)

/** Cross-sections on the main road are measured east/west, just as in
 * surface(). Side tracks use perpendicular offsets and bevelled joins. */
function ribbon(points:Point[],width:number,height:number,main:boolean,period:number){
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  let v=0
  const normal=(a:Point,b:Point)=>{
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1
    return [dy/len,-dx/len]
  }
  for(let i=0;i<points.length;i++){
    const p=points[i],a=points[i-1],b=points[i+1]
    if(a)v+=Math.hypot(p.x-a.x,p.y-a.y)/period
    let x=1,y=0
    if(!main){
      const before=a?normal(a,p):normal(p,b),after=b?normal(p,b):before
      const dot=1+before[0]*after[0]+before[1]*after[1]
      x=(before[0]+after[0])/Math.max(.8,dot)
      y=(before[1]+after[1])/Math.max(.8,dot)
    }
    for(const side of [-1,1]){
      pos.push(p.x+side*x*width*.5,height,-p.y-side*y*width*.5)
      uv.push(side===-1?0:1,v)
    }
    const offset=i*2
    if(i)idx.push(offset-2,offset-1,offset,offset,offset-1,offset+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}

function groundField(gap?:Block){
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  const add=(left:number,right:number,south:number,north:number)=>{
    const n=pos.length/3
    for(const y of [south,north])for(const x of [left,right]){
      pos.push(x,0,-y)
      uv.push((x+465)/930,(y+355)/930)
    }
    idx.push(n,n+1,n+2,n+2,n+1,n+3)
  }
  if(gap){
    const a=gap.x-gap.w/2,b=gap.x+gap.w/2,c=gap.y-gap.h/2,d=gap.y+gap.h/2
    add(-465,465,-355,c);add(-465,465,d,575)
    add(-465,a,c,d);add(b,465,c,d)
  }else add(-465,465,-355,575)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}

function gravel(ice:boolean) {
  const random=rand(716)
  const t=paint(256,768,g=>{
    g.fillStyle=ice?'#91acb9':'#b0916c'
    g.fillRect(0,0,256,768)
    for(const x of [0,255,75,181]){
      const shade=g.createLinearGradient(x-23,0,x+23,0)
      shade.addColorStop(0,'#eee3b900');shade.addColorStop(.5,'#f9f4cf89');shade.addColorStop(1,'#eedaa700')
      g.fillStyle=shade;g.fillRect(x-23,0,46,768)
      for(let i=0;i<118;i++){
        g.fillStyle=random()>.45?'#63473f51':'#fff9db5f'
        g.fillRect(x+random()*34-17,random()*768,random()*3,random()*55)
      }
    }
    for(let j=0;j<4850;j++){
      g.fillStyle=random()<.5?'#61433972':'#fefada69'
      g.fillRect(random()*256,random()*768,random()*4,random()*4)
    }
  })
  t.wrapT=T.RepeatWrapping;t.anisotropy=2
  return t
}

function iceSheet(map:Layout,root:T.Group,gap?:Block) {
  // Keep the two stubs of the old ice crossing visible after the collapse.
  const random=rand(7392)
  const t=paint(512,1024,g=>{
    const wash=g.createLinearGradient(0,0,512,0)
    for(const x of [0,.45,1])wash.addColorStop(x,x===.45?'#7bb8dc':'#bdecf6')
    g.fillStyle=wash;g.fillRect(0,0,512,1024)
    for(const x of [14,498]){
      g.fillStyle='#ffffffca';g.fillRect(x,0,8,1024)
    }
    for(let y=0;y<1024;y+=128){
      g.fillStyle='#f4cc75';g.fillRect(252,y,9,81)
    }
    for(let i=0;i<44;i++){
      let x=random()*512,y=random()*1024
      g.beginPath();g.moveTo(x,y)
      for(let j=0;j<5;j++){
        x+=random()*48-17;y+=random()*57-17
        g.lineTo(x,y)
      }
      g.strokeStyle=i%2?'#3188baac':'#f3feffb3'
      g.lineWidth=random()*2+1
      g.stroke()
    }
  })
  t.wrapT=T.RepeatWrapping
  const ice=new T.MeshLambertMaterial({map:t})
  const route=gap?[{x:0,y:20},{x:3,y:38},{x:3,y:52},{x:0,y:72}]:map.route
  const add=(start:number,end:number)=>{
    const path=[{x:roadX(route,start),y:start},...route.filter(p=>p.y>start&&p.y<end),{x:roadX(route,end),y:end}]
    const road=new T.Mesh(ribbon(path,12,.032,true,28),ice)
    road.receiveShadow=true;root.add(road)
  }
  if(gap){
    add(28,gap.y-gap.h*.5);add(gap.y+gap.h*.5,60)
  }else add(23,66)
}

function iceBreak(root:T.Group,gap:Block,mat:T.Material) {
  const r=rand(194)
  const p=new Pack()
  const left=gap.x-gap.w/2,right=gap.x+gap.w/2
  const dark=0x225169,blue=0x528cae,aqua=0x92cee1,snow=0xe8f7fb
  p.box(dark,gap.x,-1.64,-gap.y,gap.w,.2,gap.h)
  for(const side of [-1,1]){
    const y=gap.y+side*gap.h/2
    p.box(blue,gap.x,-.826,-y,gap.w,1.65,.23)
    for(let x=left+.15;x<right;x+=.61+r()*.68){
      const edge=r()
      p.rock(edge<.54?blue:aqua,x,-.775,-y+side*.23,.79+r()*.48,.56+edge*.45,.39+.49*r(),r())
      p.rock(edge<.5?aqua:snow,x,-.029,-y+side*.26,.473+r()*.51,.127+edge*.22,.28+.57*r(),r())
    }
    p.box(blue,gap.x+side*gap.w/2,-.826,-gap.y,.18,1.65,gap.h)
  }
  for(let i=0;i<53;i++){
    const x=left+.61+r()*(gap.w-1.22),z=-gap.y+(r()-.5)*gap.h*.84
    p.rock(i%3?aqua:snow,x,-1.49,z,.31+r()*.821,.148+r()*.19,.4+r()*.65,r()*5)
  }
  for(let i=0;i<29;i++){
    const x=left+.51+r()*(gap.w-1.02),z=-gap.y+(r()-.5)*gap.h*.72
    p.line(blue,[x-.5,-1.514,z],[x+.344,-1.514,z+.031],.032)
  }
  for(const x of [-2,5,12]){
    p.box(red,x,1.12,-41.78,.14,2.21,.14)
    p.box(ochre,x,1.775,-41.78,.917,.917,.135,[0,0,.785])
    p.box(iron,x,1.855,-41.699,.113,.482,.075)
    p.box(iron,x,1.491,-41.699,.129,.131,.075)
  }
  const warning=placard('← 西岸绕行','#c54a2c','#fff3d8',4.82,1.24)
  warning.position.set(-3.59,2.63,-35.64)
  for(const x of [-5.44,-1.77])p.box(iron,x,1.398,-35.79,.134,2.8,.135)
  root.add(warning,p.mesh(mat))
}

export function roadway(
  root:T.Group,mat:T.Material,map:Layout,ice:boolean,asphalt:T.Texture,earth:T.Texture
){
  const gap=map.blocks.find(b=>b.kind==='gap')
  const ground=new T.Mesh(groundField(gap),new T.MeshLambertMaterial({map:earth}))
  const extended=[{x:map.route[0].x,y:-304},...map.route,{x:map.route.at(-1)!.x,y:504}]
  const route=new T.Mesh(ribbon(extended,12,.024,true,24),new T.MeshLambertMaterial({map:asphalt}))
  ground.receiveShadow=route.receiveShadow=true
  root.add(ground,route)
  const unpaved=new T.MeshLambertMaterial({map:gravel(ice)})
  for(const branch of map.branches) {
    const mesh=new T.Mesh(ribbon(branch,5.2,.011,false,15),unpaved)
    mesh.receiveShadow=true;root.add(mesh)
  }
  if(ice)iceSheet(map,root,gap)
  if(gap)iceBreak(root,gap,mat)
}

export function clearOfRoute(map:Layout,x:number,y:number,margin:number) {
  if(Math.abs(roadX(map.route,y)-x)<6+margin)return false
  for(const stop of map.stops)if(Math.hypot(x-stop.x,y-stop.y)<8+margin)return false
  for(const b of map.blocks){
    if(Math.abs(b.x-x)<b.w/2+margin&&Math.abs(b.y-y)<b.h/2+margin)return false
  }
  return !map.branches.some(line=>line.some((p,i)=>i>0&&segmentDistance(line[i-1],p,{x,y})<2.6+margin))
}
