import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function createLandscape(theme='park') {
  const stage=studio(21837);
  if(theme==='harbor') harbor(stage);
  else park(stage);
  return stage.finish(theme);
}

function harbor(S) {
  const {random,box,ball,cylinder,tube,ring,shadow,triangle,quad,patch,flower,shrub,lamp,cone,bench,umbrella}=S;
  const foam=0xbbf3ef, stone=0xd9997c, sand=0xffd2a1;
  box(0x3cbbdc,0,sea-.2,0,110,.4,110);
  for(let i=0;i<155;i++) {
    const x=17+(random()-.5)*57,z=(random()-.5)*36;
    patch(i%2?0x3eb3d8:0x42bfd9,i%2?-x:x,z,.73+random()*2.77,.23+random()*1.271,sea+.001+i*.00003,.17- .39*random());
  }
  function shore(c,w,d,stem,y,z) {
    // A flat cap and a vertical skirt make a single continuous quay.
    const points=[];
    function turn(x,z,r,from) {
      for(let i=0;i<8;i++) {
        const t=(from+i/7)*Math.PI/2;
        points.push(new THREE.Vector2(x+Math.cos(t)*r,z+Math.sin(t)*r));
      }
    }
    turn(w-.996,z-d+.996,.996,-1);
    turn(w-.996,z+d-.996,.996,0);
    points.push(new THREE.Vector2(stem+.41,z+d),new THREE.Vector2(stem,z+d+.41),
      new THREE.Vector2(stem,51),new THREE.Vector2(-stem,51),
      new THREE.Vector2(-stem,z+d+.41),new THREE.Vector2(-stem-.41,z+d));
    turn(.996-w,z+d-.996,.996,1);
    turn(.996-w,z-d+.996,.996,2);
    const top=points.map(v=>[v.x,y,v.y]);
    for(const [a,b,c0] of THREE.ShapeUtils.triangulateShape(points,[])) triangle(c,top[a],top[c0],top[b]);
    for(let i=0;i<top.length;i++){
      const a=top[i], b=top[(i+1)%top.length];
      quad(c,a,b,[b[0],sea-.03,b[2]],[a[0],sea-.03,a[2]]);
    }
  }
  shore(0x57cfdb,9.962,9.116,6.079,sea+.008,.36);
  shore(0x87e2dc,9.513,8.726,5.7,sea+.012,.36);
  shore(0xaf776c,9.273,8.45,5.508,-.147,.36);
  shore(0xffe2ba,9.344,8.52,5.581,-.084,.36);
  shore(0xebaf8c,9.108,8.293,5.365,ground-.011,.36);
  shore(sand,9.041,8.225,5.298,ground,.36);
  // Warm paving bands follow the edge of the seawall.
  for(const s of [-1,1]) {
    for(let j=0;j<17;j++)
      box(j%2?0xeeaf83:0xe9a780,s*8.803,ground+.004,-6.56+j*.86,.367,.011,.826);
    for(let j=0;j<18;j++)
      box(j%2?0xf5b889:0xeeb085,s*5.051,ground+.004,9.43+j*.843,.367,.011,.812);
    for(let j=0;j<8;j++) {
      const x=6.442+random()*1.927,z=-6.15+j*1.58;
      for(let i=0;i<3;i++)
        box(j%2?0xf7bf91:0xffe2b3,s*(x+(i%2)*.298),ground+.002,z+i*.155,.461,.008,.123);
    }
  }
  for(let i=-9;i<=9;i++){
    box(i%2?0xeaab84:0xf4b88f,i*.846,ground+.003,-7.632,.819,.009,.327);
  }
  // Sun flecks, small wave crests and wakes are mesh details, with no bitmaps.
  function ripple(x,z,r=.6,angle=0,c=foam) {
    box(c,x,sea+.018,z,r,.008,.048*r,angle);
    box(c,x+r*.226,sea+.018,z+r*.133,r*.587,.008,.046*r,angle);
  }
  for(let i=0;i<432;i++) {
    const x=(random()-.5)*71,z=(random()-.5)*31;
    if((Math.abs(x)<10.1 && z<9.293 && z>-8.613) || (z>9.293 && Math.abs(x)<6.398)) continue;
    ripple(x,z,.272+random()*.693,random()*.392-.177,[0x89dce8,0x8ee4e3,0xbff3ef][i%3]);
  }
  function post(x,z,h=.344) {
    shadow(x,z,.354,.354,ground+.009);
    cylinder(navy,x,ground+h*.423,z,.116,h*.842,1,10);
    cylinder(sun,x,ground+h*.918,z,.13,h*.163,1,10);
    cylinder(coal,x,ground+h,z,.14,.054,1,10);
  }
  function rope(p,q,y) {
    const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q);
    const point=t=>{
      const pos=a.clone().lerp(b,t);
      pos.y-=Math.sin(Math.PI*t)*y;
      return pos.toArray();
    };
    for(let j=0;j<5;j++) tube(0xffebca,point(j*.2),point((j+1)*.2),.027,5);
  }
  function rail(x,z,dx,dz,n,h=.513) {
    for(let j=0;j<=n;j++) {
      const px=x+j*dx,pz=z+j*dz;
      post(px,pz,h);
      if(j>0) rope([px-dx,h-.123,pz-dz],[px,h-.123,pz],.149);
    }
  }
  function palm(x,z,k=1) {
    shadow(x,z,k*1.21,k*1.12,ground+.004,.25);
    cylinder(0xcc8064,x,.097,z,.596*k,.319,1.11,12);
    cylinder(0xffebc5,x,.233,z,.687*k,.115,1,12);
    cylinder(0x785446,x,.303,z,.589*k,.043,1,12);
    const drift=(random()-.5)*.364,xx=x+drift*k;
    tube(0x996040,[x,.289,z],[xx,1.845*k,z],.149*k,9,.607);
    for(let i=0;i<5;i++) {
      const f=i*.182+.061;
      cylinder(0xc68653,x+drift*k*f,.289+f*(1.845*k-.289),z,k*(.153-.059*f),.082,1.128,9);
    }
    for(let i=0;i<8;i++) {
      const a=i*tau/8+.297+(random()-.5)*.29,r=(i%2?.967:1.087)*k;
      const point=(t,w,h)=>[xx+Math.cos(a)*r*t-Math.sin(a)*w*r,1.834*k+h*r,z+Math.sin(a)*r*t+Math.cos(a)*w*r];
      const col=i%2?0x299e76:0x6ac860,col2=i%2?0x49b26c:0x96db5e;
      const h=i%2?.472:.232;
      const tip=point(1,.083,h-.675);
      const start=point(0,0,0),l=point(.467,-.246,h-.094),r0=point(.467,.206,h-.091),ridge=point(.455,0,h);
      const left=point(.827,-.154,h-.278),right=point(.827,.171,h-.277),middle=point(.833,.015,h-.204);
      triangle(col,start,ridge,l); triangle(col2,start,r0,ridge);
      quad(col,ridge,middle,left,l); quad(col2,r0,right,middle,ridge);
      triangle(col,middle,tip,left); triangle(col2,right,tip,middle);
    }
    for(let j=0;j<3;j++)
      ball(0xca8540,xx+Math.cos(j*tau/3)*.123,1.811*k,z+Math.sin(j*tau/3)*.127,.127,.132,.127,true);
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      ball(0x6bb754,x+.308*k*Math.sin(a),.344,z+.308*k*Math.cos(a),.236*k,.166*k,.243*k,true);
    }
  }
  function buoy(x,z,k=1) {
    patch(0x8be2e8,x,z,.456*k,.354*k,sea+.024);
    shadow(x,z,.434*k,.355*k,sea+.025,.4);
    cylinder(cherry,x,sea+.123*k,z,.229*k,.345*k,.323,10);
    cylinder(ivory,x,sea+.152*k,z,.181*k,.118*k,.676,10);
    ball(sun,x,sea+.353*k,z,.075*k,.076*k,.075*k,true);
  }
  function cargo(x,z,y=ground,r=.71) {
    shadow(x,z,.872*r,.841*r,ground+.004);
    box(0xc87545,x,y+.5*r,z,.98*r,r,r,0,0,0,true);
    for(const dx of [-.367,.367]) {
      box(honey,x+dx*r,y+.5*r,z,.142*r,1.07*r,1.038*r);
      box(0xf5ba74,x,y+.5*r,z+dx*r,1.04*r,1.044*r,.142*r);
    }
    box(0xf5ba74,x,y+r+.012,z,.784*r,.039,.121*r,.784);
  }
  for(const s of [-1,1]) {
    rail(s*5.342,9.416,0,1.483,5);
    rail(s*8.928,s<0?-6.882:.113,0,1.724,4);
    rail(s*8.928,s<0?3.522:-6.652,0,1.525,2);
    rail(s*.792,-7.718,s*1.733,0,4);
    palm(s*7.534,-5.033,1.108);
    palm(s*7.49,.612,1.023);
    palm(s*5.429,7.938,.819);
    lamp(s*6.503,4.331,.973);
    lamp(s*6.54,-2.029,.966);
    lamp(s*4.283,11.197,1.097);
    bench(s*6.844,2.955,s*1.571);
    bench(s*3.778,-6.982,0);
    cone(s*3.765,7.044,.974);
    cone(s*3.78,7.694,.744);
    cargo(s*4.482,9.598,ground,.706);
    cargo(s*4.032,8.876,ground,.539);
    ring(cherry,s*4.482,.73,9.598,.277,.091,20);
    for(let n=0;n<4;n++){
      const a=n*tau/4;
      box(ivory,s*4.482+Math.sin(a)*.27,.749,9.598+Math.cos(a)*.27,.11,.149,.197,a);
    }
    shrub(s*6.821,6.637,.864);
    flower(s*6.296,6.779,0xff6f73,.898);
    buoy(s*6.946,10.379,.846);
    buoy(s*8.393,11.133,1.022);
    buoy(s*10.039,11.741,.96);
  }
  cargo(-7.29,-3.18);
  cargo(-8.056,-3.087);
  cargo(-7.416,-3.17,.707,.53);
  umbrella(7.651,5.472,1.83,.981,cherry);
  umbrella(-7.633,-1.215,1.798,.856,0x46bcbc);
  for(const [x,z] of [[7.651,5.472],[-7.633,-1.215]]) {
    cylinder(oak,x,.267,z,.114,.543);
    cylinder(honey,x,.517,z,.657,.1,1,12);
    for(const dx of [-.817,.817]) cylinder(0xf49b6b,x+dx,.137,z,.209,.373,1,10);
  }
  function jetty(sign,z,n) {
    const w=n*.391;
    for(const s of [-1,1]) box(0x8b4d39,sign*(9.054+.5*w),-.201,z+s*.654,w,.217,.196);
    for(let i=0;i<n;i++){
      const x=sign*(9.264+.391*i);
      box([0xeca766,0xde925d,0xeeb374,0xe7a169][i%4],x,-.092,z,.367,.135,1.874);
      for(const s of [-1,1]) {
        if(i%5===0 || i===n-1) {
          cylinder(oak,x,-.102,z+s*.858,.139,.735,1,10);
          cylinder(ivory,x,.203,z+s*.858,.147,.151,1,10);
          cylinder(0xc27750,x,.288,z+s*.858,.109,.033,1,10);
        } else {
          cylinder(oak,x,-.018,z+s*.733,.031,.026,1,6);
        }
      }
    }
    cargo(sign*(9.742+w*.37),z+.107,-.029,.627);
    cargo(sign*(10.431+w*.37),z-.092,-.026,.577);
  }
  jetty(-1,1.865,16);
  jetty(1,-2.014,14);
  function sailboat(x,z,s,angle,c) {
    // Local x points to the bow. Each sail has a raised ridge and a coloured tip.
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const p=(dx,dy,dz)=>[x+s*(dx*cos+dz*sin),sea+dy*s,z+s*(-dx*sin+dz*cos)];
    const hull=[[-1.125,-.302],[-.524,-.48],[.562,-.417],[1.274,0],[.562,.417],[-.524,.48],[-1.125,.302]];
    function boatLayer(y0,y1,r0,r1,side,top) {
      for(let j=0;j<hull.length;j++) {
        const [ax,az]=hull[j],[bx,bz]=hull[(j+1)%hull.length];
        const a=p(ax*r0,y0,az*r0),b=p(bx*r0,y0,bz*r0);
        const d=p(bx*r1,y1,bz*r1),e=p(ax*r1,y1,az*r1);
        quad(side,a,e,d,b);
        triangle(top,p(0,y1,0),d,e);
      }
    }
    shadow(x,z,1.7*s,1.175*s,sea+.021,.263);
    for(const side of [-1,1]) {
      tube(foam,p(-1.621,.024,.697*side),p(-.301,.024,.551*side),.032,5);
      tube(foam,p(-.269,.024,.538*side),p(.574,.024,.477*side),.029,5);
      tube(foam,p(.6,.024,.467*side),p(1.12,.024,.051*side),.027,5);
    }
    boatLayer(-.012,.311,.776,1,c,ivory);
    boatLayer(.312,.381,1,1.03,ivory,ivory);
    boatLayer(.385,.402,.852,.856,oak,honey);
    box(navy,...p(-.612,.408,0),s*.447,s*.061,s*.502,angle);
    tube(coal,p(.119,.398,0),p(.119,2.412,0),.034*s,8);
    tube(0xc98147,p(-1.121,.69,.357),p(.119,.701,0),.034*s,7);
    // A slight twist produces a full silhouette from the overhead game camera.
    function cloth(a,b,d,c0) {
      triangle(c0,a,b,d);triangle(c0,a,d,b);
    }
    for(const side of [-1,1]) {
      const tip=p(.124,side<0?2.271:1.991,0);
      const baseA=p(.119,.672,0),baseB=p(side<0?-1.121:1.133,.682,side<0?.357:.192);
      const ridge=p(side<0?-.615:.763,.694,side<0?.571:.462);
      const lerp=(v,t)=>v.map((x,i)=>x+(tip[i]-x)*t);
      for(const [a,b] of [[baseA,ridge],[ridge,baseB]]) {
        for(const [f,g,col] of [[0,.119,c],[.119,.252,ivory],[.252,.347,c],[.347,1,side<0?ivory:0xffe9c8]]) {
          cloth(lerp(a,f),lerp(a,g),lerp(b,f),col);
          if(g<1) cloth(lerp(a,g),lerp(b,g),lerp(b,f),col);
        }
      }
    }
    cloth(p(.113,2.421,0),p(-.375,2.31,-.093),p(.113,2.181,0),c);
  }
  for(const data of [
    [-13.171,-2.392,1.538,.357,cherry],
    [-11.593,6.172,1.163,-.489,sun],
    [-16.372,9.656,1.283,.633,0x407ace],
    [14.141,-5.438,1.327,-.225,sun],
    [9.052,12.453,1.137,.532,cherry],
    [2.864,-10.947,1.13,.448,0x407ace],
    [-5.605,-10.422,1.053,-.371,sun],
    [20.563,2.051,1.527,.17,cherry],
    [-23.8,-7.76,1.832,.475,0x3863ce],
    [28.41,-7.32,1.825,.711,sun]
  ]) sailboat(...data);
  for(const p of [[-11,-5.764],[-15.1,-6.294],[-16.49,4.072],[11.412,-4.217],[10.571,2.518],[10.471,7.891],[-13.011,8.296],[-2.065,-9.382],[5.542,-9.07]]) buoy(...p);
  // Small lighthouse on a low outcrop, visible behind the eastern edge of the quay.
  {
    const x=14.147,z=5.292;
    patch(0x77dfda,x,z,3.186,2.915,sea+.022,.248,24);
    cylinder(0x797383,x,-.253,z,2.394,.619,.84,14);
    cylinder(0xfbd497,x,.084,z,2.183,.171,.946,18);
    for(let i=0;i<16;i++) {
      const a=i*tau/16,r=2.24+random()*.332;
      const size=.367+.501*random();
      ball([0x77758b,0x9891a1,0xb7a298][i%3],x+Math.cos(a)*r,-.293,z+Math.sin(a)*r,size,size*.873,size*.865,true,a);
    }
    shadow(x,z,1.94,1.921,.172,.337);
    for(const [dx,dz] of [[1.32,-.814],[1.43,.615],[-1.414,.288]]) shrub(x+dx,z+dz,.767,0x62b673,.17);
    cylinder(coal,x,.336,z,1.172,.319,.947,22);
    for(let i=0;i<4;i++) {
      const r=.974-.089*i;
      cylinder(i%2?ivory:cherry,x,.864+.774*i,z,r,.775,(r-.089)/r,24);
    }
    box(navy,x,.844,z+.903,.491,.801,.13,0,0,0,true);
    box(honey,x,.845,z+.974,.392,.711,.046);
    for(let k=0;k<8;k++) {
      const a=k*tau/8+.2;
      box(0x455c71,x+Math.sin(a)*.758,2.222,z+Math.cos(a)*.758,.273,.417,.071,a);
      box(0x76cbdc,x+Math.sin(a)*.795,2.222,z+Math.cos(a)*.795,.182,.31,.018,a);
    }
    cylinder(0x315067,x,3.622,z,.794,.289,1.487,24);
    cylinder(0xfff0c9,x,3.764,z,1.187,.12,1,24);
    for(let i=0;i<14;i++) {
      const a=i*tau/14;
      cylinder(coal,x+Math.cos(a)*1.082,4.046,z+Math.sin(a)*1.082,.032,.471,1,6);
    }
    ring(coal,x,4.268,z,1.082,.043,28);
    cylinder(0xffca57,x,4.346,z,.627,1.02,1,14);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      cylinder(navy,x+Math.cos(a)*.629,4.315,z+Math.sin(a)*.629,.047,1.048,1,7);
    }
    cylinder(0x94413c,x,4.848,z,.926,.121,1,14);
    for(let i=0;i<14;i++) {
      const v=j=>[x+.923*Math.sin(j*tau/14),4.902,z+.923*Math.cos(j*tau/14)];
      triangle(i%2?0xda503c:cherry,[x,5.784,z],v(i),v(i+1));
    }
    ball(sun,x,5.831,z,.136,.148,.136);
  }
}

