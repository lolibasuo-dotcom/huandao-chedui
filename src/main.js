import {Game,validate,census,cx} from './sim.js'
import {View,models} from './view.js'
import {createTitleWorld} from './titleworld.js'
import {GameAudio} from './audio.js'
import {icon} from './icons.js'
import defaults from '../config/game.json'
import replay from '../config/replay.json'
import reference from '../config/reference.json'
import referenceReplay from '../config/reference-replay.json'
import {readWorkbook} from './workbook.js'
import {initial,loadProfile,saveProfile,loadRun,saveRun} from './profile.js'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const set=(s,v)=>{if($(s).textContent!==String(v))$(s).textContent=v}
const bind=(s,fn)=>$(s).onclick=fn
const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const names=['拉力小钢炮','复古小巴','疾风跑车']
const colors=['#f43e35','#10cba4','#ffbd12','#487cfa','#ff77af','#9d61ff','#f5efdc','#263651']
const lanes=['左','中','右']
function guide(){
  const l=game.level
  if(l.signals?.some(Boolean)&&l.id===5)return '遇到红灯，先从其他车道发车'
  if(l.gates?.some(Boolean)){
    const need=Math.min(...l.gates.filter(Boolean))
    const limit=l.ringLimit??cfg.rules.ringLimit
    if(l.id===4)return '先消除 '+need+' 组，打开闸门'
    if(l.id===6)return '锁上数字是开闸还差的组数'
    if(l.signals?.includes(2)&&l.id===7)return '红灯显示 2 时，其他车道先发两辆'
    return '环路限 '+limit+' 辆，先消 '+need+' 组开闸'
  }
  if(l.lifts.flat().length)return '黄黑框内的车消除后，还有补车'
  if(l.board.some(str=>/[a-z]/.test(str)))return '问号车到列尾时翻开'
  return l.id===1?'同色凑满 5 辆就能消除':'满列挤出的车会继续绕行'
}
const themes={park:'晴日公园',harbor:'海港黄昏'}
const audio=new GameAudio()
const profile=loadProfile(defaults),prefs=profile.prefs
let state=profile
let cfg=defaults,game,view,title,idx=state.last,theme='park',run=null,route
let page='home',origin,modalBack=null,returnDialog,auto=false,practice=false,ptr=0,speed=2,clock=0,dirty=1,toastTimer
let selected=0,paint=0,held=false,drag,moved=0,last=performance.now(),lastDraw=0,lastSave=0,needsSave=false
let notice='',noticeTimer
const open=()=>!$('#mask').hidden
const changed=()=>{dirty=.5}
const unlocked=()=>state.ratings.filter(Boolean).length
function toast(v){
  clearTimeout(toastTimer);set('#toast',v);$('#toast').hidden=false
  toastTimer=setTimeout(()=>$('#toast').hidden=true,2100)
}
function updateSound(){
  audio.mix(prefs.music/100,prefs.sfx/100)
  audio.mode(open()?'pause':page)
}
function checkpoint(){
  if(cfg===defaults){
    saveProfile(profile)
    saveRun(run)
  }
  needsSave=false
}
function showPage(name){
  $('#toast').hidden=true
  page=name
  $('#home').hidden=name!=='home'
  $('#hud').hidden=name!=='game'
  $('#showroom').hidden=name!=='garage'
  view.showroom(name==='garage')
  closeDialog();changed()
}
function closeDialog(){
  $('#mask').hidden=true;modalBack=null
  $('#panel').replaceChildren()
  $('#home').inert=$('#hud').inert=$('#showroom').inert=false
  updateSound();changed()
}
function dialog(kind,label,content,back=closeDialog,header=''){
  $('#toast').hidden=true
  const p=$('#panel')
  $('#mask').hidden=false
  $('#home').inert=$('#hud').inert=$('#showroom').inert=true
  modalBack=back;p.className=kind
  p.innerHTML=(back?'<button id="dismiss" aria-label="关闭">'+icon('close')+'</button>':'')+header+'<h2 id="dialogTitle">'+label+'</h2>'+content
  p.scrollTop=0
  if(back)bind('#dismiss',back)
  updateSound()
}
function stars(n){
  return '<span class="stars">'+[1,2,3].map(i=>'<b class="'+(i<=n?'lit':'')+'">'+icon('star')+'</b>').join('')+'</span>'
}
function applyOptions(){
  saveProfile(profile);updateSound()
  view.showTags=prefs.tags;view.eco=prefs.eco
  view.reset();view.resize()
  if(page==='game'){updateHud();view.render(game,0)}
  if(page==='garage')view.render(null,0)
  if(page==='home')drawHome(performance.now())
  changed()
}
function settings(back=closeDialog){
  const slider=(k,ico,label)=>'<div class="setting-line"><label for="'+k+'"><b>'+icon(ico)+'</b>'+label+'</label><input type="range" id="'+k+'" min="0" max="100" value="'+prefs[k]+'"><output for="'+k+'">'+prefs[k]+'%</output></div>'
  const toggle=(k,ico,label)=>'<div class="setting-line"><label id="label-'+k+'" for="'+k+'"><b>'+icon(ico)+'</b>'+label+'</label><button id="'+k+'" class="toggle" role="switch" aria-labelledby="label-'+k+'" aria-checked="'+prefs[k]+'"><i></i></button></div>'
  dialog('options','游戏设置',
    '<div class="pref-list">'+slider('music','music','背景音乐')+slider('sfx','sound','游戏音效')+
    toggle('tags','car','车色文字标记')+toggle('hints','bulb','出车提示')+toggle('eco','boost','省电模式')+'</div>'+
    '<div class="row"><button class="secondary" id="resetPref">恢复默认</button><button id="prefBack" class="action">完成</button></div>',back)
  for(const key of ['music','sfx']){
    const el=$('#'+key)
    el.oninput=()=>{
      prefs[key]=+el.value;el.nextElementSibling.textContent=el.value+'%'
      el.style.setProperty('--val',el.value+'%')
      audio.mix(prefs.music/100,prefs.sfx/100);saveProfile(profile)
    }
    el.onchange=()=>{if(key==='sfx')audio.play('park')}
    el.style.setProperty('--val',el.value+'%')
  }
  for(const key of ['tags','hints','eco'])bind('#'+key,()=>{
    prefs[key]=!prefs[key]
    $('#'+key).setAttribute('aria-checked',prefs[key])
    applyOptions()
  })
  bind('#resetPref',()=>{Object.assign(prefs,initial);applyOptions();settings(back);toast('已恢复默认设置')})
  bind('#prefBack',back)
}
function help(back=closeDialog,tools=false){
  const how=[
    ['car','点击下方队首发车','小车逆时针绕行，优先停到同色列。没有同色就找空列。'],
    ['flag','凑齐 5 辆同色车','整列同色即消除。满列进车时，最后一辆会被挤回环路。'],
    ['bulb','留意问号和黄黑框','问号车到列尾或候车队首时揭晓。黄黑框里的车消完会补车，点列底黄灯查看剩余批次。'],
    ['lock','消除开闸','锁上的数字表示还要消除几组。闸门打开前，即使车色相同也不能驶入。'],
    ['traffic','红灯时换道发车','红灯数字表示其他车道还要发几辆。若剩余车道全红，等待最短的车道自动放行。'],
    ['boost','环路满了先等等','车流还能继续。实在堵住了，可以使用道具或重新挑战。']
  ]
  const props=[
    ['move','移出','把环路中的一辆车移到候车队尾。'],
    ['shuffle','刷新','重新打乱车辆的候车顺序。'],
    ['clear','消色','按场上和队首的明牌统计数量，把最常见的车色从整关移除。'],
    ['plus','扩容','点环路计数旁的加号，本关多一个环路位置。']
  ]
  dialog('instructions',tools?'道具用法':'怎么玩',
    '<div class="how">'+(tools?props:how).map(([ic,a,b])=>'<div><b>'+icon(ic)+'</b><div><strong>'+a+'</strong><p>'+b+'</p></div></div>').join('')+'</div>'+
    '<p>'+(tools?'不用道具获三星，用一次获两星，用两次或以上获一星。':'按 1、2、3 发车，按空格暂停。')+'</p><div class="row"><button class="secondary" id="more">'+(tools?'基本规则':'道具用法')+'</button><button id="gotIt" class="action">知道了</button></div>',back)
  bind('#more',()=>help(back,!tools));bind('#gotIt',back)
}
function choose(back=closeDialog){
  const items=cfg.levels.map((l,i)=>{
    const saved=run?.fired&&run?.level.id===l.id
    const current=page==='game'?idx===i:state.last===i
    const {total,groups}=census(l)
    const detail=total+' 辆 · '+groups+' 组'
    return '<button class="pick '+l.scene+(current?' current':'')+'" data-level="'+l.id+'" aria-label="第 '+l.id+' 关 '+esc(l.name)+' '+detail+'"><span class="level-number">'+String(l.id).padStart(2,'0')+'</span><strong>'+esc(l.name)+'</strong><small>'+detail+'</small>'+(saved?'<span class="ongoing">继续本关</span>':stars(state.ratings[i]))+'</button>'
  }).join('')
  dialog('chooser','选择关卡','<p>已通关 '+unlocked()+' / '+cfg.levels.length+'　 ·　 共获得 '+state.ratings.reduce((a,b)=>a+b,0)+' 颗星</p><div class="level-grid">'+items+'</div>',back)
  $$('.pick').forEach((el,i)=>el.onclick=()=>{
    if(run?.level.id===cfg.levels[i].id)resume()
    else if(run?.fired)confirmStart('切换关卡','切换后将放弃第 '+run.level.id+' 关的本次进度。',()=>start(i),()=>choose(back))
    else start(i)
  })
}
function confirmStart(title,desc,yes,no){
  dialog('confirm',title,'<p>'+desc+'</p><div class="row"><button class="secondary" id="cancel">取消</button><button class="action" id="accept">确定</button></div>',no)
  bind('#cancel',no);bind('#accept',yes)
}
function showHome(){
  if(run?.status!=='playing')run=null
  if(run&&!run.fired)run=null
  if(run)state.last=cfg.levels.findIndex(l=>l.id===run.level.id)
  checkpoint()
  title.setCar(models[state.model],colors[state.paint])
  title.resize(innerWidth,innerHeight)
  showPage('home');auto=false;practice=false
  set('#bank',state.coins);set('#completed',unlocked()+' / '+cfg.levels.length)
  set('#startLevel','第 '+cfg.levels[state.last].id+' 关 · '+cfg.levels[state.last].name)
  set('#startLabel',run?'继续游戏':'开始游戏')
  drawHome(performance.now())
}
function drawHome(t){
  title.update(t/1000)
  view.renderer.render(title.scene,title.camera)
}
function enter(){
  notice=''
  clearTimeout(noticeTimer)
  view.reset();view.setTheme(theme)
  showPage('game');updateHud()
  view.render(game,0);audio.play('start')
}
function resume(){
  if(!run)return start(state.last)
  game=run;idx=cfg.levels.indexOf(game.level)
  if(idx<0)return start(state.last)
  auto=practice=false;ptr=0;clock=0
  theme=game.theme||game.level.scene
  enter()
}
function start(n,play=false,keepTheme=false){
  idx=n;auto=practice=play;ptr=0;clock=0;speed=2
  if(!keepTheme)theme=cfg.levels[n].scene
  game=new Game(cfg,n,event)
  if(!play){state.last=idx;run=game;checkpoint()}
  enter()
}
function updateHud(){
  set('#money',state.coins);set('#rank',unlocked()+'/'+cfg.levels.length)
  set('#level','第 '+game.level.id+' 关')
  set('#count',game.road.length+'/'+game.cap)
  $('#capacity').classList.toggle('full',game.road.length>=game.cap)
  $('#capacity i').hidden=!game.tools.expand
  set('#progress',game.cleared+' / '+game.total+' 组')
  set('#remaining','剩 '+(game.total-game.cleared)*5+' 辆')
  $('#fill').style.width=(100*game.cleared/game.total)+'%'
  $('#hint').hidden=!!(auto||game.fired||!prefs.hints)
  set('#guide',notice||guide())
  $('#guide').hidden=!!(auto||(game.fired&&!notice)||!prefs.hints)
  $('#speed').hidden=!practice
  set('#speed',auto?'演示 ×'+speed:'练习中')
  $('#speed').disabled=!auto
  for(const b of $$('[data-tool]')){
    const num=game.tools[b.dataset.tool];b.disabled=!num
    b.querySelector('i').textContent=num
  }
  $$('#locks button').forEach((b,i)=>{
    const n=game.lockLeft(i)
    b.hidden=!n
    b.querySelector('span').textContent=n
    b.setAttribute('aria-label','第 '+(i+1)+' 列再消除 '+n+' 组开闸')
  })
  $$('#reserves button').forEach((b,i)=>{
    const n=game.lifts[i].length
    b.hidden=!n
    if(n&&b.dataset.n!==String(n)){
      b.dataset.n=n
      b.innerHTML='<b>'+'<i></i>'.repeat(Math.min(n,5))+'</b>'
      b.setAttribute('aria-label','第 '+(i+1)+' 列剩 '+n+' 批补车')
    }
  })
  $$('#queue button').forEach((b,i)=>{
    const n=game.queues[i].length, red=game.redLeft(i)
    b.disabled=!n
    b.classList.toggle('red',red>0)
    b.querySelector('.lane-total').textContent=n
    b.querySelector('.red-left').textContent=red
    b.setAttribute('aria-label',lanes[i]+'道剩 '+n+' 辆，'+(red?'其他车道先发 '+red+' 辆':'点击发车'))
  })
  $('#demo b').innerHTML=icon(auto?'pause':'play')
  set('#demo span',auto?'接管':'演示')
}
function success(){
  const lv=game.level.id
  const used=Object.keys(game.tools).reduce((a,k)=>a+cfg.tools[k]-game.tools[k],0)
  const award=Math.max(1,3-used)
  const first=!state.ratings[idx]
  if(!practice){
    if(first)state.coins+=cfg.economy.reward
    state.ratings[idx]=Math.max(award,state.ratings[idx])
    state.last=(idx+1)%cfg.levels.length
    if(idx===cfg.levels.length-1&&state.ratings.includes(0))state.last=state.ratings.indexOf(0)
    run=null;checkpoint()
  }
  const all=unlocked()===cfg.levels.length
  const lastLevel=idx===cfg.levels.length-1
  const next=practice?(run?.fired?'继续本关':'挑战本关'):lastLevel?(all?'查看全部关卡':'挑战未过关卡'):'下一关'
  const winTitle=practice?(auto?'演示完成':'练习完成'):(first&&all?'十关全通！':'通关成功')
  const reward=practice?'<p>演示和接管练习不计入通关记录</p>':
    (stars(award)+'<p class="reward">'+(first?icon('coin')+' +'+cfg.economy.reward+'　':'')+'已通关 '+unlocked()+' / '+cfg.levels.length+'</p>')
  dialog('victory',winTitle,'<p>第 '+lv+' 关 · '+esc(game.level.name)+' · 清除 '+game.cleared+' 组</p>'+reward+
    '<button class="action" id="next">'+next+'</button><div class="row"><button class="secondary" id="again">再来一次</button><button class="secondary" id="returnHome">回主界面</button></div>',null,'<div class="badge">'+icon('trophy')+'</div>')
  bind('#next',()=>{
    if(practice&&run?.fired&&run.level.id===lv)resume()
    else if(practice)start(idx)
    else if(lastLevel&&all){showHome();choose()}
    else start(state.last)
  })
  bind('#again',()=>start(idx,practice));bind('#returnHome',showHome)
  auto=false
}
function event(k,i,n){
  audio.play(k);changed()
  if(k==='clear')view.burst(i)
  if((k==='score'||k==='erase')&&game.level.gates){
    const before=game.cleared-(k==='score'?1:n/5)
    const opened=game.level.gates.flatMap((t,j)=>t>before&&t<=game.cleared?[j+1]:[])
    if(opened.length){
      audio.play('gate')
      clearTimeout(noticeTimer)
      notice='第 '+opened.join('、')+' 列闸门已打开'
      noticeTimer=setTimeout(()=>{notice='';$('#guide').hidden=true},1650)
    }
  }
  if(k==='erase')toast('已消除 '+n+' 辆'+cfg.colors[i][0]+'车')
  if(k==='launch'&&prefs.hints&&game.level.id===5&&game.redLeft(i)&&!game.shownSignal&&!auto){
    game.shownSignal=true
    toast(lanes[i]+'道红灯，换条车道发 '+game.redLeft(i)+' 辆就能通行')
  }
  if(k==='won')success()
  if(k==='stuck'){
    auto=false
    if(!practice){run=null;checkpoint()}
    const choices=[]
    if(game.tools.expand&&game.queues.some(q=>q.length))choices.push(['expand','环路扩容 +1'])
    if(game.tools.move&&game.road.length)choices.push(['move','移出一辆'])
    if(game.tools.clear)choices.push(['clear','使用消色'])
    dialog('stuck','环路堵住了','<p>目前没有车能入列。'+(choices.length?'用道具腾出空间，或重新挑战。':'换个发车顺序再试一次。')+'</p>'+
      choices.map(([key,t],i)=>'<button class="'+(i===0?'action':'secondary')+'" id="rescue-'+key+'">'+t+'</button>').join('')+
      '<div class="row"><button class="secondary" id="again">重新挑战</button><button class="secondary" id="returnHome">回主界面</button></div>',null)
    choices.forEach(([key])=>bind('#rescue-'+key,()=>useTool(key)))
    bind('#again',()=>start(idx,false,true));bind('#returnHome',showHome)
  }
  if(['launch','park','score','tool','won','stuck'].includes(k)){
    updateHud();if(!practice)needsSave=true
  }
}

