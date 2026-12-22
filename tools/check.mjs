import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Game,census,validate,lap,ring} from '../src/sim.js'
const cfg=JSON.parse(fs.readFileSync('config/game.json','utf8'))
const replay=JSON.parse(fs.readFileSync('config/replay.json','utf8'))
const original=JSON.parse(fs.readFileSync('config/reference.json','utf8'))
const recorded=JSON.parse(fs.readFileSync('config/reference-replay.json','utf8'))
validate(cfg)
validate(original)
const dt=1/120
function count(g) {
  const cars=[...g.cols.flat(),...g.lifts.flat(2),...g.queues.flat(),...g.road.map(r=>r.car)]
  assert.equal(new Set(cars.map(v=>v.id)).size,cars.length,'duplicate car')
  assert.equal(cars.length+g.cleared*5,g.total*5,'vehicle conservation')
  assert.ok(g.road.length<=g.cap)
  assert.ok(g.cols.every(col=>col.length<=5))
  assert.ok(g.queues.every(q=>!q[0]?.hidden))
  assert.ok(g.queues.every(q=>!q.length)||g.queues.some((q,i)=>q.length&&!g.redLeft(i)))
  assert.ok(g.cooldowns.every((v,i)=>v>=0&&v<=(g.level.signals?.[i]||0)))
}
assert.deepEqual(cfg.levels.map(l=>l.id),[1,2,3,4,5,6,7,8,9,10])
assert.deepEqual(Object.keys(replay),cfg.levels.map(l=>String(l.id)))
function run(n,schedule,checkSpacing=false,config=cfg) {
  let lifts=0
  const g=new Game(config,n,(k,i)=>{
    if(k==='lift')lifts++
    if(k==='park')assert.equal(g.lockLeft(i),0,'no entry to a locked parking column')
  }),l=g.level
  let ptr=0,high=0,sep=Infinity
  for(let frame=0;frame<(schedule.at(-1)[0]+60)/dt&&g.status==='playing';frame++){
    if(schedule[ptr]&&g.time>=schedule[ptr][0]&&g.launch(schedule[ptr][1]-1))ptr++
    g.step(dt)
    if(!checkSpacing)continue
    high=Math.max(high,g.road.length)
    const positions=g.road.filter(r=>r.wait===0).map(r=>(r.d+lap)%lap).sort((a,b)=>a-b)
    positions.forEach((p,i)=>{sep=Math.min(sep,(positions[i+1]??positions[0]+lap)-p)})
    if(frame%10===0)count(g)
  }
  count(g)
  assert.equal(g.status,'won','level '+l.id+' must be solvable without tools')
  assert.equal(ptr,schedule.length)
  assert.equal(g.cleared,census(l).groups)
  assert.equal(lifts,l.lifts.flat().length)
  assert.equal(g.cols.flat().length+g.road.length,0)
  assert.deepEqual(g.tools,config.tools)
  if(checkSpacing) {
    assert.equal(high,l.id===1?3:g.cap)
    assert.ok(sep>1.55,'insufficient spacing on level '+l.id)
    console.log('Level',l.id,ptr,'dispatches,',g.cleared,'clears,',lifts,'refills,',g.time.toFixed(2),'s, peak',high,'min spacing',sep.toFixed(2))
  }
}
for(const [n,l] of cfg.levels.entries()){
  const schedule=replay[l.id]
  if(n>0){
    const last=cfg.levels[n-1]
    assert.ok(census(l).total>census(last).total,'total cars must increase')
    assert.ok(schedule.length>replay[last.id].length,'dispatches must increase')
    if(l.id>=4)assert.ok(l.lifts.flat().length>last.lifts.flat().length,'more lift batches each level')
  }
  if(l.id>=4)assert.ok(l.gates?.some(Boolean),'missing barrier')
  if(l.id>=5)assert.ok(l.signals?.some(Boolean),'missing traffic light')
  assert.ok(['park','harbor'].includes(l.scene))
  assert.ok(l.queues.every(q=>q.length>0))
  assert.equal(schedule[0][0],0)
  assert.ok(schedule.every(([t,i],j)=>(!j||t>schedule[j-1][0])&&[1,2,3].includes(i)))
  assert.deepEqual(l.queues.map(q=>q.length),[1,2,3].map(i=>schedule.filter(([,k])=>k===i).length))
  run(n,schedule,true)
  // Change the dispatch intervals, not the simulation clock. The recommended
  // choices should also work when the player reacts more slowly or quickly.
  for(const rate of [.5,.8,1.35,1.9,2.6])run(n,schedule.map(([t,i])=>[Math.round(t*rate*100)/100,i]))
}
for(const [n,l] of original.levels.entries())run(n,recorded[l.id],true,original)
// No first move can spoil the tutorial. Try every legal order of its 7 cars.
let orders=0
function tutorial(order,remaining) {
  if(!remaining.some(Boolean)){
    run(0,order)
    orders++
    return
  }
  for(const [i,c] of remaining.entries()){
    if(!c)continue
    const next=remaining.slice()
    next[i]--
    tutorial([...order,[order.length*.55,i+1]],next)
  }
}
tutorial([],cfg.levels[0].queues.map(q=>q.length))
assert.equal(orders,210)
console.log('Timing checks passed, including all',orders,'tutorial dispatch orders')
const reference=original.levels.findIndex(l=>l.id===6)
const g=new Game(original,reference)
assert.ok(!g.tool('move'))
assert.ok(g.launch(0));assert.ok(!g.launch(1))
for(let i=0;i<330;i++)g.step(dt)
assert.equal(g.cols[0].at(-1).c,'G');assert.ok(!g.cols[0].at(-1).hidden)
assert.equal(g.road[0].car.c,'P')
for(const k of ['expand','move','shuffle','clear']){assert.ok(g.tool(k));assert.ok(!g.tool(k));count(g)}
assert.equal(g.cap,6)
const edited=structuredClone(original)
edited.levels[reference].queues[0]='GMK'
assert.throws(()=>validate(edited))
const stuck=structuredClone(original)
stuck.rules.ringLimit=1
stuck.levels[reference].queues[0]='BGMK'
const block=new Game(stuck,reference)
block.launch(0)
for(let i=0;i<240;i++)block.step(dt)
assert.equal(block.status,'playing')
for(let i=0;i<360;i++)block.step(dt)
assert.equal(block.status,'stuck')
assert.ok(block.tool('expand'));assert.equal(block.status,'playing');assert.equal(block.cap,2)
assert.ok(block.launch(1))
for(let i=0;i<360;i++)block.step(dt)
count(block)
let last=ring(0)
for(let s=.01;s<lap+.1;s+=.01){
  const p=ring(s)
  assert.ok(Math.abs(Math.hypot(p[0]-last[0],p[1]-last[1])-.01)<1e-5)
  last=p
}
console.log('Path continuity, reveal, tools, deadlock and relief checks passed')

