// A reproducible balancing aid, not a prediction of human pass rates.
import {readFileSync} from 'node:fs'
import {Game,census} from '../src/sim.js'
const cfg=JSON.parse(readFileSync('config/game.json','utf8'))
const trials=Number(process.argv[2]||250)
if(!Number.isSafeInteger(trials)||trials<1)throw Error('请输入正整数样本数')
function trial(index,seed,matchFirst){
  const random=()=> (seed=seed*48271%2147483647)/2147483647
  const g=new Game(cfg,index)
  let next=0
  const base=[.4,.68,1.1][seed%3]
  while(g.status==='playing'&&g.time<270){
    if(g.time>=next&&!g.cooldown&&g.road.length<g.cap){
      let choice=-1,best=-1
      for(let k=0;k<3;k++){
        const car=g.queues[k][0]
        if(!car||g.redLeft(k))continue
        const col=g.cols[g.target(car.c)]
        const score=random()+(matchFirst&&col?(col.length?2:1):0)
        if(score>best){choice=k;best=score}
      }
      if(choice>=0&&g.launch(choice))next=g.time+base*(1+random())
    }
    g.step(1/120)
  }
  return g.status==='won'
}
function rate(i,match){
  let wins=0
  for(let n=1;n<=trials;n++)wins+=trial(i,n*354127,match)
  return (100*wins/trials).toFixed(1)+'%'
}
console.log('每关每种策略各 '+trials+' 次，无道具。仅供设计对比。')
console.table(cfg.levels.map((l,i)=>({
  关卡:l.id,车数:census(l).total,发车:l.queues.join('').length,补车批次:l.lifts.flat().length,
  闸门:l.gates?.filter(Boolean).length||0,信号灯:l.signals?.filter(Boolean).length||0,
  环路上限:l.ringLimit??cfg.rules.ringLimit,
  随机发车:rate(i,false),优先同色:rate(i,true)
})))
