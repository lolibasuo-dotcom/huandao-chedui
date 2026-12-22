export const X = 4.87, Z = 5.33, R = 1.75, DX = 1.525, DZ=1.63
const arc=R*Math.PI/2, A=X-R, B=Z-R
export const lap=4*(A+B+arc)
export const cx=i=>(i-2)*DX, qx=i=>(i-1)*2.04
export const slotZ=i=>(i-2)*DZ, queueZ=i=>8.18+i*1.75
export function ring(s) {
  s=((s % lap)+lap)%lap
  // Yaw turns the nose from -Z toward +X on the south straight.
  const turn=(x,z,a)=>[x+Math.sin(a)*R,z+Math.cos(a)*R,a-Math.PI/2]
  if(s<A)return [s,Z,-Math.PI/2]
  if((s-=A)<arc)return turn(A,B,s/R)
  if((s-=arc)<2*B)return [X,B-s,0]
  if((s-=2*B)<arc)return turn(A,-B,Math.PI/2+s/R)
  if((s-=arc)<2*A)return [A-s,-Z,Math.PI/2]
  if((s-=2*A)<arc)return turn(-A,-B,Math.PI+s/R)
  if((s-=arc)<2*B)return [-X,-B+s,Math.PI]
  if((s-=2*B)<arc)return turn(-A,B,Math.PI*1.5+s/R)
  return [-A+s-arc,Z,-Math.PI/2]
}
export const port=i=>lap/2-cx(i)
export function census(level) {
  const all=[...level.board,...level.lifts.flat(),...level.queues].join('')
  const count={}
  for (const c of all.toUpperCase()) count[c]=(count[c]||0)+1
  return {count,total:all.length,groups:all.length/5}
}
export function validate(cfg){
  const fail=msg=>{throw new Error(msg)}
  if(cfg?.rules?.columnSize!==5||!Array.isArray(cfg.levels)||!cfg.levels.length) fail('需要 5 位车列和至少一关')
  for(const [k,v] of Object.entries(cfg.rules)) if(!Number.isFinite(v)||v<=0||v>60) fail('参数超出范围 '+k)
  if(!Number.isInteger(cfg.rules.ringLimit)||cfg.rules.ringLimit>12) fail('环路上限应为 1 至 12 的整数')
  for (const level of cfg.levels) {
    if(level.board?.length!==5||level.lifts?.length!==5||level.queues?.length!==3) fail('关卡需要 5 条车列、5 组储备和 3 条候车道')
    if(!level.lifts.every(Array.isArray)||[...level.board,...level.lifts.flat()].some(v=>!v.length||v.length>5)) fail('每列长度应在 1 至 5 之间')
    if([...level.board,...level.lifts.flat(),...level.queues].some(v=>typeof v!=='string'||!/^[a-zA-Z]*$/.test(v)))fail('车列需用英文字母编码')
    const {count,total}=census(level)
    if (total>600) fail('请将每关车辆控制在 600 辆内')
    if(level.ringLimit!==undefined&&(!Number.isInteger(level.ringLimit)||level.ringLimit<1||level.ringLimit>12))fail('单关环路上限应为 1 至 12 的整数')
    for(const [field,size,max,label] of [['gates',5,total/5-1,'闸门'],['signals',3,2,'红绿灯']]){
      const list=level[field]
      if(list!==undefined&&(!Array.isArray(list)||list.length!==size||list.some(v=>!Number.isInteger(v)||v<0||v>max)))
        fail('第 '+level.id+' 关'+label+'需要 '+size+' 个 0 至 '+max+' 的整数')
    }
    if(level.gates?.every(Boolean))fail('第 '+level.id+' 关至少要保留一列开放车位')
    for (const [c,n] of Object.entries(count)) {
      if(!/^#[a-f\d]{6}$/i.test(cfg.colors[c]?.[1]))fail('找不到颜色 '+c)
      if(n%5)fail('第 '+level.id+' 关 '+c+' 为 '+n+' 辆，需凑齐 5 的倍数')
    }
  }
}
export class Game {
  constructor(cfg,idx=0,emit=()=>{}){
    this.cfg=cfg; this.level=cfg.levels[idx]; this.emit=emit
    this.time=0; this.cooldown=0; this.nextId=1; this.inactive=0
    this.rules=cfg.rules;this.cap=this.level.ringLimit??this.rules.ringLimit;this.tools={...cfg.tools}
    this.cooldowns=[0,0,0]
    const decode=str=>Array.from(str,c=>({id:this.nextId++,c:c.toUpperCase(),hidden:c!==c.toUpperCase()}))
    this.cols=this.level.board.map(decode)
    this.lifts=this.level.lifts.map(a=>a.map(decode))
    this.queues=this.level.queues.map(decode)
    this.total=census(this.level).groups;this.cleared=0; this.road=[]
    this.status='playing'; this.busy=Array(5).fill(null);this.fired=0
    this.reveal()
  }
  reveal(){
    for(const q of this.queues) if(q.length) q[0].hidden=false
    for(const a of this.cols) if(a.length) a[0].hidden=a[a.length-1].hidden=false
    // No red light may block the last playable lane, including after a tool.
    const min=Math.min(...this.cooldowns.map((v,i)=>this.queues[i].length?v:Infinity))
    for(let i=0;i<3;i++)this.cooldowns[i]=this.queues[i].length?this.cooldowns[i]-min:0
  }
  lockLeft(i){
    return Math.max(0,(this.level.gates?.[i]||0)-this.cleared)
  }
  redLeft(i){
    return this.cooldowns[i]
  }
  launch(i){
    if(this.status!=='playing'||this.cooldown>0||this.road.length>=this.cap||!this.queues[i]?.length||this.redLeft(i))return false
    const car=this.queues[i].shift()
    this.cooldowns=this.cooldowns.map((v,k)=>k===i?(this.level.signals?.[k]||0):Math.max(0,v-1))
    this.reveal()
    this.cooldown=this.rules.launchInterval
    this.road.push({car,source:i,wait:this.rules.entrySeconds,d:0,delay:this.rules.entrySeconds})
    this.fired++;this.inactive=0;this.emit('launch',i)
    return true
  }
  target(c){
    for(let i=4;i>=0;i--) if(!this.lockLeft(i)&&this.cols[i][0]?.c===c && this.busy[i]?.type!=='clear') return i
    for(let i=4;i>=0;i--) if(!this.lockLeft(i)&&!this.cols[i].length && !this.busy[i]) return i
    return -1
  }
  insert(r,i) {
    const col=this.cols[i]
    this.road.splice(this.road.indexOf(r),1)
    col.unshift(r.car)
    const bottom=col.length>5 ? col.pop():null
    const t=this.rules.pushSeconds
    if(bottom){
      bottom.hidden=false
      this.road.push({car:bottom,from:i,d:cx(i),wait:t,delay:t})
    }
    const h=col[col.length-1].hidden
    this.reveal()
    const match=col.length===5&&col.every(v=>v.c===r.car.c)
    this.busy[i]={type:'push',time:t,duration:t,match,flipped:h}
    this.inactive=0
    this.emit('park',i)
  }
  complete(i){
    const s=this.busy[i]
    this.busy[i]=null
    if(s.type==='clear'){
      this.cleared++
      this.cols[i]=this.lifts[i].shift()||[]
      this.reveal()
      if(this.cols[i].length) {
        let t=this.rules.liftSeconds
        this.busy[i]={type:'lift',time:t,duration:t}
        this.emit('lift',i)
      }
      this.emit('score',i)
    }else{
      const col=this.cols[i]
      if(col.length===5 && col.every(car=>car.c===col[0].c)){
        const t=this.rules.clearSeconds
        this.busy[i]={type:'clear',time:t,duration:t}
        this.emit('clear',i)
      }
    }
    this.inactive=0
  }
  step(dt){
    if(this.status!=='playing')return
    this.time+=dt; this.cooldown=Math.max(0,this.cooldown-dt)
    for(let i=0;i<5;i++)if(this.busy[i] && (this.busy[i].time-=dt)<=1e-8)this.complete(i)
    const speed=lap/this.rules.lapSeconds
    for(const r of this.road.slice()){
      if(r.wait>0){
        // Let circulating traffic pass before a feeder or an ejected car merges.
        const conflict=this.road.some(p=>{
          if(p===r||p.wait>r.wait||(p.wait===r.wait&&p.car.id>r.car.id))return false
          const offset=(p.d+speed*(r.wait-p.wait)-r.d+2*lap)%lap
          return Math.min(offset,lap-offset)<1.81
        })
        if(!conflict||r.wait<r.delay*.52)r.wait=Math.max(0,r.wait-dt)
        continue
      }
      const d=r.d, step=speed*dt
      const i=Math.round((lap/2-d)/DX)+2
      if(i>=0&&i<5&&port(i)>=d-1e-8&&port(i)<=d+step+1e-8&&!this.lockLeft(i)){
        const best=this.target(r.car.c)
        const matches=this.cols[i][0]?.c===r.car.c
        if((matches||(!this.cols[i].length&&!this.cols[best]?.length))&&!this.busy[i]){
          this.insert(r,i);continue
        }
        if(matches&&this.busy[i]?.type==='push'){r.d=port(i);continue}
      }
      r.d=(d+step)%lap
    }
    if(this.cleared===this.total){
      this.status='won'; this.emit('won')
      return
    }
    const stuck= (this.road.length>=this.cap||this.queues.every(q=>!q.length))
      && !this.busy.some(Boolean) && !this.road.some(r=>this.target(r.car.c)>=0)
    this.inactive=stuck?this.inactive+dt:0
    if(this.inactive>=this.rules.stallSeconds){
      this.status='stuck'
      this.emit('stuck')
    }
  }
  tool(key) {
    if(this.status==='won'||!this.tools[key])return false
    if(key==='expand') this.cap++
    else if(key==='move'){
      if(!this.road.length)return false
      const q=this.queues.reduce((a,b)=>a.length<b.length?a:b)
      q.push(this.road.pop().car)
    }else if(key==='shuffle'){
      const list=this.queues.flat()
      if(list.length<2)return false
      for(let i=list.length-1;i>0;i--){
        let j=Math.floor(Math.random()*(i+1))
        ;[list[j],list[i]]=[list[i],list[j]]
      }
      this.queues=this.queues.map(q=>list.splice(0,q.length))
    }else if(key==='clear'){
      if(this.busy.some(Boolean))return false
      const seen=[...this.cols.flat(),...this.queues.map(a=>a[0]).filter(Boolean),...this.road.map(r=>r.car)].filter(x=>!x.hidden)
      const counts={}
      for(const {c} of seen) counts[c]=(counts[c]||0)+1
      const c=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0]
      if(!c)return false
      const filter=a=>a.filter(v=>{
        if((v.car||v).c!==c)return true
        removed++;return false
      })
      let removed=0
      this.road=filter(this.road);this.cols=this.cols.map(filter);this.queues=this.queues.map(filter)
      this.lifts=this.lifts.map(l=>l.map(filter).filter(a=>a.length))
      this.cleared+=removed/5
      this.cols.forEach((a,i)=>{
        if(!a.length)this.cols[i]=this.lifts[i].shift()||[]
        this.busy[i]={type:'lift',duration:.2,time:.2}
      })
      this.emit('erase',c,removed)
    }else return false
    this.status='playing';this.tools[key]--;this.reveal()
    this.inactive=0;this.emit('tool',key)
    return true
  }
}