// A locked red bay is the only match. The car must circle until yellow clears.
const demo=structuredClone(cfg)
const first=demo.levels[0]
Object.assign(first,{gates:[1,0,0,0,0],signals:[2,1,1],ringLimit:3})
validate(demo)
const test=new Game(demo,0)
const advance=(g,n)=>{for(let i=0;i<Math.round(n/dt);i++)g.step(dt)}
assert.equal(test.cap,3)
assert.equal(test.target('R'),-1)
assert.ok(test.launch(0))
advance(test,4.25)
assert.equal(test.cols[0].length,4)
assert.equal(test.road.length,1)
assert.equal(test.redLeft(0),2)
assert.equal(test.launch(0),false)
assert.ok(test.launch(2))
assert.equal(test.redLeft(0),1)
advance(test,7)
assert.equal(test.lockLeft(0),0)
assert.ok(test.cleared>=2)
assert.equal(test.redLeft(0),1,'time alone must not switch a signal')
assert.ok(test.launch(1))
assert.equal(test.redLeft(0),0)
count(test)

// After the two short lanes empty, the last lane should be able to fire twice in a row.
const lights=new Game({...demo,levels:[{...first,gates:undefined,signals:[0,2,0],ringLimit:8}]})
for(const i of [0,0,2,2,1,1,1]){
  assert.ok(lights.launch(i))
  advance(lights,.4)
  count(lights)
}
advance(lights,12)
assert.equal(lights.status,'won')
for(const changes of [{gates:[1,1,1,1,1]},{gates:[1,0,0,0,5]},{signals:[-1,0,0]},{signals:[0,3,0]},{ringLimit:0},{signals:[1]}]){
  assert.throws(()=>validate({...demo,levels:[{...first,...changes}]}))
}
console.log('Gate entry, alternate dispatch, last-lane relief and validation passed')
