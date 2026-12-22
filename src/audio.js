// A little D-major coastal theme. Each bar has a bass note, a keyboard voicing,
// and eight (slightly swung) melody slots. Zero leaves space between phrases.
const chords = {
  D:[38,54,57,61,64], Bm:[35,50,54,57,62], G:[43,54,57,59,62],
  A:[45,55,59,61,66], Fsm:[42,52,57,61,64], Em:[40,55,59,62,66],
  Df:[42,50,57,62,64], Gm:[43,52,58,62,67]
}
const song = [
  ['D',  [0,0,69,71,0,73,0,76]],
  ['Bm', [74,0,0,69,66,0,0,0]],
  ['G',  [0,66,67,0,71,69,0,66]],
  ['A',  [64,0,0,0,0,64,66,67]],
  ['Fsm',[69,0,0,73,76,0,0,73]],
  ['Bm', [74,0,71,0,0,0,69,66]],
  ['Em', [67,0,0,71,66,0,64,0]],
  ['A',  [0,0,0,0,0,0,64,69]],
  ['G',  [71,0,0,74,0,71,69,0]],
  ['Df', [66,0,0,0,64,66,69,0]],
  ['Em', [67,0,71,0,74,0,0,71]],
  ['A',  [0,69,0,66,64,0,0,0]],
  ['Fsm',[0,0,69,73,0,71,69,0]],
  ['Bm', [66,0,0,0,0,62,66,0]],
  ['G',  [67,0,0,66,0,64,62,0]],
  ['A',  [64,0,0,0,0,0,0,0]],
  ['D',  [0,0,0,0,0,0,0,0]],
  ['Df', [0,0,0,0,0,0,62,64]],
  ['G',  [67,0,0,71,0,0,69,0]],
  ['Gm', [70,0,0,67,64,0,0,0]],
  ['Df', [66,0,0,69,0,0,73,0]],
  ['Bm', [71,0,0,69,0,66,0,0]],
  ['Em', [64,0,67,0,71,0,0,67]],
  ['A',  [0,66,64,0,0,61,0,0]]
]
const beat=60/98
const sfxTrim=.72 // Leave room for several one-shots in a chain reaction.
const scenes={home:1,game:.65,garage:.85,pause:.31}
const level=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0
const pitch=n=>2**(n/12)
const jingles={
  start:[62,69,74], clear:[69,74,78], lift:[57,62], gate:[74,81], tool:[66,71,74],
  won:[62,66,69,74,0,78,76,81], stuck:[64,61,57], erase:[74,76,78,81]
}

// Generate short dry instrument samples once. Playback is handled by the
// browser's audio thread, independent of rendering frequency and replay speed.
function instruments(ctx){
  const rate=24000, tau=2*Math.PI, {sin,exp}=Math
  function sample(note,duration,attack,wave){
    const buffer=ctx.createBuffer(1,Math.ceil(duration*rate),rate)
    const data=buffer.getChannelData(0), hz=440*pitch(note-69)
    for(let i=0;i<data.length;i++){
      const t=i/rate
      data[i]=wave(t,t*tau*hz)*Math.min(1,t/attack,(duration-t)/.032)
    }
    return {buffer,note}
  }
  const keys=sample(57,2.2,.009,(t,w)=>exp(-1.52*t)*(
    .69*sin(w+.18*exp(-6*t)*sin(2*w))+.18*sin(1.003*w)+.105*exp(-5*t)*sin(2*w)))
  const mallet=sample(69,1.7,.005,(t,w)=>
    .76*exp(-3.05*t)*sin(w)+.1*exp(-5*t)*sin(w*1.004)+.11*exp(-24*t)*sin(w*4.01))
  const bass=sample(40,1.65,.011,(t,w)=>exp(-2.15*t)*(
    .69*sin(w)+.23*sin(2*w)+.07*exp(-7*t)*sin(3*w)))
  const kick=sample(40,.25,.004,t=>.88*exp(-17*t)*sin(tau*58*t+7.4*(1-exp(-72*t))))
  let previous=0
  const brush=sample(69,.16,.003,t=>{
    const noise=Math.random()*2-1
    const v=noise-previous
    previous=noise
    return v*.48*exp(-31*t)
  })
  return {keys,mallet,bass,kick,brush}
}

function ramp(ctx,node,value,seconds){
  const p=node.gain,t=ctx.currentTime
  p.cancelScheduledValues(t)
  p.setValueAtTime(p.value,t)
  p.linearRampToValueAtTime(value,t+seconds)
}

