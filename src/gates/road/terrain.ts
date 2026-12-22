import { blocks, type Block, type Road, type Point } from './types.ts'
import { segmentDistance } from './simGeometry.ts'

type Locality = Pick<Road, 'site' | 'flags'>
export type Stop = Point & {
  name: string
  id: string
  kind: 'camp' | 'cache' | 'tower' | 'clinic' | 'workshop'
  clue: string
  goods: string[]
}
type Layout = {
  name: string
  route: Point[]
  branches: Point[][]
  hazard: Point
  blocks: Block[]
  stops: Stop[]
}
const path = (...nodes: [number,number][]) => nodes.map(([x,y])=>({x,y}))
export function roadX(route: Point[], y: number) {
  if (y <= route[0].y) return route[0].x
  for(let i=1;i<route.length;i++){
    const a=route[i-1], b=route[i]
    if (y<=b.y) return a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y)
  }
  return route[route.length-1].x
}
const place = (x:number,y:number,kind:Stop['kind'],name:string,clue:string,...goods:string[]) =>
  ({x,y,kind,name,clue,goods,id:'found'+kind})
const crate = (x:number,y:number):Block=>({x,y,w:2,h:2,kind:'crate'})
const wreck = (x:number,y:number):Block=>({x,y,w:3,h:6,kind:'wreck'})
const barricade = (x: number,y:number):Block=>({x,y,w:5,h:2.3,kind:'barrier'})
// The service yard (72–115 m) is a shared modular building. Everything beyond it
// is specified in ground metres, including each branch and accessible landmark.
function layout(name:string, bends:Point[], north:Point[], branches:Point[][], stops:Stop[], extra:Block[]): Layout {
  const route=[...path([0,-75],[0,0]), ...bends, ...path([0,72],[0,115]), ...north, ...path([0,181],[0,280])]
  const hazard={x:roadX(route,48)-2,y:48}
  return {name,route,branches,stops,hazard,blocks:[barricade(hazard.x,hazard.y),...blocks.slice(1),...extra]}
}

const west = path([0,4],[-4,15],[-17,32],[-19,39],[-19,51],[-15,57],[-7,64])
const ice = (broken:boolean) => layout(
  broken ? '西岸绕行' : '冰面直道',
  broken ? west : path([0,20],[3,38],[3,52]),
  path([-3,131],[-13,148],[-12,158]),
  [
    ...(broken ? [] : [[...west,{x:0,y:72}]]),
    path([-19,44],[-26,44],[-26,61],[-16,74],[0,80]),
    path([0,88],[-15,84],[-20,91],[-20,109],[0,112])
  ],
  [place(-20,91,'tower','西岸听音塔','冰层下传来三短一长的回讯。塔脚埋着备用电源。','便携电瓶','饮用水'),
   place(-26,61,'camp','渔猎营地','帐篷里的轮链还能用，足够改一套防滑胎。','防滑链','绷带')],
  [crate(-17,96), barricade(-11,104), wreck(14,41),
    ...(broken ? [{x:14,y:48,w:52,h:10,kind:'gap' as const}]:[])],
)
const maps=[
  layout('赤沙峡谷',[],path([0,128],[9,148],[9,156]),
    [path([0,64],[-10,73],[-14,83],[-15,98],[-11,111],[0,116]),
     path([8,147],[18,144],[23,134],[21,122],[0,115])],
    [place(-14,83,'workshop','废胎工坊','千斤顶旁还挂着一副防滑链。带回房车可以装到车轮上。','防滑链','修理包'),
     place(23,134,'camp','风眼营地','背风处藏着一页撤离记录，最后一栏只写了「北岸」。','滤芯','护板','饮用水')],
    [crate(-11,86),barricade(-14,101),crate(19,131)]),
  layout('盐沼冷链',path([0,9],[6,21],[13,34],[13,49],[7,61]),
    path([2,124],[15,143],[12,162]),
    [path([0,19],[-9,34],[-9,54],[-3,65],[0,72]),
     path([0,75],[18,75],[28,87],[28,108],[2,124])],
    [place(28,87,'clinic','流动诊所','冷柜已经停机，但密封柜里的急救包还在。','绷带','绷带','便携电瓶'),
     place(-9,54,'cache','盐仓堆场','盐垛下有一块无锈的车门钢板。','护板','修理包')],
    [wreck(2,39),crate(25,91),crate(24,97),barricade(-4,48)]),
  ice(false),
  layout('赤岩热井',path([-2,12],[-12,29],[-13,45],[-8,59]),
    path([0,126],[-15,143],[-16,155],[-6,172]),
    [path([-7,21],[6,26],[15,42],[16,62],[8,71],[0,76]),
     path([0,87],[-12,84],[-22,90],[-23,106],[-16,121],[0,126])],
    [place(-22,90,'workshop','废热机房','水汽退去后，锅炉外壳露出可拆卸的隔热板。','护板','修理包'),
     place(15,42,'tower','测温塔','塔上的备用水壶还冒着热气。','饮用水','滤芯')],
    [barricade(-16,94),crate(-19,99),wreck(1,47),crate(18,49)]),
  layout('北岸关口',path([0,10],[5,22],[4,29],[-5,43],[-5,51],[-1,63]),
    path([1,124],[12,139],[12,150],[-2,169]),
    [path([2,18],[15,28],[21,51],[18,66],[0,76]),
     path([0,77],[-17,81],[-23,98],[-23,117],[-11,127],[3,127])],
    [place(-23,98,'cache','旧关税仓','路卡档案的最后一栏写着「商队免费」。柜底还有一套备用链条。','防滑链','便携电瓶'),
     place(21,51,'clinic','边防救护点','箱子里有未拆封的医疗用品和备用钢板。','绷带','护板')],
    [barricade(6,53),barricade(11,53),wreck(-15,112),crate(-19,101),crate(-19,107)])
]
const fractured=ice(true)
export function terrain(s:Locality): Layout {
  return s.site===2 && s.flags.broken ? fractured : maps[s.site] ?? maps[0]
}
export function surface(s:Road,p:Point) {
  const map=terrain(s)
  if(Math.abs(roadX(map.route,p.y)-p.x)<=6){
    if(s.site===2 && !s.flags.broken && p.y>23 && p.y<66) return 'ice'
    return 'asphalt'
  }
  if(p.x>0&&p.x<23&&p.y>78&&p.y<105) return 'asphalt'
  if(map.branches.some(b=>b.some((q,i)=>i>0 && segmentDistance(b[i-1],q,p)<=2.6))) return 'gravel'
  return s.site===0||s.site===3 ? 'sand' : 'gravel'
}
