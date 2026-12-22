import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Units are shared with the road. Cars face -Z, and the bottom of each tyre is at y=0.
const models = new Map();
const finishes = new Map();
const PAINT = 0xffffff;
const BLACK = 0x151c2b, TRIM = 0x293345, RUBBER = 0x232433;
const SILVER = 0xc8d8df, WHITE = 0xfff3d8, RED = 0xff3038, LIGHT = 0xfffbd7;
const TAU = Math.PI * 2;
const sides = [-1, 1];
const finish = {
  paint: [.25,.11], glazing: [.15,.15], satin: [.51,.04], chrome: [.27,.4],
  tread: [.85,0], lamps: [.23,0], trim: [.46,.07]
};

function material(name, color) {
  const tint = name === 'paint' ? new THREE.Color(color) : new THREE.Color(0xffffff);
  const key = name + ':' + tint.getHexString();
  if (!finishes.has(key)) {
    const [roughness, metalness] = finish[name];
    const mat = new THREE.MeshStandardMaterial({color:tint, vertexColors:true, roughness, metalness});
    mat.name = key;
    if (name === 'lamps') mat.emissive.set(0x44311a);
    finishes.set(key, mat);
  }
  return finishes.get(key);
}

function build(type, detail) {
  const van = type === 'van', gt = type === 'gt';
  const layers = new Map();
  const arcs = detail ? 6 : 2;
  const segments = detail ? 32 : 12;

  function add(g, tint, kind, x=0, y=0, z=0, rx=0, ry=0, rz=0) {
    const slot = detail || kind === 'paint' ? kind : 'trim';
    if (!layers.has(slot)) layers.set(slot, []);
    g.deleteAttribute('uv');
    if (!g.attributes.color) {
      const c = new THREE.Color(tint);
      const rgb = new Float32Array(g.attributes.position.count * 3);
      for (let j=0; j<rgb.length; j+=3) c.toArray(rgb, j);
      g.setAttribute('color', new THREE.BufferAttribute(rgb,3));
    }
    if (!g.index) g = mergeVertices(g);
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)));
    g.translate(x,y,z);
    layers.get(slot).push(g);
  }
  function box(c, x,y,z, w,h,d, r=0, rx=0,ry=0,rz=0, kind='satin') {
    const n = !r ? 0 : detail ? (r > .033 ? 2 : 1) : r >= .03 ? 1 : 0;
    const g = n ? new RoundedBoxGeometry(w,h,d,n,r) : new THREE.BoxGeometry(w,h,d);
    add(g,c,kind,x,y,z,rx,ry,rz);
  }
  function disc(c, x,y,z, radius, depth, kind, dir='x', n=segments) {
    const g = new THREE.CylinderGeometry(radius,radius,depth,n);
    add(g,c,kind,x,y,z,dir==='z' ? Math.PI/2:0,0,dir==='x' ? Math.PI/2:0);
  }

  // A rounded horizontal section is [height, halfWidth, noseZ, tailZ, radius].
  // Joining matching corners preserves the raked windscreens and broad flat side panels.
  function shell(rows,kind,tints,cap=true) {
    const pos=[], rgb=[], normal=[], idx=[];
    const count = (arcs+1)*4;
    for (let k=0;k<rows.length;k++) {
      const [y,w,a,b,r] = rows[k];
      const p0 = rows[Math.max(0,k-1)], p1 = rows[Math.min(k+1,rows.length-1)];
      const tint = new THREE.Color(Array.isArray(tints) ? tints[k] : tints);
      for (let q=0;q<4;q++) {
        const sx = q<2 ? 1 : -1, back = q===1 || q===2;
        for(let j=0;j<=arcs;j++) {
          const a0 = (q-1+j/arcs)*TAU/4, dx=Math.cos(a0), dz=Math.sin(a0);
          pos.push(sx*(w-r)+dx*r,y,(back?b-r:a+r)+dz*r);
          const dr=p1[4]-p0[4], height=p1[0]-p0[0];
          const vx=sx*(p1[1]-p0[1]-dr)+dx*dr;
          const vz=(back?p1[3]-p0[3]-dr:p1[2]-p0[2]+dr)+dz*dr;
          const ny=-(dx*vx+dz*vz)/height;
          const length=Math.hypot(1,ny);
          normal.push(dx/length,ny/length,dz/length);
          rgb.push(tint.r,tint.g,tint.b);
          if(k) {
            const i=(k-1)*count+q*(arcs+1)+j, next=(k-1)*count+(i+1)%count;
            idx.push(i,i+count,next+count,i,next+count,next);
          }
        }
      }
    }
    if(cap) for(const k of [0,rows.length-1]) {
      const [y,,a,b]=rows[k], mid=pos.length/3;
      const dir=k===0?-1:1;
      pos.push(0,y,(a+b)/2); normal.push(0,dir,0);
      rgb.push(...rgb.slice(k*count*3,k*count*3+3));
      for(let j=0;j<count;j++) {
        const v=3*(k*count+j);
        pos.push(...pos.slice(v,v+3)); normal.push(0,dir,0); rgb.push(...rgb.slice(v,v+3));
        const current=mid+j+1, next=mid+1+(j+1)%count;
        if(k) idx.push(mid,next,current);
        else idx.push(mid,current,next);
      }
    }
    const g=new THREE.BufferGeometry();
    for(const [name,data] of [['position',pos],['normal',normal],['color',rgb]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
    g.setIndex(idx);
    add(g,0,kind);
  }

  // Rounded body, flared shoulders and sill.
  const belt = van ? .488 : gt ? .406 : .454;
  const width = gt ? .482 : .468;
  const nose=van?-.727:-.715;
  const c0=van?[belt-.008,.452,-.692,.68,.135]:
    gt?[belt-.006,.424,-.343,.539,.132]:[belt-.007,.445,-.436,.635,.125];
  const c1=van?[.826,.412,-.566,.638,.13]:
    gt?[.647,.358,-.062,.352,.103]:[.733,.387,-.247,.541,.126];
  const top=c1[0]+.054;
  const [t,w,a,b,r]=c1;
  box(BLACK,0,.137,0,.803,.099,1.265,.044);
  shell([
    [.125,width-.071,nose+.065,.631,.145],
    [.163,width-.018,nose+.014,.7,.142],
    [.203,width-.005,nose,.711,.136],
    [belt-.124,width,nose,.711,.136],
    [belt-.062,width-.01,nose+.008,.698,.134],
    [belt-.021,width-.045,nose+.039,.666,.123],
    [belt,width-.11,nose+.095,.602,.095]
  ],'paint',[0xadb2bd,0xd1d3da,0xebecf0,0xffffff,0xffffff,0xffffff,0xffffff]);

  // Glazing. A colour ramp is baked into the mesh so the glass still reads in GLB viewers.
  const interpolate=(p,q,f)=>p.map((v,i)=>v+(q[i]-v)*f);
  shell([interpolate(c0,c1,-.058),c0,interpolate(c0,c1,.055),interpolate(c0,c1,.17),
    interpolate(c0,c1,.88),c1],'glazing',[0x1b2030,0x171c2e,0x141c2e,0x20354d,0x4e7997,0x24445d]);
  shell([
    [t-.018,w+.009,a-.014,b+.011,r],
    [t+.008,w+.006,a-.012,b+.009,r],
    [t+.032,w-.012,a+.01,b-.012,r-.008],
    [t+.049,w-.053,a+.048,b-.047,r-.031],
    [top,w-.098,a+.089,b-.087,r-.058]
  ],'paint',PAINT);

  // Connect two points on an edge with a bevelled, pitched pillar.
  function beam(c, from, to, w, d, kind) {
    const p = new THREE.Vector3(...from), q = new THREE.Vector3(...to);
    const mid = p.clone().lerp(q,.5);
    const g = detail ? new RoundedBoxGeometry(w,p.distanceTo(q),d,1,.012) :
      new THREE.BoxGeometry(w,p.distanceTo(q),d);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),q.sub(p).normalize()));
    add(g,c,kind,...mid.toArray());
  }
  for(const s of sides) {
    for (const end of [2,3]) {
      const point=([h,w,a,b,r])=>[s*(w-r*.354),h,end===2?a+r*.354:b-r*.354];
      beam(PAINT,point(interpolate(c0,c1,-.06)),point(interpolate(c0,c1,1.024)),
        end===3?.077:.064,end===3?.073:.058,'paint');
    }
    if(detail || van) {
      for(const z of (van?[-.153,.241]:gt?[.197]:[.105])) {
        beam(BLACK,[s*c0[1],c0[0],z],[s*w,t,z+.04],.019,.046,'satin');
      }
    }
    const mz=c0[2]+.108;
    if(detail) {
      beam(TRIM,[s*(c0[1]-.01),belt+.014,mz],[s*.505,belt+.06,mz],.035,.038,'satin');
      box(TRIM,s*.505,belt+.077,mz+.018,.107,.073,.065,.028);
      box(SILVER,s*.505,belt+.078,mz+.052,.084,.049,.009,.004);
    }
    box(PAINT,s*.506,belt+.085,mz-.014,.12,.081,.079,.035,0,0,0,'paint');
    if(detail) {
      for (const hz of (van?[-.187,.195]:[.041])) {
        box(TRIM,s*(width-.003),belt-.105,hz,.018,.035,.102,.01);
        box(SILVER,s*(width+.007),belt-.10,hz-.001,.021,.017,.09,.008);
      }
      box(BLACK,s*(width-.009),.158,0,.048,.066,.556,.02);
      box(WHITE,s*(width+.012),.174,0,.013,.022,.467,.006);
      box(0xffa221,s*(width-.005),belt-.104,van?-.348:-.173,.025,.034,.052,.01);
    }
  }
  // Reflected stripes on the windscreen.
  for (const [x,sw] of detail ? [[-.059,.082],[.021,.027]] : [[-.059,.084]]) {
    const p=interpolate(c0,c1,.12), q=interpolate(c0,c1,.86);
    beam(0x6487a2,[x-.121,p[0],p[2]-.002],[x+.017,q[0],q[2]-.002],sw,.006,'glazing');
  }
  const axle=van?.433:gt?.448:.421;
  const radius=van?.165:gt?.185:.177;
  for(const s of sides) for(const z of [-axle,axle]) {
    const x=width+.056;
    const arch = new THREE.CylinderGeometry(radius+.024,radius+.024,.036,segments/2,1,false,0,Math.PI);
    add(arch,BLACK,'satin',s*(width-.009),radius,z,0,0,Math.PI/2);
    disc(RUBBER,s*(x-.078),radius,z,radius,.124,'tread');
    if(detail) {
      const arc = new THREE.TorusGeometry(radius+.023,.016,6,28,Math.PI);
      add(arc,TRIM,'satin',s*(width+.006),radius,z,0,Math.PI/2);
      const edge = new THREE.TorusGeometry(radius-.023,.023,8,segments);
      add(edge,RUBBER,'tread',s*(x-.016),radius,z,0,Math.PI/2);
    }
    disc(SILVER,s*(x-.011),radius,z,radius*.701,.022,'chrome');
    if(detail) {
      disc(BLACK,s*x,radius,z,radius*.59,.008,'satin');
      for(let j=0;j<(van?6:5);j++) {
        const f=j*TAU/(van?6:5);
        box(van?WHITE:SILVER,s*(x+.004),radius+Math.cos(f)*.063,z+Math.sin(f)*.063,
          .016,.092,gt?.023:.04,.006,f,0,0,'chrome');
      }
      disc(TRIM,s*(x+.012),radius,z,.045,.018,'satin');
      disc(PAINT,s*(x+.021),radius,z,.028,.012,'paint');
    }
  }

  // Faces of the three vehicles.
  if(gt) {
    box(BLACK,0,.165,-.665,.866,.063,.15,.028);
    box(TRIM,0,.245,-.699,.475,.115,.079,.033);
    box(BLACK,0,.241,-.731,.421,.08,.029,.014);
    if(detail) for(let i=-1;i<=1;i++) box(0x52617a,0,.241+i*.022,-.747,.374,.006,.004);
    box(BLACK,0,.409,-.476,.239,.036,.104,.016);
    box(PAINT,0,.42,-.471,.255,.027,.11,.012,0,0,0,'paint');
    for(const s of sides) {
      box(TRIM,s*.308,.329,-.680,.214,.104,.076,.034,.32,-s*.21,s*.143);
      box(LIGHT,s*.309,.34,-.706,.184,.062,.053,.025,.32,-s*.21,s*.143,'lamps');
      if(detail) {
        box(0xffae29,s*.396,.32,-.684,.035,.049,.046,.014);
        box(BLACK,s*.484,.237,.155,.023,.089,.092,.009,-.19);
        box(TRIM,s*.325,.217,-.706,.108,.052,.051,.023);
        box(WHITE,s*.212,.408,-.49,.026,.006,.231,.002);
      }
      box(TRIM,s*.235,.47,.627,.036,.164,.066,.011,.23);
      box(PAINT,s*.411,.564,.646,.048,.116,.173,.018,.08,0,0,'paint');
    }
    box(TRIM,0,.548,.644,.801,.044,.148,.02,.09);
    box(PAINT,0,.565,.636,.829,.038,.138,.016,.09,0,0,'paint');
    box(WHITE,0,top+.001,(a+b)/2,.075,.004,b-a-.173,.002);
  } else {
    const lampZ=van?-.723:-.713, h=van?.329:.335;
    if(van) {
      shell([[.404,.47,-.73,.713,.137],[.438,.465,-.725,.708,.137],
        [.471,.46,-.712,.69,.128],[.495,.448,-.692,.68,.119]],'satin',WHITE,false);
      for(const s of [-1,0,1]) box(PAINT,s*.185,top,(a+b)/2,.051,.024,.821,.012,0,0,0,'paint');
      box(TRIM,0,.273,-.726,.274,.076,.032,.015);
      if(detail) {
        for(let n=-1;n<=1;n++) box(SILVER,0,.273+n*.022,-.744,.23,.007,.011,.003);
        disc(SILVER,0,.397,-.739,.05,.022,'chrome','z');
        disc(PAINT,0,.397,-.754,.034,.013,'paint','z');
      }
    } else {
      box(TRIM,0,.306,-.706,.382,.144,.059,.029);
      box(BLACK,0,.304,-.731,.342,.103,.021,.009);
      if(detail) {
        for(let i=-1;i<=1;i++) box(0x73869b,0,.304+i*.028,-.743,.31,.009,.008);
        box(0xffcc5d,0,.304,-.75,.046,.042,.013,.006);
      }
      for(const [x,sw] of [[-.126,.098],[-.207,.025]]) {
        box(WHITE,x,top+.001,(a+b)/2,sw,.004,b-a-.174,.002);
        box(WHITE,x,belt+.001,-.53,sw,.004,.18,.002);
      }
    }
    for(const s of sides) {
      const lx=s*(van?.313:.309);
      disc(TRIM,lx,h,lampZ+.021,.11,.064,'satin','z');
      if(detail) disc(SILVER,lx,h,lampZ-.012,.097,.021,'chrome','z');
      disc(LIGHT,lx,h,lampZ-.019,.081,.019,'lamps','z');
      if(detail) {
        const lens = new THREE.SphereGeometry(.064,18,10).scale(1,1,.24);
        add(lens,0xffefc3,'lamps',lx,h,lampZ-.026);
        disc(0xffffff,lx+.018,h+.024,lampZ-.04,.014,.004,'lamps','z',10);
        box(0xff9913,s*.328,.208,-.749,.075,.029,.027,.012);
      }
    }
    box(van?WHITE:TRIM,0,.183,-.703,.879,.097,.108,.044);
    if(detail) box(SILVER,0,.18,-.754,.43,.019,.013,.006,0,0,0,'chrome');
  }

  box(van?WHITE:TRIM,0,.182,.692,.858,.098,.113,.038);
  box(TRIM,0,.298,.708,.244,.101,.025,.012);
  box(WHITE,0,.298,.721,.206,.073,.011,.005);
  if(detail) {
    for(let i=0;i<3;i++)
      box(0x52657b,(i-1)*.04,.298,.727,.019,.034,.007,.003,0,0,-.32);
    if(!gt) {
      const p=interpolate(c0,c1,.117);
      beam(TRIM,[-.035,p[0]-.004,p[3]],[.212,p[0]+.018,p[3]],.02,.012,'satin');
      disc(BLACK,-.036,p[0]-.006,p[3]+.002,.018,.025,'satin','z');
      const q=interpolate(c0,c1,.875);
      box(RED,0,q[0],q[3],.241,.022,.018,.008,0,0,0,'lamps');
    }
  }
  for(const s of sides) {
    const fy=gt?.304:.32;
    box(BLACK,s*.323,fy,.684,van?.116:.215,van?.171:.104,.069,.032,0,s*.181);
    box(RED,s*.323,fy,.706,van?.09:.19,van?.135:.077,.049,.024,0,s*.181,0,'lamps');
    if(detail) {
      box(0xff9030,s*(van?.323:.379),fy+.014,.731,.063,.031,.014,.006,0,s*.181);
      if(gt || s===1) {
        disc(SILVER,s*.268,.162,.732,.04,.057,'chrome','z');
        disc(BLACK,s*.268,.162,.753,.031,.029,'satin','z');
      }
    }
  }
  return [...layers].map(([key,parts])=>[key,mergeGeometries(parts,false)]);
}

/** Reuse geometry and finishes. The simplified version has two draw calls per car. */
export function createCar(type='sprint', color='#ff5533', detail=true) {
  const key = type+(detail?'-show':'-play');
  if (!models.has(key)) models.set(key,build(type,detail));
  const car=new THREE.Group();
  car.name=type;
  for(const [name,geometry] of models.get(key)) {
    const mesh = new THREE.Mesh(geometry,material(name,color));
    mesh.name=type+'-'+name;
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    car.add(mesh);
  }
  return car;
}
