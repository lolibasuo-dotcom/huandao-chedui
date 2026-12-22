import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {X,Z,R,DX,cx,slotZ,ring,lap,qx,queueZ} from './sim.js'
const N=Math.PI/2
function factory(){
  const byColor=new Map(),root=new T.Group()
  function add(g,c,x,y,z,r=0){
    g.deleteAttribute('uv')
    g.rotateY(r).translate(x,y,z)
    if(!byColor.has(c))byColor.set(c,[])
    byColor.get(c).push(g.index?g.toNonIndexed():g)
  }
  const bar=(w,h,l,c,x,y,z,r)=>add(new T.BoxGeometry(w,h,l),c,x,y,z,r)
  function plate(w,l,h,d,c,x,y,z,r){
    const a=w/2-d,b=l/2-d,shape=new T.Shape()
    for(let i=0;i<4;i++)shape.absarc(i===0||i===3?a:-a,i<2?b:-b,d,i*N,(i+1)*N)
    shape.closePath()
    const g=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:10})
    add(g.rotateX(-N),c,x,y-h,z,r)
  }
  function finish(name){
    for(const [color,set] of byColor){
      const m=new T.Mesh(mergeGeometries(set),new T.MeshStandardMaterial({color,roughness:.78}))
      m.castShadow=m.receiveShadow=true;root.add(m)
    }
    root.name=name
    return root
  }
  function arrow(x,z,y,rot,c,w=.28){
    for(const n of [-1,1]){
      const dx=Math.cos(rot)*w*.42*n,dz=-Math.sin(rot)*w*.42*n
      bar(w*1.18,.014,w*.33,c,x+dx,y,z+dz,rot+n*.64)
    }
  }
  return {bar,plate,finish,arrow}
}
export function buildRoad(){
  const {bar,plate,finish,arrow}=factory()
  const asphalt=0x37475c, border=0xfff5dc
  plate(11.64,12.56,.19,2.71,0x344151,0,0,0)
  plate(11.56,12.48,.084,2.67,asphalt,0,.015,0)
  plate(8.13,9.05,.05,.97,0x99adbf,0,.03,0)
  plate(8.03,8.95,.03,.92,0x687e94,0,.04,0)
  const segments=104, length=lap/segments
  for(let i=0;i<segments;i++){
    const s=i*length,[x,z,r]=ring(s)
    const outside=ring(s-length/2),inside=ring(s+length/2)
    const angle=Math.atan2(Math.sin(inside[2]-outside[2]),Math.cos(inside[2]-outside[2]))
    if(Math.abs(x)>1.22||z<0){
      const c=i%8<3?0xffb632:border
      bar(.17,.16,length+.023+.92*angle,c,x+.85*Math.cos(r),.08,z-.85*Math.sin(r),r)
    }
    if((Math.abs(x)>3.63||Math.abs(z)<3.8)&&Math.abs(z)<4.95){
      bar(.124,.19,length+.012-.76*angle,border,x-.83*Math.cos(r),.108,z+.83*Math.sin(r),r)
    }
    if(i%13===3){
      for(let b=0;b<2;b++)arrow(x+Math.sin(r)*b*.31,z+Math.cos(r)*b*.31,.036,r+Math.PI,0xffd471,.34)
    }else if(i%13!==2&&i%13!==4&&i%2===0&& (Math.abs(x)>1.25||z<0))
      bar(.075,.008,.34,0xabb6c2,x,.03,z,r)
  }
  for(let i=0;i<5;i++){
    const x=cx(i)
    plate(DX-.075,8.36,.021,.22,i%2?0x506478:0x54687f,x,.055,0)
    for(let j=0;j<5;j++){
      const z=slotZ(j)
      for(let n of [-1,1]){
        bar(.051,.01,.42,0x8da1b4,x+.626*n,.064,z-.36)
        bar(.051,.01,.42,0x8da1b4,x+.626*n,.064,z+.36)
      }
    }
    arrow(x,-4.25,.07,0,0xe9f5f6,.215)
    arrow(x,4.24,.07,0,0xa8bed0,.19)
  }
  bar(6.58,.07,35,0x7791a2,0,-.051,23.52)
  plate(6.38,34.6,.04,.42,0xafc3ce,0,-.008,23.42)
  plate(2.62,1.46,.06,.15,asphalt,0,.007,6.25)
  for(let i=0;i<3;i++){
    let x=qx(i)
    plate(1.95,33,.052,.32,0x506579,x,.012,23.57)
    for(let j=0;j<16;j++)bar(1.82,.015,.055,0x8c9fb2,x,.024,queueZ(j)+.88)
    bar(1.77,.015,.075,0xffebbb,x,.024,7.27)
    for(let j=0;j<2;j++)arrow(x,6.58+j*.265,.038,Math.PI,0xffdf76,.325)
  }
  for(let n of [-1,1]){
    for(let j=0;j<30;j++){
      bar(.15,.2,1.07,j%2?0xffbb2b:border,n*3.2,.071,6.93+1.08*j)
    }
    for(let j=0;j<5;j++)bar(.16,.15,.354,j%2?0xffbb2b:border,n*(1.48+.356*j),.09,6.175,N)
    for (let h=0;h<2;h++) {
      const x=n*(1.28+.08*h)
      plate(.19,.19,.5,.05,0x344660,x,.5,6.09+.2*h)
      plate(.2,.2,.12,.04,0xffce41,x,.43,6.09+.2*h)
    }
  }
  return finish('Circuit')
}
export function buildLift(i){
  const {bar,plate,finish}=factory(),x=cx(i)
  plate(1.5,8.55,.021,.13,0xbbcfdf,x,.076,0)
  for(let j=-15;j<=15;j++)bar(1.22,.01,.021,0x96a7b8,x,.09,j*.25)
  for(const n of [-1,1]){
    bar(.105,.05,8.61,0x262f40,x+n*.703,.1,0)
    for(let j=-12;j<=12;j++)bar(.108,.03,.17,0xffcd32,x+n*.703,.126,j*.34)
    bar(.7,.1,.2,0x465366,x,.145,n*4.17)
    bar(.44,.06,.18,0xffd34e,x,.201,n*4.17)
  }
  return finish('Elevator-'+(i+1))
}
export function buildStand(){
  const {plate,bar,finish}=factory()
  for(const [size,y,c] of [[6.3,.19,0x253849],[6.17,.31,0xffad23],[6,.51,0xf4f1dc],[5.65,.526,0xadc4cd],[5.6,.539,0xd2e1e2]])
    plate(size,size,.17,size/2-.001,c,0,y,0)
  for(let i=0;i<44;i++){
    let a=i*2*Math.PI/44
    bar(.049,.014,i%11?.127:.226,i%11?0x97aeb9:0xffb11f,Math.sin(a)*2.635,.548,Math.cos(a)*2.635,a)
  }
  return finish('Turntable')
}
