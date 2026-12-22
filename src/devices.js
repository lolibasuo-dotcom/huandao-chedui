import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cx,qx} from './sim.js'

const ink=0x142339,slate=0x384d63,honey=0xffb318
const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.48})
const glowing=new T.MeshBasicMaterial({vertexColors:true})

// Merge each moving part once. All lanes share the same geometry and materials.
function part(){
  const shapes=[]
  function add(g,tint,x,y,z){
    if(g.index)g=g.toNonIndexed()
    g.deleteAttribute('uv')
    const c=new T.Color(tint),rgb=new Float32Array(g.attributes.position.count*3)
    for(let j=0;j<rgb.length;j+=3)c.toArray(rgb,j)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    shapes.push(g.translate(x,y,z))
  }
  function box(c,x,y,z,w,h,d,r=0){
    add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z)
  }
  function disc(c,x,y,z,r,h){
    add(new T.CylinderGeometry(r,r,h,20).rotateX(Math.PI/2),c,x,y,z)
  }
  function mesh(material=enamel){
    const m=new T.Mesh(mergeGeometries(shapes),material)
    m.castShadow=material===enamel
    return m
  }
  return {add,box,disc,mesh}
}

function lens(stop,r){
  const p=part()
  p.disc(stop?0xbd2331:0x027d63,0,0,0,r,.036)
  p.disc(stop?0xff3545:0x08f198,0,.008,.017,r*.88,.024)
  p.disc(stop?0xff8284:0x9cffe0,-r*.13,r*.19,.03,r*.55,.007)
  p.disc(0xffffee,-r*.32,r*.36,.036,r*.25,.006)
  return p.mesh(glowing)
}

function makeGates(field,tilt){
  const frame=part(),strip=part()
  for(const x of [-.60,.60]){
    frame.box(ink,x,.22,0,.29,.40,.30,.04)
    frame.box(honey,x,.31,0,.27,.30,.28,.04)
    frame.box(ink,x,.49,0,.29,.13,.32,.045)
  }
  strip.box(ink,0,0,0,1.20,.34,.14,.035)
  strip.box(0xffc525,0,0,.076,1.16,.252,.032,.01)
  for(let j=-2;j<=2;j++){
    const stripe=new T.BoxGeometry(.113,.256,.01)
    stripe.applyMatrix4(new T.Matrix4().makeShear(0,0,.47,0,0,0))
    strip.add(stripe,ink,j*.23,0,.096)
  }
  const base=frame.mesh(),arm=strip.mesh(),red=lens(true,.108),green=lens(false,.108)
  return Array.from({length:5},(_,i)=>{
    const gate=base.clone(),pivot=new T.Group(),boom=arm.clone()
    gate.position.set(cx(i),0,-4.09)
    pivot.position.set(-.60,.43,0)
    boom.position.x=.60
    boom.rotation.x=-tilt
    pivot.add(boom)
    gate.add(pivot)
    const lights=[red,green].map(light=>{
      const pair=new T.Group()
      for(const x of [-.60,.60]){
        const lamp=light.clone()
        lamp.rotation.x=-tilt
        lamp.position.set(x,.562,.04)
        pair.add(lamp)
      }
      gate.add(pair)
      return pair
    })
    field.add(gate)
    let t=1
    return (g,dt)=>{
      const locked=g.lockLeft(i)>0
      t=locked?0:dt===0?1:Math.min(1,t+dt/.38)
      gate.visible=t<1
      if(!gate.visible)return
      lights[0].visible=locked
      lights[1].visible=!locked
      // Flip the arm up, then retract the posts into the road.
      pivot.rotation.z=1.55*(1-Math.max(0,1-t*1.6)**3)
      pivot.scale.x=1-t*t
      gate.position.y=-1.4*Math.max(0,(t-.58)/.42)**2
    }
  })
}

function makeSignals(field,tilt){
  const post=part(),shell=part(),line=part()
  post.box(ink,0,.08,0,.28,.13,.32,.038)
  post.box(slate,0,.38,0,.14,.67,.15,.032)
  post.box(honey,0,.32,0,.15,.12,.16,.012)
  shell.box(ink,0,0,0,.51,.92,.23,.11)
  shell.box(honey,0,0,.088,.46,.87,.11,.055)
  shell.box(ink,0,0,.14,.391,.79,.079,.04)
  for(const y of [-.19,.19]){
    shell.disc(0x0e1726,0,y,.18,.18,.03)
    shell.disc(slate,0,y,.196,.145,.024)
  }
  line.box(0xff3545,0,0,0,1.77,.025,.11)
  const stem=post.mesh(),housing=shell.mesh(),bar=line.mesh(glowing)
  const red=lens(true,.153),green=lens(false,.153)
  return Array.from({length:3},(_,i)=>{
    const root=stem.clone(),head=housing.clone(),stop=red.clone(),go=green.clone(),line=bar.clone()
    root.position.set(qx(i)-.75,0,7.55)
    head.position.y=.79
    head.rotation.x=-tilt
    stop.position.set(0,.19,.223)
    go.position.set(0,-.19,.223)
    line.position.set(.75,.05,-.28)
    head.add(stop,go)
    root.add(head,line)
    field.add(root)
    let elapsed=1
    return (g,dt)=>{
      root.visible=!!(g.level.signals?.[i]&&g.queues[i].length)
      if(!root.visible)return
      const blocked=g.redLeft(i)>0
      elapsed=dt===0?1:blocked!==stop.visible?0:Math.min(1,elapsed+dt/.24)
      head.scale.setScalar(1+.12*Math.sin(elapsed*Math.PI))
      line.visible=stop.visible=blocked
      go.visible=!blocked
    }
  })
}

export function createDevices(field,tilt){
  const devices=[...makeGates(field,tilt),...makeSignals(field,tilt)]
  return (g,dt)=>{for(const update of devices)update(g,dt)}
}