// Small untextured scenery meshes are baked into coloured triangle batches. Keeping
// the two outer strips separate lets a narrow portrait camera cull most scenery.
const ground = -.06, sea = -.43, tau = Math.PI * 2;
const ivory = 0xfff3d6, coal = 0x335061, oak = 0xb96b41, honey = 0xe9a45d;
const cherry = 0xee624e, sun = 0xffc440, navy = 0x344965;
const templates = new Map(), palette = new Map();
function tint(hex) {
  if (!palette.has(hex)) palette.set(hex,new THREE.Color(hex));
  return palette.get(hex);
}
function primitive(key,create) {
  if(!templates.has(key)) templates.set(key, create());
  return templates.get(key);
}
function newBatch() {
  return {position:[],normal:[],color:[],index:[]};
}
function bake(batch,ao=false) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(batch.position,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(batch.normal,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(batch.color,ao?4:3));
  g.setIndex(batch.index);
  g.computeBoundingSphere();
  return g;
}
function studio(seed) {
  function random() {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  const zones={base:newBatch(),center:newBatch(),left:newBatch(),right:newBatch(),ao:newBatch()};
  const area=x=>x<-7.7?zones.left:x>7.7?zones.right:zones.center;
  const point=new THREE.Vector3(),normal=new THREE.Vector3();
  const matrix=new THREE.Matrix4(),nm=new THREE.Matrix3();
  const q=new THREE.Quaternion(), rot=new THREE.Euler(), size=new THREE.Vector3();
  const axis=new THREE.Vector3(0,1,0);
  // Place a copy of a template directly into the batch. Scale is baked into
  // vertices, including correct inverse-transpose normals for squash and stretch.
  function stamp(g,c,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,shade=0,batch=area(x)) {
    if(ry?.isQuaternion) q.copy(ry);
    else q.setFromEuler(rot.set(rx,ry,rz,'YXZ'));
    matrix.compose(point.set(x,y,z),q,size.set(sx,sy,sz));
    nm.getNormalMatrix(matrix);
    const start=batch.position.length/3;
    const {position:p,normal:n}=g.attributes, rgb=tint(c);
    for(let i=0;i<p.count;i++) {
      point.fromBufferAttribute(p,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(n,i).applyNormalMatrix(nm);
      const f=1-shade*(.5-p.getY(i)*.5);
      batch.position.push(point.x,point.y,point.z);
      batch.normal.push(normal.x,normal.y,normal.z);
      batch.color.push(rgb.r*f,rgb.g*f,rgb.b*f);
    }
    if(g.index) for(const i of g.index.array) batch.index.push(start+i);
    else for(let i=0;i<p.count;i++) batch.index.push(start+i);
  }
  const cube=primitive('box',()=>new THREE.BoxGeometry());
  const soft=primitive('soft',()=>{
    const g=new RoundedBoxGeometry(1,1,1,1,.17);
    g.deleteAttribute('uv');
    return mergeVertices(g);
  });
  const low=primitive('low',()=>new THREE.IcosahedronGeometry(1,0));
  const leaf=primitive('leaf',()=>{
    const g = new THREE.IcosahedronGeometry(1,1);
    g.deleteAttribute('uv');
    // A smooth normal field keeps each crown under 50 unique vertices.
    g.setAttribute('normal',g.attributes.position.clone());
    return mergeVertices(g);
  });
  function box(c,x,y,z,w,h,d,ry=0,rx=0,rz=0,smooth=false) {
    stamp(smooth?soft:cube,c,x,y,z,w,h,d,ry,rx,rz,0,Math.max(w,d)>8?zones.base:area(x));
  }
  function ball(c,x,y,z,rx,ry=rx,rz=rx,coarse=false,angle=0) {
    stamp(coarse?low:leaf,c,x,y,z,rx,ry,rz,angle,0,0,.27);
  }
  function cylinder(c,x,y,z,r,h,ratio=1,n=12,rotation=0) {
    const shape=primitive('c'+ratio+'_'+n,()=>{
      const g=new THREE.CylinderGeometry(ratio,1,1,n);
      g.deleteAttribute('uv');
      return mergeVertices(g);
    });
    stamp(shape,c,x,y,z,r,h,r,rotation,0,0,.12);
  }
  function tube(c,from,to,r,n=7,ratio=1) {
    const p=new THREE.Vector3(...from), dir=new THREE.Vector3(...to).sub(p);
    p.addScaledVector(dir,.5);
    const h=dir.length();
    cylinder(c,p.x,p.y,p.z,r,h,ratio,n,new THREE.Quaternion().setFromUnitVectors(axis,dir.normalize()));
  }
  function ring(c,x,y,z,r,d,n=24,rx=Math.PI/2,ry=0) {
    const torus=primitive('r'+n+'_'+d/r,()=>new THREE.TorusGeometry(1,d/r,6,n));
    stamp(torus,c,x,y,z,r,r,r,ry,rx);
  }
  function shadow(x,z,w,d=w,y=ground,opacity=.22) {
    const b=zones.ao,start=b.position.length/3,n=12;
    b.position.push(x,y+.007,z);
    b.normal.push(0,1,0); b.color.push(.018,.04,.062,opacity);
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      b.position.push(x+w*Math.cos(a),y+.007,z+d*Math.sin(a));
      b.normal.push(0,1,0); b.color.push(.018,.04,.062,0);
      b.index.push(start,start+1+(i+1)%n,start+1+i);
    }
  }
  function triangle(c,a,b,d,batch=area(a[0])) {
    const i=batch.position.length/3,c0=tint(c);
    const v=new THREE.Vector3(...b).sub(point.set(...a)).cross(normal.set(...d).sub(point)).normalize();
    batch.position.push(...a,...b,...d);
    for(let j=0;j<3;j++) {
      batch.normal.push(v.x,v.y,v.z);
      batch.color.push(c0.r,c0.g,c0.b);
    }
    batch.index.push(i,i+1,i+2);
  }
  function quad(c,a,b,d,e,batch=area(a[0])){
    triangle(c,a,b,d,batch);
    triangle(c,a,d,e,batch);
  }
  function patch(c,x,z,w,d,y=ground+.002,angle=0,n=12) {
    const g=primitive('oval'+n,()=>new THREE.CircleGeometry(1,n).rotateX(-Math.PI/2));
    stamp(g,c,x,y,z,w,1,d,angle,0,0,0,zones.base);
  }
  function path(c,route,width,y) {
    const curve=new THREE.CatmullRomCurve3(route.map(([x,z])=>new THREE.Vector3(x,y,z)));
    const steps=route.length*7;
    let last;
    for(let i=0;i<=steps;i++) {
      const v=curve.getPoint(i/steps),t=curve.getTangent(i/steps);
      const p=[v.x-t.z*width/2,y,v.z+t.x*width/2],q=[v.x+t.z*width/2,y,v.z-t.x*width/2];
      if(i) quad(c,last[0],p,q,last[1],zones.base);
      last=[p,q];
    }
  }
  function flower(x,z,c,scale=1,y=ground) {
    const r=.074*scale;
    for(let n=0;n<5;n++) {
      const a=n*tau/5;
      ball(c,x+r*Math.cos(a),y+r,z+r*Math.sin(a),r*.82,r*.53,r*.82,true);
    }
    ball(0xffbf3f,x,y+1.56*r,z,r*.87,r*.78,r*.87,true);
  }
  function shrub(x,z,r=1,c=0x59b563,y=ground) {
    shadow(x,z,.83*r,.52*r,y,.32);
    ball(c,x,y+.24*r,z,.44*r,.385*r,.36*r);
    ball(c,x+.29*r,y+.17*r,z+.07*r,.289*r,.29*r,.3*r,true);
    ball(c,x-.282*r,y+.135*r,z+.05*r,.27*r,.265*r,.24*r,true);
  }
  function lamp(x,z,r=1,y=ground) {
    shadow(x,z,.34*r,.25*r,y,.45);
    cylinder(coal,x,y+.15*r,z,.143*r,.3*r,.72);
    cylinder(coal,x,y+.728*r,z,.045*r,1.06*r);
    cylinder(honey,x,y+1.235*r,z,.085*r,.1*r,1.15);
    ball(0xffeea3,x,y+1.431*r,z,.188*r,.216*r,.188*r);
    cylinder(coal,x,y+1.607*r,z,.188*r,.128*r,.13,8);
    ball(honey,x,y+1.693*r,z,.052*r,.052*r,.052*r,true);
  }
  function cone(x,z,scale=1) {
    shadow(x,z,.34,.27);
    box(0x804b3a,x,-.029,z,.354*scale,.068,.354*scale,.19,0,0,true);
    cylinder(0xff6f34,x,.179*scale,z,.151*scale,.383*scale,.2,10);
    cylinder(ivory,x,.205*scale,z,.102*scale,.091*scale,.705,10);
  }
  function bench(x,z,angle=0,y=ground) {
    const cos=Math.cos(angle),sin=Math.sin(angle);
    function part(c,dx,h,dz,w,hh,d,rx=0) {
      box(c,x+dx*cos+dz*sin,y+h,z-dx*sin+dz*cos,w,hh,d,angle,rx);
    }
    shadow(x,z,.98*Math.abs(cos)+.48*Math.abs(sin),.98*Math.abs(sin)+.48*Math.abs(cos),y,.32);
    for(let i=-1;i<=1;i++) part(i?honey:0xd0894f,0,.287,i*.154,1.408,.082,.138);
    for(const s of [-1,1]) {
      part(coal,s*.529,.146,.124,.084,.279,.089);
      part(coal,s*.529,.351,-.224,.084,.717,.089,-.14);
      part(coal,s*.529,.229,0,.084,.103,.437);
    }
    part(honey,0,.495,-.195,1.412,.137,.062,-.14);
    part(0xe29753,0,.661,-.215,1.412,.137,.062,-.14);
  }
  function umbrella(x,z,h,r,c,y=ground) {
    shadow(x,z,r*1.14,r*1.05,y,.27);
    cylinder(oak,x,y+h/2,z,.049,h,1,8);
    for(let i=0;i<10;i++) {
      const v=t=>[x+Math.cos(t*tau/10)*r,y+h-r*.39,z+Math.sin(t*tau/10)*r];
      const a=v(i), b=v(i+1),color=i%2===0?ivory:c;
      triangle(color,[x,y+h,z],b,a);
      quad(color,a,b,[b[0],b[1]-.077,b[2]],[a[0],a[1]-.077,a[2]]);
    }
    ball(honey,x,y+h+.014,z,.065,.062,.065,true);
  }
  function finish(name) {
    const group=new THREE.Group();
    group.name=name;
    const satin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82});
    // The palm leaves, fabric awnings, and lantern roofs are thin shells.
    satin.shadowSide=THREE.DoubleSide;
    const shade=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
    for(const [key,batch] of Object.entries(zones)) {
      if(!batch.index.length) continue;
      const mesh=new THREE.Mesh(bake(batch,key==='ao'),key==='ao'?shade:satin);
      mesh.name=name+'-'+key;
      mesh.castShadow=key!=='ao' && key!=='base';
      mesh.receiveShadow=key!=='ao';
      group.add(mesh);
    }
    return group;
  }
  return {random,box,ball,cylinder,tube,ring,shadow,triangle,quad,patch,path,flower,shrub,lamp,cone,bench,umbrella,finish};
}

