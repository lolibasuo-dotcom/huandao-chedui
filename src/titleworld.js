import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {createCar} from './cars.js'

const pi=Math.PI,tau=2*pi
const milk=0xfff4d9,ink=0x364a66,tomato=0xeb5242,gold=0xffbc32
const q=new T.Quaternion(), unitY=new T.Vector3(0,1,0)
const shapes=new Map()
function geometry(id,create){
  if(!shapes.has(id))shapes.set(id,create())
  return shapes.get(id)
}

// Merge the coloured scenery into a few draw calls, including all the small plants.
function sculpt(){
  const pos=[],normal=[],colors=[],index=[]
  const p=new T.Vector3(),n=new T.Vector3(),tint=new T.Color(),scale=new T.Vector3()
  function add(g,c,x,y,z,w,h,d,rotation){
    const start=pos.length/3,attr=g.attributes
    tint.set(c);scale.set(w,h,d)
    if(rotation?.isQuaternion)q.copy(rotation)
    else if(Array.isArray(rotation))q.setFromEuler(new T.Euler(...rotation))
    else q.setFromAxisAngle(unitY,rotation||0)
    for(let i=0;i<attr.position.count;i++){
      p.fromBufferAttribute(attr.position,i).multiply(scale).applyQuaternion(q)
      n.fromBufferAttribute(attr.normal,i)
      n.set(n.x/w,n.y/h,n.z/d).normalize().applyQuaternion(q)
      pos.push(p.x+x,p.y+y,p.z+z);normal.push(n.x,n.y,n.z);colors.push(tint.r,tint.g,tint.b)
    }
    if(g.index)for(const i of g.index.array)index.push(start+i)
    else for(let i=0;i<attr.position.count;i++)index.push(start+i)
  }
  function box(c,x,y,z,w,h,d,r=0,rot=0){
    if(r>0)add(geometry([w,h,d,r].join(':'),()=>new RoundedBoxGeometry(w,h,d,1,r)),c,x,y,z,1,1,1,rot)
    else add(geometry('box',()=>new T.BoxGeometry()),c,x,y,z,w,h,d,rot)
  }
  function ball(c,x,y,z,w,h=w,d=w,rot=0,seg=10){
    add(geometry('ball'+seg,()=>new T.SphereGeometry(1,seg,Math.ceil(seg*.64))),c,x,y,z,w,h,d,rot)
  }
  function tube(c,x,y,z,r,h,ratio=1,seg=16,rot=0){
    add(geometry('tube'+ratio+'x'+seg,()=>new T.CylinderGeometry(ratio,1,1,seg)),c,x,y,z,r,h,r,rot)
  }
  function bar(c,a,b,r){
    const u=new T.Vector3(...a),v=new T.Vector3(...b),m=u.clone().lerp(v,.5)
    tube(c,m.x,m.y,m.z,r,u.distanceTo(v),1,8,new T.Quaternion().setFromUnitVectors(unitY,v.sub(u).normalize()))
  }
  function triangle(c,a,b,d){
    const start=pos.length/3
    pos.push(...a,...b,...d)
    tint.set(c)
    for(let i=0;i<3;i++){normal.push(0,0,1);colors.push(tint.r,tint.g,tint.b)}
    index.push(start,start+1,start+2,start+1,start,start+2)
  }
  function finish(parent,shadow=false,unlit=false){
    const g=new T.BufferGeometry()
    for(const [name,src] of [['position',pos],['normal',normal],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(src,3))
    g.setIndex(index)
    const mat=unlit?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.87})
    const obj=new T.Mesh(g,mat)
    obj.castShadow=obj.receiveShadow=shadow
    parent.add(obj)
    return obj
  }
  return {box,ball,tube,bar,triangle,finish}
}

