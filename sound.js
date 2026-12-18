// A quiet, procedural score. Create no audio nodes until a user gesture.
export function createSound(button){
 const Audio=window.AudioContext||window.webkitAudioContext
 if(!Audio){
   button.hidden=true;button.style.display='none'
   return {view(){},cue(){},update(){}}
 }
 let ctx,bus,buffer,road,engine,motor,timer
 let enabled=false,inside=true,driving=false,last=-1,phase=0,opening=0
 let muted=false
 try{muted=localStorage.getItem('axiom-muted')==='yes'}catch{}
 function gain(to,level){
   const g=ctx.createGain();g.gain.value=level;g.connect(to);return g
 }
 function play(type,hz,end,volume,length,delay=0,attack=.018){
   if(!enabled||document.hidden)return
   const t=ctx.currentTime+delay,env=gain(bus,0)
   env.gain.setValueAtTime(0,t)
   env.gain.linearRampToValueAtTime(volume,t+attack)
   env.gain.exponentialRampToValueAtTime(.00001,t+length)
   const noise=type==='noise'
   const src=noise?ctx.createBufferSource():ctx.createOscillator()
   let freq
   if(noise){
     src.buffer=buffer;src.loop=true
     const f=ctx.createBiquadFilter();f.type='bandpass';f.Q.value=.72
     freq=f.frequency;src.connect(f);f.connect(env)
   }else{
     src.type=type;freq=src.frequency;src.connect(env)
   }
   freq.setValueAtTime(hz,t);freq.exponentialRampToValueAtTime(end,t+length)
   src.start(t);src.stop(t+length+.02)
   src.onended=()=>{src.disconnect();env.disconnect()}
 }
 function chord(){
   if(!enabled||document.hidden)return
   const tones=[[146.83,220,329.63,369.99],[110,164.81,246.94,329.63],[123.47,185,293.66,369.99],[98,146.83,220,329.63]][phase++%4]
   tones.forEach((f,i)=>play('sine',f,f*1.001,.024-i*.003,8.2,i*.19,2.1))
   play('sine',tones[2]*2,tones[2]*2,.008,2.7,2.5,.04)
 }
 function init(){
   ctx=new Audio()
   bus=gain(ctx.destination,0)
   buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
   const samples=buffer.getChannelData(0)
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
   const wind=ctx.createBufferSource()
   wind.buffer=buffer;wind.loop=true
   const filter=ctx.createBiquadFilter();filter.frequency.value=720
   road=gain(bus,0);wind.connect(filter);filter.connect(road);wind.start()
   engine=gain(bus,0)
   motor=ctx.createOscillator();motor.type='triangle';motor.frequency.value=78
   motor.connect(engine);motor.start()
 }
 function mix(){
   if(!ctx)return
   const active=enabled&&inside&&driving
   const t=ctx.currentTime
   engine.gain.setTargetAtTime(active?.038:0,t,.14)
   road.gain.setTargetAtTime(active?.085:0,t,.21)
 }
 function toggle(on){
   if(on&&!ctx)init()
   enabled=on
   clearInterval(timer)
   if(on){
     ctx.resume().catch(()=>toggle(false))
     bus.gain.setTargetAtTime(.72,ctx.currentTime,.045)
     chord();timer=setInterval(chord,5200)
   }else if(ctx){
     bus.gain.setTargetAtTime(0,ctx.currentTime,.025)
     setTimeout(()=>{if(!enabled)ctx.suspend()},130)
   }
   mix()
   button.setAttribute('aria-pressed',String(enabled))
   button.title=enabled?'Mute sound':'Enable sound'
   button.setAttribute('aria-label',button.title)
 }
 const events={
   scan:()=>{play('sine',310,920,.044,1.9,0,.79);play('noise',600,4800,.068,1.9,0,.68)},
   fault:()=>{for(const t of [0,.21])play('sine',740,610,.067,.32,t)},
   clear:()=>[440,554.37,659.25].forEach((f,i)=>play('sine',f,f,.06,1.18,i*.11)),
   vent:()=>play('noise',4500,980,.17,2.15,0,.24),
   lock:()=>{play('triangle',175,49,.16,.32);play('noise',3200,500,.23,.17,.035)},
   lift:()=>{play('triangle',102,186,.047,.94,0,.21);play('noise',450,1740,.11,1.02,0,.31)},
   gate:()=>{play('noise',260,95,.21,1.35,0,.27);play('triangle',113,58,.039,.96,0,.26)},
   wrench:()=>{for(let i=0;i<5;i++){play('noise',2600,690,.14,.12,i*.082);play('triangle',330,73,.06,.105,i*.082)}},
   start:()=>play('triangle',48,158,.069,1.25,0,.29)
 }
 function cue(name){if(enabled&&inside&&!document.hidden)events[name]?.()}
 function unlock(e){
   if(muted||enabled||button.contains(e.target)||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
   toggle(true)
   if(opening<2.8)cue('scan')
 }
 addEventListener('pointerdown',unlock,{passive:true})
 addEventListener('keydown',unlock)
 button.onclick=()=>{
   toggle(!enabled);muted=!enabled
   try{localStorage.setItem('axiom-muted',muted?'yes':'no')}catch{}
   if(enabled)cue(opening<2.8?'scan':'clear')
 }
 document.addEventListener('click',e=>{
   if(enabled&&!button.contains(e.target)&&e.target.closest('button,a,summary'))play('sine',560,320,.036,.13)
 })
 document.addEventListener('visibilitychange',()=>{
   if(enabled){if(document.hidden)ctx.suspend();else ctx.resume().catch(()=>toggle(false))}
 })
 const marks=[[.26,'fault'],[.47,'vent'],[1.04,'lift'],[1.17,'lock'],[1.26,'gate'],[1.69,'gate'],[1.82,'lock'],[2.12,'lift'],[2.46,'wrench'],[2.81,'lock'],[3.28,'wrench'],[3.64,'lift'],[3.88,'lock'],[4.04,'gate'],[4.19,'start']]
 return {cue,view(v){inside=v;button.classList.toggle('away',!v);mix()},
   update(p,drive,time){
     opening=time
     if(p!==last){
       if(enabled&&last>=0&&p-last<.48)for(const [at,key] of marks)if(last<at&&p>=at)cue(key)
       last=p
     }
     const next=drive&&(p<.87||p>4.22)
     if(driving!==next){driving=next;mix()}
     if(enabled&&next)motor.frequency.setTargetAtTime(84-40*Math.min(1,p<1?p:5-p)+3*Math.sin(ctx.currentTime*1.9),ctx.currentTime,.1)
   }}
}