export class GameAudio{
  constructor(){
    this.music=.5
    this.sfx=.7
    this.scene='home'
    this.last={}
    this.bar=0
    this.slot=0
    this.next=0
    this.hidden=()=>typeof document!=='undefined'&&document.hidden
    if(typeof document!=='undefined'){
      document.addEventListener('visibilitychange',()=>{
        if(!this.ctx)return
        if(this.hidden()){
          clearTimeout(this.timer)
          this.sleeping=true
          this.master.gain.cancelScheduledValues(this.ctx.currentTime)
          this.master.gain.value=0
          this.ctx.suspend().catch(()=>{})
        }else this.unlock()
      })
    }
  }
  unlock(){
    try{
      if(this.hidden())return
      if(!this.ctx||this.ctx.state==='closed'){
        const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
        if(!Audio)return
        const ctx=new Audio()
        this.bank=instruments(ctx)
        this.master=ctx.createGain()
        this.master.gain.value=0
        this.master.connect(ctx.destination)
        this.track=ctx.createGain()
        this.effects=ctx.createGain()
        this.track.connect(this.master)
        this.effects.connect(this.master)
        this.keys=ctx.createGain()
        this.keys.connect(this.track)
        // Quiet room reflections only for pitched parts, never for UI sounds.
        for(const [time,pan] of [[.124,-.48],[.224,.48]]){
          const delay=ctx.createDelay(),wet=ctx.createGain()
          delay.delayTime.value=time
          wet.gain.value=.094
          this.keys.connect(delay).connect(wet)
          if(ctx.createStereoPanner){
            const stereo=ctx.createStereoPanner()
            stereo.pan.value=pan
            wet.connect(stereo).connect(this.track)
          }else wet.connect(this.track)
        }
        this.ctx=ctx
        this.last={}
        this.next=ctx.currentTime+.04
        this.track.gain.value=0
        this.effects.gain.value=this.sfx*sfxTrim
        this.mix(this.music,this.sfx)
        ctx.onstatechange=()=>this.schedule()
      }
      if(this.sleeping||!this.master.gain.value)ramp(this.ctx,this.master,.93,.058)
      this.sleeping=false
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
      if(!this.timer)this.schedule()
    }catch{ /* Audio may be disabled by the host. Gameplay remains available. */ }
  }
  mix(music,sfx){
    this.music=level(music)
    this.sfx=level(sfx)
    if(!this.ctx)return
    ramp(this.ctx,this.track,this.music*scenes[this.scene],this.music ? .16 : .022)
    ramp(this.ctx,this.effects,this.sfx*sfxTrim,.018)
    this.schedule()
  }
  mode(scene){
    if(!Object.prototype.hasOwnProperty.call(scenes,scene))return
    this.scene=scene
    if(this.ctx)ramp(this.ctx,this.track,this.music*scenes[scene],this.music ? .24 : .022)
  }
  note(bus,sound,n,at,duration,volume,slide=0){
    const ctx=this.ctx,{buffer,note}=this.bank[sound]
    const src=ctx.createBufferSource(),env=ctx.createGain()
    src.buffer=buffer
    src.playbackRate.setValueAtTime(pitch(n-note),at)
    if(slide)src.playbackRate.exponentialRampToValueAtTime(pitch(n-note+slide),at+duration)
    env.gain.setValueAtTime(volume,at)
    env.gain.setValueAtTime(volume,at+duration*.7)
    env.gain.linearRampToValueAtTime(0,at+duration)
    src.connect(env).connect(bus)
    src.start(at)
    src.stop(at+duration+.001)
  }
  arrange(){
    const at=this.next,i=this.slot,b=this.bar
    const [key,line]=song[b], [root,...voicing]=chords[key]
    const quiet=b>=16&&b<20
    if(i===0||i===4){
      const low=i===0?root:(b%2?root+7:root+12)
      this.note(this.track,'bass',low,at,beat*1.55,i===0 ? .19 : .116)
      if(!quiet)this.note(this.track,'kick',40,at,.24,i===0 ? .118 : .077)
    }
    if(quiet){
      this.note(this.keys,'keys',voicing[[0,1,2,3,2,1,3,1][i]],at,beat*1.46,.114)
    }else if(i===0||i===(b%2?3:5)){
      voicing.forEach((n,j)=>this.note(this.keys,'keys',n,at+j*.009,beat*(i===0?1.65:.98),i===0 ? .079 : .059))
    }
    if(line[i])this.note(this.keys,'mallet',line[i],at+.014,beat*1.6,i%2 ? .122 : .155)
    if(!quiet){
      if(i===2||i===6)this.note(this.track,'brush',51,at,.18,.072)
      if(i%2)this.note(this.track,'brush',65,at,.104,.027)
    }
    this.next+=beat*(i%2 ? .445 : .555)
    this.slot=(i+1)%8
    if(!this.slot)this.bar=(b+1)%song.length
  }
  schedule(){
    clearTimeout(this.timer)
    this.timer=null
    if(!this.music||this.hidden()||this.ctx?.state!=='running')return
    const now=this.ctx.currentTime
    if(this.next<now)this.next=now+.035
    while(this.next<now+.48)this.arrange()
    this.timer=setTimeout(()=>this.schedule(),150)
  }
  play(key){
    if(!this.ctx||!this.sfx||this.hidden()||this.ctx.state==='closed')return
    const at=this.ctx.currentTime+.004
    const interval=({click:.04,launch:.14,park:.18,clear:.24,lift:.2})[key]??.11
    if(at-(this.last[key]??-1)<interval)return
    this.last[key]=at
    const hit=(...args)=>this.note(this.effects,...args)
    if(key==='click')hit('mallet',74,at,.078,.13,-4)
    else if(key==='park')hit('keys',57,at,.111,.115,-4)
    else if(key==='launch'){
      hit('keys',48,at,.21,.135,10)
      hit('brush',47,at,.19,.09)
    }else if(Object.prototype.hasOwnProperty.call(jingles,key)){
      const space=key==='won' ? .118 : key==='stuck' ? .15 : .081
      jingles[key].forEach((n,i)=>{
        if(n)hit('mallet',n,at+i*space,key==='won' ? .65 : .38,key==='lift' ? .138 : .195)
      })
      if(key==='won')hit('keys',50,at,.89,.15)
    }
  }
}
