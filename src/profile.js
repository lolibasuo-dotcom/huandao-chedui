export const initial={music:36,sfx:72,hints:true,tags:false,eco:false}
const profileKey='island-racers.progress.v1', checkpointKey='island-racers.run.v1'
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
const write=(key,data)=>{
  try{if(data==null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
}
export function loadProfile(cfg){
  const saved=read(profileKey)||{}, prefs={...initial}
  for(const [key,v] of Object.entries(initial)){
    const s=saved.prefs?.[key]
    if(typeof s===typeof v)prefs[key]=typeof v==='boolean'?s:Math.max(0,Math.min(100,s))
  }
  const ratings=cfg.levels.map((_,i)=>[1,2,3].includes(saved.ratings?.[i])?saved.ratings[i]:0)
  return {
    prefs,ratings,
    model:[0,1,2].includes(saved.model)?saved.model:0,
    paint:Number.isInteger(saved.paint)&&saved.paint>=0&&saved.paint<8?saved.paint:0,
    last:cfg.levels[saved.last]?saved.last:0,
    coins:cfg.economy.coins+ratings.filter(Boolean).length*cfg.economy.reward
  }
}
export const saveProfile=state=>write(profileKey,state)
export const clearRun=()=>write(checkpointKey,null)

const fields=['time','cooldown','cooldowns','nextId','inactive','cap','tools','cols','lifts','queues','cleared','road','busy','fired']
export function saveRun(g){
  if(!g||g.status!=='playing'||!g.fired)return clearRun()
  const data={id:g.level.id,layout:JSON.stringify(g.level)}
  for(const key of fields)data[key]=g[key]
  return write(checkpointKey,data)
}
export function loadRun(Game,cfg,listener){
  const run=read(checkpointKey)
  if(!run)return null
  const idx=cfg.levels.findIndex(level=>level.id===run.id)
  if(idx<0||JSON.stringify(cfg.levels[idx])!==run.layout)return null
  try{
    const g=new Game(cfg,idx,listener)
    for(const key of fields){
      if(key==='cooldowns'&&!run.cooldowns&&!g.level.signals)continue
      if(typeof g[key]!==typeof run[key])return null
      g[key]=run[key]
    }
    if(g.cols.length!==5||g.lifts.length!==5||g.queues.length!==3||g.busy.length!==5||g.road.length>g.cap)return null
    if(!Array.isArray(g.cooldowns)||g.cooldowns.length!==3||g.cooldowns.some((n,i)=>!Number.isInteger(n)||n<0||n>(g.level.signals?.[i]||0)))return null
    const vehicles=[...g.cols.flat(),...g.lifts.flat(2),...g.queues.flat(),...g.road.map(r=>r.car)]
    if(vehicles.length+g.cleared*5!==g.total*5||!vehicles.every(c=>cfg.colors[c.c])||new Set(vehicles.map(c=>c.id)).size!==vehicles.length)return null
    return g
  }catch{return null}
}