function launch(i){
  if(page!=='game'||open()||game.status!=='playing')return
  if(!game.queues[i].length)return
  if(game.redLeft(i)){toast(lanes[i]+'道红灯，其他车道还要发 '+game.redLeft(i)+' 辆');return}
  if(auto){auto=false;updateHud();toast('已接管演示，本次为练习')}
  if(game.road.length>=game.cap){toast('环路已满，等车辆入列或点 + 扩容');return}
  if(!game.launch(i)&&game.queues[i].length)toast('稍等，上一辆车正在入场')
}
function useTool(k){
  if(!game.tool(k)){
    if(!game.tools[k])toast('本关次数已用完')
    else toast(({move:'环路上还没有车',shuffle:'候车不足两辆',clear:'等当前车辆停稳后再消色'})[k])
    return
  }
  closeDialog();auto=false
  if(!practice){run=game;checkpoint()}
  updateHud()
  if(k!=='clear')toast(({expand:'环路上限已增至 '+game.cap,move:'一辆车已退回队尾',shuffle:'候车顺序已刷新'})[k])
}
function changeScene(){
  theme=theme==='park'?'harbor':'park'
  game.theme=theme
  view.setTheme(theme);closeDialog();toast(themes[theme])
}
function demo(){
  if(auto){auto=false;updateHud();closeDialog();toast('已接管演示，本次为练习');return}
  const level=cfg.levels[idx]
  const layout=l=>JSON.stringify([l.board,l.queues,l.lifts,l.gates??[0,0,0,0,0],l.signals??[0,0,0],l.ringLimit??cfg.rules.ringLimit])
  const ref=reference.levels.find(l=>l.id===level.id)
  if(layout(level)===layout(defaults.levels[idx]))route=replay[level.id]
  else if(ref&&layout(level)===layout(ref))route=referenceReplay[level.id]
  else {toast('自定义车序或机关没有配套演示');return}
  start(idx,true,true)
}
function restart(){
  const go=()=>start(idx,false,true)
  if(game.fired||game.cleared)confirmStart('重新开始？','当前关卡将从头再来，道具次数也会恢复。',go,open()?pause:closeDialog)
  else go()
}
function pause(){
  checkpoint()
  dialog('pause-menu','游戏暂停','<p>第 '+game.level.id+' 关　'+esc(game.level.name)+'</p>'+
    '<button id="continue" class="action">继续游戏</button>'+
    '<div class="quick">'+[
      ['options','gear','设置'],['choose','flag','选关'],['info','help','玩法'],
      ['garage','garage','车库'],['scene','map','换景'],['demo','play',auto?'接管':'演示']
    ].map(([k,ic,l])=>'<button id="p-'+k+'"><b>'+icon(ic)+'</b>'+l+'</button>').join('')+'</div>'+
    '<div class="row"><button class="secondary" id="p-restart">重新开始</button><button class="secondary" id="p-home">回主界面</button></div>'+
    '<div class="devrow"><button id="loadCfg">导入配置</button><button id="defaultCfg">恢复关卡配置</button></div>')
  bind('#continue',closeDialog);bind('#p-options',()=>settings(pause));bind('#p-choose',()=>choose(pause));bind('#p-info',()=>help(pause))
  bind('#p-home',showHome);bind('#p-garage',()=>openGarage(pause));bind('#p-scene',changeScene)
  bind('#p-demo',demo);bind('#p-restart',restart)
  bind('#loadCfg',()=>$('#file').click())
  bind('#defaultCfg',()=>confirmStart('恢复关卡配置？','重新载入内置十关并重开本关。保留你的通关记录。',()=>{
    cfg=defaults;state=profile;start(idx)
  },pause))
}
async function importConfig(file){
  if(!file)return
  try{
    const next=/\.xlsx$/i.test(file.name)?await readWorkbook(file,defaults):JSON.parse(await file.text())
    if(next.levels?.length===2&&next.levels[0].id===6&&next.levels[1].id===7){
      next.levels=defaults.levels.map(l=>next.levels.find(v=>v.id===l.id)||l)
    }
    validate(next)
    if(next.levels.length!==defaults.levels.length||next.levels.some((l,i)=>l.id!==i+1||!Object.prototype.hasOwnProperty.call(themes,l.scene)))throw Error('请保留第 1 至 10 关和已有场景名')
    for(const cls of ['rules','economy','tools'])for(const key of Object.keys(defaults[cls])){
      const value=next[cls]?.[key]
      if(!Number.isFinite(value)||value<0||(cls!=='rules'&&!Number.isSafeInteger(value)))throw Error('请检查 '+key)
    }
    checkpoint()
    cfg=next
    state={...profile,ratings:[...profile.ratings],coins:next.economy.coins+profile.ratings.filter(Boolean).length*next.economy.reward}
    start(idx);toast('已加载本地配置')
  }catch(e){toast('导入失败 · '+e.message)}
}
function select(i){
  selected=i
  $$('#switch button').forEach((b,j)=>b.classList.toggle('on',i===j))
  set('#carName',names[i]);repaint(i===state.model?state.paint:i)
}
function repaint(j){
  paint=j;view.displayModel(models[selected],colors[j])
  $$('#paints button').forEach((b,i)=>b.classList.toggle('on',i===j));changed()
}
function openGarage(back){
  origin=page;returnDialog=back
  view.yaw=2.54;moved=performance.now()
  select(state.model);showPage('garage')
  view.render(null,0)
}
function leaveGarage(equip){
  if(equip){
    profile.model=state.model=selected;profile.paint=state.paint=paint
    view.current=models[selected];saveProfile(profile)
    view.reset()
  }
  held=false
  if(origin==='home')showHome()
  else{showPage('game');view.render(game,0);if(returnDialog)returnDialog()}
  if(equip)toast(origin==='home'?'已换装 · '+names[selected]:'已换车型，局内车色按关卡分配')
}
function tick(t){
  const dt=Math.max(0,Math.min(.16,(t-last)/1000));last=t
  if(page==='home'){
    if(!open()&&t-lastDraw>=(prefs.eco?100:33)){drawHome(t);lastDraw=t}
  }else if(page==='garage'){
    if(!held&&t-moved>2200){view.yaw+=dt*.27;changed()}
    if(dirty>0)view.render(null,dt)
  }else if(!open()&&game.status==='playing'){
    const multi=auto?speed:1
    clock+=dt*multi
    while(clock>=1/120){
      if(auto){
        const step=route[ptr]
        if(step&&game.time>=step[0]&&game.launch(step[1]-1))ptr++
      }
      game.step(1/120);clock-=1/120
      if(game.status!=='playing')break
    }
    if(game.road.length||game.busy.some(Boolean)||view.FX.length)changed()
    if(dirty>0)view.render(game,dt*multi)
    if(needsSave&&t-lastSave>700){checkpoint();lastSave=t}
  }
  dirty-=dt
  requestAnimationFrame(tick)
}
function resize(){
  view.resize();title.resize(innerWidth,innerHeight)
  if(page==='home')drawHome(performance.now())
  else view.render(game,0)
  changed()
}
function keyboard(e){
  if(e.repeat)return
  if(e.key==='Escape'){
    e.preventDefault()
    if(open())modalBack?.()
    else if(page==='garage')leaveGarage(false)
    else if(page==='game')pause()
    return
  }
  if(open()||page==='garage')return
  if(page==='game'){
    if(e.code==='Space'){e.preventDefault();pause()}
    else if(/^[123]$/.test(e.key))launch(+e.key-1)
  }else if(e.key==='Enter'&&e.target===document.body)resume()
}
function init(){
  $$('[data-icon]').forEach(b=>b.innerHTML=icon(b.dataset.icon))
  validate(defaults)
  view=new View($('#world'));title=createTitleWorld()
  view.current=models[state.model];view.showTags=prefs.tags;view.eco=prefs.eco
  run=loadRun(Game,cfg,event)
  window.addEventListener('resize',resize)
  for(const key of ['pointerdown','keydown'])document.addEventListener(key,()=>audio.unlock())
  document.addEventListener('click',e=>{
    if(e.target.closest('button')&&!e.target.closest('#queue'))audio.play('click')
  },true)
  document.addEventListener('visibilitychange',()=>{
    last=performance.now()
    if(document.hidden){
      checkpoint()
      if(page==='game'&&!open()&&game.status==='playing'&&game.fired)pause()
    }
  })
  window.addEventListener('pagehide',checkpoint)
  bind('#homeSettings',()=>settings());bind('#homeHelp',()=>help());bind('#homeGarage',()=>openGarage())
  bind('#selectLevel',()=>choose());bind('#achievements',()=>choose());bind('#go',resume)
  bind('#stage',()=>choose());bind('#restart',restart);bind('#garage',()=>openGarage());bind('#theme',changeScene)
  bind('#help',()=>help());bind('#gameSettings',()=>settings());bind('#pause',pause);bind('#demo',demo)
  bind('#capacity',()=>useTool('expand'))
  bind('#speed',()=>{speed=speed===1?2:speed===2?4:1;updateHud()})
  bind('#back',()=>leaveGarage(false));bind('#equip',()=>leaveGarage(true))
  for(let i=0;i<5;i++){
    const b=document.createElement('button')
    b.style.setProperty('--x',cx(i))
    b.innerHTML=icon('lock')+'<span></span>'
    b.onclick=()=>toast('先消除其他列，还差 '+game.lockLeft(i)+' 组开闸')
    $('#locks').append(b)
    const bay=document.createElement('button')
    bay.style.setProperty('--x',cx(i))
    bay.onclick=()=>{
      const batches=game.lifts[i]
      toast('第 '+(i+1)+' 列还有 '+batches.length+' 批补车，共 '+batches.flat().length+' 辆')
    }
    $('#reserves').append(bay)
  }
  $$('#queue button').forEach((b,i)=>{
    b.innerHTML='<b class="lane-total"></b><b class="red-left"></b>'
    b.onclick=()=>launch(i)
  })
  $$('[data-tool]').forEach(b=>b.onclick=()=>useTool(b.dataset.tool))
  $$('#switch button').forEach((b,i)=>b.onclick=()=>select(i))
  colors.forEach((c,i)=>{
    const b=document.createElement('button')
    b.setAttribute('aria-label','车漆 '+(i+1));b.style.background=c;b.onclick=()=>repaint(i)
    $('#paints').append(b)
  })
  $('#world').onpointerdown=e=>{
    if(page==='garage'){held=true;drag=e.clientX;$('#world').setPointerCapture(e.pointerId)}
  }
  $('#world').onpointermove=e=>{if(held&&page==='garage'){view.yaw+=(e.clientX-drag)*.013;drag=e.clientX;changed()}}
  $('#world').onpointercancel=$('#world').onpointerup=()=>{held=false;moved=performance.now()}
  $('#file').onchange=e=>{importConfig(e.target.files[0]);e.target.value=''}
  document.addEventListener('keydown',keyboard)
  showHome()
  $('#boot').hidden=true
  requestAnimationFrame(tick)
}
try{init()}catch(e){
  $('#boot').innerHTML='<strong>停车场加载失败</strong><span>游戏需要 WebGL 2。请用新版浏览器打开，微信里可点右上角「…」选择在浏览器中打开。</span><button class="action">重新加载</button>'
  $('#boot').className='failed'
  bind('#boot button',()=>location.reload())
  console.error(e)
}