function asphalt(rand){
  const size=128,bytes=new Uint8Array(size*size*4)
  for(let j=0;j<bytes.length;j+=4){
    const gray=Math.round(232+23*rand())
    bytes[j]=bytes[j+1]=bytes[j+2]=gray;bytes[j+3]=255
  }
  const tex=new T.DataTexture(bytes,size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(20,6)
  tex.needsUpdate=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  const road=new T.Mesh(new T.PlaneGeometry(20,2.66),new T.MeshStandardMaterial({color:0x6c7c92,roughness:.98,map:tex}))
  road.rotation.x=-pi/2;road.position.z=.04;road.receiveShadow=true
  return road
}

function carShade(){
  const data=new Uint8Array(128*128*4)
  for(let i=0;i<128;i++)for(let j=0;j<128;j++){
    const x=(i-64)/64,z=(j-64)/64
    const u=Math.pow(x**4+z**4,.25)
    const body=.69*Math.exp(-((u/.71)**6))
    const tyre=Math.exp(-((Math.abs(x)-.52)**2*110+(Math.abs(z)-.376)**2*87))
    const k=4*(i+j*128)
    data[k]=2; data[k+1]=3; data[k+2]=9;data[k+3]=Math.min(255,(body+.39*tyre)*255)
  }
  const map=new T.DataTexture(data,128,128)
  map.needsUpdate=true;map.magFilter=T.LinearFilter
  const mesh=new T.Mesh(new T.PlaneGeometry(1.84,2.27),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  mesh.rotation.x=-pi/2;mesh.position.y=.005
  return mesh
}

function plant(b,x,y,z,s,pal=0){
  const green=[0x48b869,0x7ac844,0x23ae83,0x9bd743][pal%4]
  b.tube(0x956544,x,y+s*.3,z,s*.071,s*.63,.7,8)
  b.ball(green,x,y+s*.66,z,s*.298,s*.423,s*.28,0,14)
  b.ball(green,x-.17*s,y+s*.57,z+.062*s,s*.19,s*.214,s*.225)
  b.ball(green,x+.196*s,y+s*.6,z-.051*s,s*.167,s*.245,s*.178)
}

function beacon(b){
  const x=0,z=0
  b.ball(0xead8aa,x,-.23,z,2.36,.48,1.37)
  b.ball(0x9acc55,x,-.11,z,2.14,.48,1.28)
  for(let j=0;j<7;j++){
    b.ball(j%2?0x9ab2b3:0x7698a3,x+Math.cos(j*.6)*1.93,-.15,z+Math.sin(j*.6)*1.05,.29,.29,.30)
  }
  const step=.412
  b.tube(ink,x,.35,z,.51,.11)
  for(let j=0;j<4;j++){
    const radius=.42-j*.035
    b.tube(j%2?milk:tomato,x,.4+step*(j+.5),z,radius,step+.002,1-.035/radius,24)
    if(j%2) b.box(ink,x,.4+(j+.5)*step,z+radius-.02,.135,.22,.06,.03)
  }
  b.tube(ink,x,2.075,z,.45,.105);b.tube(milk,x,2.15,z,.391,.06)
  for(let j=0;j<14;j++){
    b.tube(ink,x+Math.cos(j*tau/14)*.401,2.203,z+Math.sin(j*tau/14)*.401,.012,.185,1,6)
  }
  for(let j=0;j<14;j++){
    const tangent=i=>[x+Math.cos(i*tau/14)*.401,2.3,z+Math.sin(i*tau/14)*.401]
    b.bar(ink,tangent(j),tangent(j+1),.019)
  }
  b.tube(0xffce56,x,2.455,z,.25,.34)
  for(let j=0;j<6;j++)b.tube(ink,x+Math.cos(j*pi/3)*.263,2.46,z+Math.sin(j*pi/3)*.26,.024,.34,1,6)
  b.tube(tomato,x,2.63,z,.338,.09)
  b.tube(tomato,x,2.782,z,.347,.24,.13)
  b.ball(gold,x,2.949,z,.067)
  plant(b,.84,.183,.03,.785);plant(b,1.31,.103,.155,1.05,2)
  plant(b,-.86,.24,.036,.554,1)
  b.box(0xffdda2,-1.29,.375,.146,.59,.36,.4)
  for(const s of [-1,1])b.box(tomato,-1.29,.601,.145+.129*s,.701,.071,.34,0,[s*.563,0,0])
  b.box(0x39828a,-1.29,.369,.353,.141,.264,.09)
}

function sailor(col){
  const b=sculpt(),g=new T.Group()
  b.box(col,0,.05,0,.86,.155,.247,.075)
  b.box(milk,0,.119,0,.9,.063,.277,.03)
  b.tube(ink,0,.62,0,.015,1.15)
  b.triangle(0xfffcf4,[-.426,.249,.039],[-.027,.21,.039],[-.027,1.055,.039])
  b.triangle(milk,[.036,.209,.012],[.401,.249,.012],[.036,.856,.012])
  b.triangle(col,[0,1.195,0],[.303,1.149,0],[0,1.064,0])
  b.ball(0x9ffff7,.08,-.01,0,.756,.023,.15)
  b.finish(g)
  return g
}

export function createTitleWorld(){
  let seed=7821
  function rand(){seed=(seed*1664525+1013904223)>>>0; return seed/4294967296}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.07,145)
  scene.background=new T.Color(0x8edbfb)
  scene.fog=new T.FogExp2(0xc9f4ff,.023)
  const sky=new T.Mesh(new T.SphereGeometry(85,36,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      void main(){
        vec3 direction=normalize(ray);
        float h=smoothstep(-.06,.29,direction.y);
        vec3 color=mix(vec3(.64,.929,1.),vec3(.058,.499,.982),sqrt(h));
        color+=max(0.,direction.x)*vec3(.032,.048,.009);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }))
  scene.add(sky)
  const hemi=new T.HemisphereLight(0xfff8ed,0xc3dafa,1.57)
  const key=new T.DirectionalLight(0xffeed3,2.17)
  key.position.set(-4,7,3)
  key.castShadow=true
  key.shadow.autoUpdate=false
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-3.4,right:3.4,top:3.4,bottom:-3.4,near:.3,far:18})
  key.shadow.normalBias=.004;key.shadow.bias=-.0002;key.shadow.radius=2
  const rim=new T.DirectionalLight(0xc8e6ff,1.41)
  rim.position.set(2,4,-4)
  const fill=new T.DirectionalLight(0xfff4de,.78)
  fill.position.set(2,3,5)
  scene.add(hemi,key,rim,fill)

  const clouds=sculpt()
  for(const [x,y,z,s] of [[-6,2.16,-23,1.1],[7.98,3.91,-21,1.05],[1.2,1.63,-24,.64],[-13,4.2,-22,1.11],[-24,1.77,-26,1.29],[-3.68,7.63,-20,1.12],[4,9.96,-30,1.28]]){
    const puff=(dx,dy,w,h)=>clouds.ball(0xf7ffff,x+dx*s,y+dy*s,z,w*s,h*s,s*.62,0,16)
    puff(0,0,2.2,.36);puff(-.35,.51,.91,.91);puff(.66,.28,.68,.756);puff(-1.4,.16,.51,.49)
  }
  const bank=clouds.finish(scene)
  const gulls=sculpt()
  for(const [x,y,z,s] of [[-.34,2.81,-15,.46],[.68,2.62,-16,.32],[.38,3.22,-15,.221]]){
    for(const sign of [-1,1]){
      const wing=[x+sign*s*.47,y+s*.407,z]
      gulls.triangle(0xfffbe8,[x,y,z],wing,[x+sign*s*.402,y+s*.238,z])
      gulls.triangle(0xfffbe8,[x+sign*s*.402,y+s*.238,z],wing,[x+sign*s,y+s*.246,z])
    }
  }
  const flock=gulls.finish(scene,false,true)
  const far=sculpt()
  for(let i=-13;i<=12;i++){
    const x=i*3.7
    const h=1.8+rand()*2.15
    far.ball(0x60a6cf,x,-.97,-32-rand()*4,5.1,h,3.33,0,16)
    far.ball(0x4aacca,x+1,-.89,-22-rand()*4,4.3,h*.61,3.88,0,16)
  }
  for(const [x,y,z,s,c] of [[-7,-.965,-11,1.63,0x38ba95],[-10.72,-.95,-10,2.67,0x6ac182],[7.1,-.982,-12,2.04,0x55bc96],[-14.91,-.6,-9,1.53,0x32bdb0]]){
    far.ball(c,x,y,z,s*1.89,s,s*1.13,0,18)
  }
  far.ball(0xf0cf95,-8.98,-.57,-8.19,4.64,.522,1.56,0,22)
  far.ball(0x9ed658,-8.98,-.456,-8.26,4.44,.561,1.37,0,22)
  for(let i=0;i<8;i++){
    const x=-9.69+i*.555,z=-7.19-i*.07
    const h=.382+.169*Math.sin(i*4)
    far.box(i%2?milk:0xffdfa2,x,h/2-.075,z,.409,h+.164,.376)
    for(const s of [-1,1]){
      far.box(i%3?0xfa7353:0x3baab8,x,h+.082,z+s*.112,.487,.06,.267,0,[s*.53,0,0])
      far.box(0x5c97aa,x+.082*s,h-.078,z+.192,.082,.112,.026)
    }
    if(i%2) plant(far,x+.148,-.127,z+.254,.483,2)
  }
  far.finish(scene)
  const waterY=-.444
  const sea=new T.Mesh(new T.PlaneGeometry(150,83),new T.MeshBasicMaterial({color:0x26bdda}))
  sea.rotation.x=-pi/2;sea.position.set(0,waterY,-39)
  scene.add(sea)
  const water=sculpt()
  for(let j=0;j<684;j++){
    const x=(rand()-.6)*32,z=-2-rand()*21
    water.box([0x6df0f4,0xb3f7f4,0x43d4e7,0x27abda][j%4],x,waterY+.006+rand()*.004,z,.13+.56*rand(),.003,.038+.08*rand())
  }
  const ripples=water.finish(scene,false,true)
  const tower=new T.Group(),island=sculpt()
  beacon(island);island.finish(tower)
  tower.position.set(2.37,waterY,-9.73)
  scene.add(tower)
  const boat=sailor(tomato),distant=sailor(gold)
  boat.position.set(-2,waterY,-8.2)
  distant.scale.setScalar(.72);distant.position.set(-2.13,waterY,-13.78)
  scene.add(boat,distant)
  const land=new T.Group(),b=sculpt()
  land.rotation.y=.255
  land.add(asphalt(rand))
  // A stripe follows the two edges of the gently sloping coastal road.
  b.box(0x9dd552,0,-.103,-1.66,18,.202,1.09)
  b.box(0xa4dd47,0,-.104,2.5,18,.205,2.38)
  for(let k=-17;k<=17;k++){
    const x=k*.51
    b.box(k%3===1||k%3===-1?gold:milk,x,.044,-1.164,.506,.097,.184,.013)
    b.box(k%3===1||k%3===-1?gold:milk,x,.044,1.38,.506,.097,.184,.013)
  }
  for(const z of [-.938,1.201])b.box(milk,0,.001,z,18,.003,.034)
  for(let j=-8;j<=8;j++)b.box(milk,j*.879-.07,.002,.812,.511,.004,.056)
  for(let k=-9;k<11;k++){
    const x=k*.935
    b.box(0xc7d8df,x,.15,-1.475,.091,.33,.111,.016)
    b.box(milk,x,.332,-1.475,.119,.061,.125,.02)
    b.box(0xff9e2e,x,.28,-1.414,.051,.054,.027)
  }
  b.box(0xf2f0de,0,.237,-1.406,18,.072,.053,.022)
  b.box(0xb4cad6,0,.125,-1.42,18,.054,.048,.02)
  for(const [x,h,c] of [[-5,1.76,2],[-4.15,1.06,0],[-3.53,.805,1],[2.143,1.15,1],[2.493,1.784,2],[3.12,1.98,0]])plant(b,x,-.04,-1.816,h,c)
  for(let j=0;j<75;j++){
    const x=(rand()-.65)*10
    if(x<1.4&&x>-3.1)continue
    const h=.109+rand()*.216
    b.ball(j%2?0x7ece33:0x49bc5e,x,.079,-1.735,h,h,h)
  }
  for(let j=0;j<150;j++){
    const x=(rand()-.65)*6,z=j%2?1.46+rand()*.49:-1.294-rand()*.375
    const h=.05+rand()*.043
    const angle=rand()*.76-.38
    if(z>1&&(x<-.98||x>1.57))continue
    b.ball(j%2?0x55ab3c:0x89c43f,x,.024,z,.012,h*.57,.017,[0,0,angle],5)
    if(j%4!==1&&j%4!==0)continue
    b.tube(0x70bd37,x,h*.5,z,.005,h,1,5)
    for(let k=0;k<5;k++){
      const a=k*tau/5
      b.ball(j%5?milk:tomato,x+.023*Math.cos(a),h+.017*Math.sin(a),z-.014*Math.sin(a),.015,.016,.015,0,6)
    }
    b.ball(gold,x,h+.006,z+.011,.018,.017,.015,0,6)
  }
  b.finish(land,true)
  scene.add(land)

  const rig=new T.Group()
  rig.rotation.y=2.361
  rig.add(carShade())
  let car,model,paint
  function setCar(type='sprint',color='#f43e35'){
    if(model===type&&paint===color)return
    if(car)rig.remove(car)
    car=createCar(type,color,true);model=type;paint=color;rig.add(car)
    key.shadow.needsUpdate=true
  }
  scene.add(rig)
  setCar()

  camera.position.set(0,1.016,3.61);camera.lookAt(0,.377,0)
  sky.position.copy(camera.position)
  const distance=camera.position.distanceTo(new T.Vector3(0,.377,0))
  function resize(w,h){
    const ratio=w/h,portrait=ratio<=1
    const width=portrait?Math.max(2.24,ratio*3.22):Math.max(4.1,2.16*ratio)
    camera.fov=2*Math.atan(width/ratio/2/distance)*180/pi
    camera.setViewOffset(w,h,portrait?0:-.18*w,-.056*h,w,h)
    camera.updateProjectionMatrix()
    tower.position.x=portrait?2.037:2.28
    boat.position.x=portrait?-2.63:-2.697
    distant.position.x=portrait?-4.93:-2.734
  }
  function update(t){
    const f=t*.71
    boat.rotation.z=.055*Math.sin(f*2.28);boat.position.y=waterY+.019*Math.sin(f*2.5)
    distant.rotation.z=.061*Math.cos(f*2.86)
    bank.position.x=.54*Math.sin(f*.15)
    flock.position.set(.82*Math.sin(f*.3),.132*Math.sin(f),0)
    ripples.position.set(.126*Math.cos(f*.52),0,.045*Math.sin(f))
  }
  resize(1440,900);update(0)
  return {scene,camera,resize,setCar,update}
}
