import * as T from 'three'
import {createCar} from './cars.js'
import {createLandscape} from './landscape.js'
import {createDevices} from './devices.js'
import {buildRoad,buildStand,buildLift} from './road.js'
import {ring,cx,slotZ,qx,queueZ,Z,lap} from './sim.js'
const PI=Math.PI,tilt=65*PI/180
const ease=t=>t*t*(3-2*t), lerp=(a,b,t)=>a+(b-a)*t
const models=['sprint','van','gt']
export {models}
function texture(draw){
  const a=document.createElement('canvas');a.width=a.height=128
  const ctx=a.getContext('2d');draw(ctx)
  const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace;return tex
}
function smear(m){
  const mesh=new T.Mesh(new T.PlaneGeometry(1.8,2.18),m)
  mesh.rotation.x=-PI/2;mesh.position.y=.018
  return mesh
}
export function makeLight(scene){
  const sky=new T.HemisphereLight(0xfffbf3,0xd6eafe,1.52);scene.add(sky)
  const sun=new T.DirectionalLight(0xfff0d7,2.14)
  sun.position.set(-7,14,6)
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:.2,far:50})
  sun.shadow.normalBias=.025;sun.shadow.bias=-.00022
  const rim=new T.DirectionalLight(0xcce9ff,1.18);rim.position.set(4,6,-6)
  scene.add(sun,rim)
  return {sky,sun,rim}
}
export class View{
  constructor(canvas){
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
    this.camera=new T.OrthographicCamera(-10,10,10,-10,.1,140)
    this.scene=new T.Scene()
    this.scenery={};this.theme=null;this.light=makeLight(this.scene)
    this.field=new T.Group()
    this.scene.add(this.field)
    this.field.add(buildRoad())
    this.updateDevices=createDevices(this.field,tilt)
    this.bays=Array.from({length:5},(_,i)=>buildLift(i));this.field.add(...this.bays)
    const ringWarn=new T.Group();this.warn=ringWarn
    const red=new T.MeshBasicMaterial({color:0xff3f41})
    const p=new T.BoxGeometry(.23,.2,.69)
    for(let i=2;i<=58;i++){
      let [x,z,r]=ring(i*lap/60)
      const m=new T.Mesh(p,red)
      m.position.set(x+.85*Math.cos(r),.121,z-.85*Math.sin(r))
      m.rotation.y=r;ringWarn.add(m)
    }
    this.field.add(ringWarn)
    this.garage=new T.Group();this.garage.visible=false;this.scene.add(this.garage)
    this.stand=buildStand();this.garage.add(this.stand)
    this.carMap=new Map();this.FX=[]
    this.shadow=new T.MeshBasicMaterial({map:texture(c=>{
      const grad=c.createRadialGradient(64,64,10,64,64,64)
      grad.addColorStop(0,'#081426c9');grad.addColorStop(.6,'#08142684');grad.addColorStop(1,'#08142600')
      c.fillStyle=grad;c.fillRect(0,0,128,128)
    }),transparent:true,depthWrite:false})
    this.tags=new Map()
    this.symbol=new T.SpriteMaterial({map:texture(c=>{
      c.font='1000 115px Arial';c.textAlign='center';c.textBaseline='middle'
      c.lineJoin='round';c.lineWidth=13;c.strokeStyle='#374566';c.strokeText('?',64,70)
      c.fillStyle='#fffcf2';c.fillText('?',64,70)
    }),depthWrite:false,depthTest:false})
    this.particle=new T.BoxGeometry(.1,.1,.1)
    this.pmat=[0xffbb1d,0xff553d,0xfff5c3,0x41e7ef].map(color=>new T.MeshBasicMaterial({color}))
    this.current='sprint';this.yaw=2.53
    this.setTheme('park')
    this.resize()
  }
  setTheme(t){
    if(t===this.theme)return
    if(this.theme)this.scene.remove(this.scenery[this.theme])
    this.theme=t
    if(!this.scenery[t])this.scenery[t]=createLandscape(t)
    this.scene.add(this.scenery[t])
    const night=t==='harbor'
    this.light.sun.color.set(night?0xffd1ac:0xfff0d7)
    this.light.sky.color.set(night?0xe0dcff:0xfffbf3)
    this.light.rim.color.set(night?0xffd2bb:0xcce9ff)
    this.scene.background=new T.Color(night?0x63baca:0x9dd896)
  }
  resize(){
    const w=innerWidth,h=innerHeight,a=w/h,cam=this.camera
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.eco?1:2,(this.eco?1250:2180)/Math.max(w,h)))
    this.renderer.setSize(w,h,false)
    let sy=Math.max(20,13.18/a),sx=sy*a,angle=tilt,z=1.62,y=0
    if(this.garage.visible){
      sy=Math.max(6.6,7.1/a);sx=sy*a;angle=23*PI/180;z=0;y=1.04
      if(sy>10)y=.94
    }
    Object.assign(cam,{left:-sx/2,right:sx/2,top:sy/2,bottom:-sy/2})
    cam.position.set(0,y+Math.sin(angle)*36,z+Math.cos(angle)*36)
    cam.lookAt(0,y,z);cam.updateProjectionMatrix();cam.updateMatrixWorld()
    this.unit=h/sy
    document.documentElement.style.setProperty('--unit',this.unit+'px')
    document.documentElement.style.setProperty('--zero',this.project(0,0)[1]+'px')
  }
  project(x,z,y=0){
    const p=new T.Vector3(x,y,z).project(this.camera)
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
  }
  reset(){
    for(const m of this.carMap.values())this.field.remove(m)
    for(const f of this.FX)this.field.remove(f.o)
    this.carMap.clear();this.FX=[]
  }
  tagFor(code){
    if(!this.tags.has(code)){
      const label={R:'红',G:'绿',B:'蓝',C:'青',V:'紫',E:'米',M:'玫',P:'粉',K:'黑',T:'棕',Y:'黄'}[code]||code
      const map=texture(c=>{
        c.fillStyle='rgba(10,27,53,.85)'
        c.beginPath();c.arc(64,64,60,0,Math.PI*2);c.fill()
        c.font='900 75px "Microsoft YaHei UI",sans-serif'
        c.textAlign='center';c.textBaseline='middle';c.fillStyle='white'
        c.fillText(label,64,68)
      })
      this.tags.set(code,new T.SpriteMaterial({map,depthWrite:false,depthTest:false}))
    }
    return this.tags.get(code)
  }
  displayModel(type,color){
    if(this.showcase)this.garage.remove(this.showcase)
    this.showcase=createCar(type,color,true)
    this.showcase.add(smear(this.shadow))
    this.showcase.position.y=.556;this.showcase.scale.setScalar(2.28)
    this.garage.add(this.showcase)
  }
  showroom(on){
    this.field.visible=!on;this.garage.visible=on
    this.resize()
  }
  burst(i){
    for(let j=0;j<26;j++){
      const o=new T.Mesh(this.particle,this.pmat[j%4])
      o.position.set(cx(i),.56,slotZ(j%5))
      this.field.add(o)
      this.FX.push({o,t:0,dx:(Math.random()-.5)*5,dz:(Math.random()-.5)*3,dy:Math.random()*3+2})
    }
  }
  render(g,dt){
    if(this.garage.visible){
      this.showcase.rotation.y=this.yaw
      this.renderer.render(this.scene,this.camera)
      return
    }
    this.updateDevices(g,dt)
    const seen=new Set()
    const display=(car,x,z,r,y=.095,scale=1,fast=false)=>{
      const key=car.hidden?'?':car.c
      let obj=this.carMap.get(car.id)
      if(!obj||key!==obj.key){
        if(obj)this.field.remove(obj)
        let prev=obj
        obj=createCar(this.current,car.hidden?'#576781':g.cfg.colors[car.c][1],false)
        if(car.hidden||this.showTags){
          let sprite=new T.Sprite(car.hidden?this.symbol:this.tagFor(car.c));sprite.renderOrder=4
          sprite.position.set(0,.83,-.1);sprite.scale.setScalar(car.hidden?.97:.86)
          obj.add(sprite)
        }
        obj.add(smear(this.shadow));obj.key=key;obj.position.set(x,y,z)
        if(prev)obj.position.copy(prev.position)
        this.carMap.set(car.id,obj);this.field.add(obj)
      }
      seen.add(car.id)
      const t=fast||dt===0?1:1-Math.exp(-dt*18)
      obj.position.x=lerp(obj.position.x,x,t)
      obj.position.z=lerp(obj.position.z,z,t)
      obj.position.y=y;obj.rotation.y=r
      obj.scale.set(1.075*scale,scale,.986*scale)
    }
    for(let i=0;i<5;i++){
      const col=g.cols[i],s=g.busy[i],lift=g.lifts[i].length>0
      this.bays[i].visible=lift
      const u=s?1-s.time/s.duration:1
      for(let j=0;j<col.length;j++){
        let scale=1,z=slotZ(5-col.length+j),r=PI,h=lift?.158:.093,fast=false
        if(s?.type==='push'&&j===0){
          z=lerp(-Z,z,1-(1-u)**2);r=PI/2+PI/2*ease(Math.min(1,u*2.7));fast=true
        }else if(s?.type==='clear'){
          const v=Math.min(1,Math.max(0,u*1.55-j*.12))
          h+=Math.sin(v*PI)*.55;scale=1+.13*Math.sin(v*PI*2)-ease(v)
        }else if(s?.type==='lift'){
          scale=ease(u);h+=Math.sin(PI*u)*.38
        }
        display(col[j],cx(i),z,r,h,Math.max(.001,scale),fast)
      }
    }
    const visibleRows=innerHeight/this.unit>22?3:2
    for(let i=0;i<3;i++)g.queues[i].slice(0,visibleRows).forEach((c,j)=>display(c,qx(i),queueZ(j),0,.05))
    for(const r of g.road){
      let [x,z,a]=ring(r.d)
      if(r.wait>0){
        const t=1-r.wait/r.delay
        if(r.from!=null){
          x=cx(r.from);z=lerp(slotZ(4),Z,ease(t));a=PI+PI/2*ease(t)
        }else{
          x=qx(r.source)*(1-ease(Math.min(1,t*1.3)))
          z=lerp(queueZ(0),Z,t)
          a=Math.atan2(qx(r.source)*Math.sin(PI*t)*1.8,queueZ(0)-Z)-PI/2*ease(Math.max(0,(t-.75)*4))
        }
      }
      display(r.car,x,z,a,.07,1,true)
    }
    for(const [id,o] of this.carMap)if(!seen.has(id)){this.field.remove(o);this.carMap.delete(id)}
    for(const f of this.FX){
      f.t+=dt;const {o,t}=f
      o.position.x+=f.dx*dt;o.position.z+=f.dz*dt;o.position.y+=(f.dy-t*11)*dt
      o.rotation.x+=dt*7;o.rotation.z+=dt*5;o.scale.set(.8,1.8,.5).multiplyScalar(Math.max(0,1-t*1.4))
      if(t>.72)this.field.remove(o)
    }
    this.FX=this.FX.filter(f=>f.t<=.72)
    this.warn.visible=g.road.length>=g.cap&&Math.cos(g.time*10)>-.5
    this.renderer.render(this.scene,this.camera)
  }
}