function park(S) {
  const {random,box,ball,cylinder,tube,ring,shadow,triangle,patch,path,flower,shrub,lamp,cone,bench,umbrella}=S;
  const grass=0x91d985;
  box(grass,0,ground-.14,0,110,.28,110);
  // The lawns stay close in value. Colour is concentrated on the crowns and roofs.
  for(let i=0;i<195;i++) {
    const x=(random()-.5)*60,z=(random()-.5)*30;
    const palette=[0x9cdd84,0x86d37e,0x8bd683];
    patch(palette[i%3],x,z,.5+random()*1.94,.38+random()*.86,ground+.0008+i*.000014,random()*.77);
  }
  const paths=[
    [[-39,-7],[-19,-7.6],[-11,-7.96],[0,-7.89],[11,-8.1],[20,-6.6],[41,-9]],
    [[-12,-29],[-10,-8.3],[-8.5,-3.1],[-9.85,1.7],[-8.8,5.96],[-7.1,9.8],[-6.6,15],[-10,29]],
    [[8.5,-30],[10,-9.5],[9.25,-5.72],[8.67,-1.08],[10.55,4.5],[9.61,8.85],[7.5,11.5],[8,27]],
    [[-45,6],[-21,5.3],[-15.1,4.93],[-11,5.12],[-8.52,6.21]],
    [[9.09,1.65],[12.44,1],[17.31,1.4],[25,-1],[44,1.6]]
  ];
  for(const route of paths) path(0xc1a879,route,1.478,ground+.005);
  for(const route of paths) path(0xffedc4,route,1.39,ground+.008);
  for(const route of paths) path(0xf1ce9a,route,1.21,ground+.01);
  const leaves=[
    [0x399e68,0x61bf53,0x83d44b],
    [0x86b737,0xb1d638,0xc7e854],
    [0x218d74,0x3eb57b,0x79ce77],
    [0xd67848,0xf69855,0xffba64],
    [0xcf596b,0xf3817d,0xffaf96]
  ];
  function tree(x,z,r=1,t=0) {
    const [deep,mid,light]=leaves[t];
    shadow(x,z,1.38*r,1.13*r,ground+.003,.31);
    shadow(x,z,.44*r,.37*r,ground+.003,.29);
    cylinder(0x895438,x,ground+.526*r,z,.167*r,1.096*r,.62,8);
    if(t===2) {
      for(let k=0;k<3;k++) {
        cylinder([deep,mid,light][k],x,ground+(.977+.416*k)*r,z,(.746-k*.13)*r,.892*r,k===2?.025:.215,9,.34*k);
      }
      return;
    }
    const dir=random()>.5?1:-1;
    tube(oak,[x,.483*r,z],[x+r*.374*dir,1.087*r,z],.082*r,6);
    ball(deep,x,ground+1.056*r,z,.709*r,.596*r,.689*r);
    ball(mid,x,ground+1.456*r,z,.799*r,.826*r,.782*r);
    ball(mid,x+dir*r*.414,ground+1.222*r,z+r*.266,.534*r,.521*r,.526*r);
    ball(light,x-dir*r*.22,ground+1.655*r,z-.084*r,.592*r,.692*r,.569*r);
  }
  function rail(x,z,n,angle=0) {
    const dx=Math.cos(angle),dz=-Math.sin(angle);
    for(let i=0;i<=n;i++) {
      const a=i-n/2,px=x+a*dx,pz=z+a*dz;
      shadow(px,pz,.24,.18);
      box(ivory,px,.176,pz,.16,.487,.16,angle);
      cylinder(0xffde96,px,.432,pz,.123,.104,.1,4,angle+Math.PI/4);
    }
    for(const y of [.092,.291]) box(ivory,x,y,z,n,.096,.083,angle);
  }
  // Park gates and the two verges beside the queue are visible in portrait mode.
  for(const s of [-1,1]) {
    rail(s*4.995,6.881,2);
    cone(s*3.763,7.564,.87);
    shrub(s*5.25,7.396,.91,0x47ab5a);
    lamp(s*4.257,8.273,.88);
    tree(s*5.3,9.537,.89,s<0?0:1);
    shrub(s*4.483,9.973,.83,0x73be45);
    shrub(s*5.667,10.394,.81,0x3eae71);
    flower(s*4.543,7.34,ivory,.84);
    flower(s*5.861,7.807,0xff8d83,.84);
    flower(s*4.262,10.529,ivory,.84);
    flower(s*4.91,10.708,0xff7c72,1.02);
    bench(s*4.92,11.629,-s*.19);
    tree(s*5.281,14.411,1.32,2);
    for(const z of [-5.864,-1.112,4.911]) lamp(s*6.527,z,.913);
    for(const z of [-3.162,1.338]) bench(s*6.788,z,s*Math.PI/2);
    for(const z of [-4.7,-1.94,2.56,5.82]) {
      shrub(s*6.712,z,.87,z<0?0x54b459:0x6ac84c);
      flower(s*6.363,z+.407,ivory,.77);
    }
    for(const z of [-.068,3.727]) tree(s*7.026,z,.822,z<0?1:0);
    rail(s*4.16,-6.889,3);
    shrub(s*2.276,-6.778,.82);
    flower(s*1.655,-6.745,0xff7e65,.99);
    flower(s*1.277,-6.98,ivory,.8);
    tree(s*5.06,-9.696,1.353,s<0?1:0);
    tree(s*3.362,-9.848,.986,2);
    for(const z of [-12,-6,3.56,8.4,16]) {
      const x=18.7+random()*1.8;
      for(let j=0;j<4;j++) tree(s*(x+random()*2.7),z+(j-1)*1.58,.812+random()*.431,j%3);
    }
    for(let j=0;j<9;j++) {
      const x=24+random()*11,z=-12+random()*24;
      tree(s*x,z,1.14+random()*.7,j%4);
      tree(s*(x+1.386),z-.961,.867,j%3);
    }
  }
  for(const [x,z,r,t] of [
    [-7.068,-6.342,.902,2],[-7.384,5.753,.941,4],[-6.032,-6.983,.685,0],
    [7.412,-5.772,1.067,0],[7.631,6.725,1.337,2],[8.528,7.246,.818,1],
    [-11.354,-4.867,1.34,0],[-12.936,-5.464,.845,2],[-13.831,-4.688,.964,1],
    [-16.968,-.534,1.198,2],[-17.916,.395,.874,1],[-17.584,2.6,1.214,0],
    [-13.41,7.097,.98,3],[-14.979,6.705,1.272,2],[-16.154,7.767,.854,1],
    [-10.89,9.047,1.27,0],[-9.387,10.524,1.062,2],[-10.046,11.804,.935,1],
    [12.383,-6.214,1.236,3],[13.587,-5.58,.822,1],[16.034,-4.597,1.362,2],
    [17.512,-3.883,1.321,0],[16.936,2.737,.834,1],[16.414,4.377,1.17,0],
    [12.625,6.707,1.187,2],[13.802,7.706,1.241,3],[11.646,8.148,.974,0],
    [6.102,11.352,.696,4],[15.065,12.287,1.363,2],[16.944,11.52,1.218,1],
  ]) {
    tree(x,z,r,t);
    shrub(x-.561,z+.539,.699);
  }
  for(let i=0;i<62;i++) {
    const x=(random()-.5)*44,z=(random()-.5)*24;
    if((Math.abs(x)<10 && Math.abs(z)<8.8) || (Math.abs(x)<7 && z>6) ||
      (x>9&&x<16&&z>-6&&z<4)||(x<-9&&x>-17&&z>-4&&z<4)) continue;
    for(let j=0;j<3;j++) {
      flower(x+j*.255,z+random()*.471,[ivory,0xff8d74,0xffd950][j],.572+random()*.469);
    }
  }
  // Low stone fountain in the west plaza.
  {
    const x=-13.46,z=.576;
    patch(0xe1bc8b,x,z,3.27,3.27,-.041,0,36);
    patch(0xf7dba8,x,z,3.19,3.19,-.037,0,36);
    shadow(x,z,2.596,2.596,-.036,.32);
    for(let i=0;i<28;i++) {
      const a=i*tau/28;
      box(0xe6bc86,x+2.847*Math.sin(a),-.027,z+2.847*Math.cos(a),.593,.024,.197,a);
    }
    cylinder(0xdeac73,x,.114,z,2.01,.281,1,32);
    cylinder(ivory,x,.253,z,2.051,.085,1,32);
    cylinder(0x44bfd0,x,.316,z,1.872,.06,1,32);
    ring(ivory,x,.327,z,1.969,.134,32);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      const jet=(f)=>[x+Math.cos(a)*(.538+.864*f),1.11+.357*f-1.127*f*f,z+Math.sin(a)*(.538+.864*f)];
      for(let k=0;k<5;k++) tube(0x98e9ed,jet(k*.2),jet((k+1)*.2),.035,5);
      const p=jet(1);
      ball(0xdef9e6,p[0],.354,p[2],.197,.075,.179,true);
    }
    cylinder(0xe8bd88,x,.659,z,.314,.724,.672,16);
    cylinder(ivory,x,.967,z,.426,.234,1.796,22);
    cylinder(0x5fd1d8,x,1.089,z,.686,.06,1,22);
    ring(ivory,x,1.117,z,.71,.083,22);
    cylinder(0x93e8e4,x,1.376,z,.152,.531,.414,9);
    ball(0xd9ffff,x,1.759,z,.151,.179,.151);
    bench(x-2.168,z+1.369,2.156,.019);
    bench(x+1.741,z-1.865,-.712,.019);
    lamp(x-1.826,z-1.983,1.17);
    lamp(x+1.981,z+1.854,1.17);
  }
  // A tiny park kiosk with a terracotta roof, striped awning and café parasols.
  {
    const x=13.048,z=-2.481;
    patch(0xf0d396,x,z+.371,3.369,3.221,-.042,0,16);
    shadow(x,z,3.307,2.251,-.039,.361);
    box(0xf9d99b,x,.816,z,3.712,1.747,2.409,0,0,0,true);
    box(ivory,x,.133,z,3.736,.287,2.416);
    box(0x397180,x,.941,z+1.214,2.997,.893,.047);
    for(const dx of [-1.499,0,1.499]) box(ivory,x+dx,.975,z+1.249,.087,.942,.095);
    box(0xa76946,x,.556,z+1.309,3.233,.133,.344);
    for(let i=0;i<9;i++) {
      const c=i%2===0?cherry:ivory;
      box(c,x+(i-4)*.371,1.477,z+1.636,.371,.096,.984,0,.366);
      box(c,x+(i-4)*.371,1.221,z+2.071,.37,.207,.085,0,0,0,true);
    }
    for(const sign of [-1,1]) {
      const face=[[x+sign*1.829,1.663,z-1.216],[x+sign*1.829,1.663,z+1.216],[x+sign*1.829,2.439,z]];
      if(sign>0) face.reverse();
      triangle(0xffdf98,...face);
      box(0xd65a40,x,2.064,z+sign*.696,4.299,.167,1.658,0,sign*.495);
      for(let i=-6;i<=6;i++)
        tube(0xfa8057,[x+i*.33,2.555,z],[x+i*.33,1.79,z+sign*1.451],.055,6);
    }
    tube(0xff945c,[x-2.175,2.51,z],[x+2.175,2.51,z],.124,10);
    box(0xc27555,x+.957,2.459,z-.448,.469,.796,.392);
    box(ivory,x+.957,2.849,z-.448,.546,.135,.482);
    for(const [dx,dz,c] of [[-.755,5.451,0xff9e38],[1.614,5.97,0x42bba9]]) {
      const px=x+dx,pz=z+dz;
      cylinder(honey,px,.368,pz,.512,.12);
      cylinder(oak,px,.153,pz,.103,.39);
      for(const s of [-1,1]) cylinder(honey,px+s*.699,.115,pz,.25,.349,1,10);
      umbrella(px,pz,1.434,.893,c);
    }
  }
}
