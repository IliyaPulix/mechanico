import {createSound} from './sound.js'
import {createJourney} from './journey.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import data from './assets/m4-light.glb'
const $=s=>document.querySelector(s), dialog=$('dialog'), article=$('article')
const services=[
 ['Engine & diagnostics','We read fault codes, check the cooling system, inspect the engine and trace the cause of warning lights or a loss of power.',0,.85,1.42],
 ['Brakes','We check pad thickness, rotors, calipers and brake fluid, then explain which parts need attention.',1.08,.38,1.43],
 ['Steering & suspension','We inspect shocks, springs and steering joints for wear and check wheel alignment.',.8,.72,-1.45],
 ['Tires & alignment','We inspect tread wear and tire pressure, then check balance and alignment.',1,.28,-1.46],
 ['Oil & maintenance','We check fluid levels and replace engine oil and filters according to the vehicle’s service schedule.',0,.52,1.9],
 ['Battery & electrical','We test battery condition, starter operation and charging output.',0,.8,-1.7],
 ['Air conditioning','We check cooling performance, airflow and the system for leaks.',0,1,.48],
 ['Transmission','We investigate shifting concerns and inspect transmission fluid and seals.',0,.38,0]
]
// Camera angle, elevation, body lift, wheel separation, zoom
const chapters=[
 ['BMW M4','Axiom / On the road','The drive','Drag to rotate · Scroll to explore','See what happens',.82,.125,0,0,1],
 ['OVERHEATING','High engine temperature','Breakdown','The M4 stops as steam escapes from under the hood.','Recover vehicle',.99,.18,0,0,.98],
 ['DIAGNOSTICS','02 / System scan','Inspection','Explore the engine, brakes, suspension and battery.','See repair',1.15,.20,0,0,.88],
 ['COOLING SYSTEM','03 / Workshop repair','Repair','A new radiator goes in while the front brakes are serviced.','Check repair',1.09,.24,0,1,.70],
 ['ALL CLEAR','04 / Final inspection','Verification','Temperature normal. Brakes checked.','Return to road',.5,.165,0,0,.97],
 ['ROAD READY','05 / Handover','Handover','Back on the road.','About Axiom',2.39,.14,0,0,1]
]
const symptoms=['Warning light','Brake vibration','Bumpy ride','Uneven tire wear','Oil change','Slow starting','Warm air','Rough shifts']
$('#symptoms').innerHTML=symptoms.map((s,i)=>'<button data-sign="'+i+'">'+s+'</button>').join('')
$('#symptoms').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 const row=$('#serviceRows').children[+b.dataset.sign]
 for(const other of $('#serviceRows').children)if(other!==row)other.open=false
 row.open=true
 row.querySelector('summary').focus({preventScroll:true})
 row.scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'})
}
let index=0, angle=0, drag, car, wheels=[], frame=0, ready=false
const state={yaw:.82,elev:.125,lift:0,split:0,zoom:1,p:0}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function open(html){article.innerHTML=html;if(!dialog.open)dialog.showModal()}
$('#close').onclick=()=>dialog.close()

const links=['about','services','process','visit','faq']
$('#menu').onclick=()=>open('<small>Axiom Motorworks</small><button data-step="0">BMW M4</button>'+links.map((id,i)=>'<button data-link="'+id+'">'+['About us','Services','Our process','Plan a visit','FAQ'][i]+'</button>').join('')+'<small><a href="credits.txt" target="_blank">Model credits</a></small>')
$('#serviceRows').innerHTML=services.map(([name,description],i)=>'<details><summary>'+name+'</summary><div><p>'+description+'</p><button class="pill" data-book="'+i+'">Plan a visit ↗</button></div></details>').join('')

function list(){open('<small>Workshop services</small>'+services.map(([name],i)=>'<button data-service="'+i+'">'+name+' ↗</button>').join(''))}
function detail(i){open('<small>Axiom Motorworks</small><h2>'+services[i][0]+'</h2><p>'+services[i][1]+'</p><button class="pill" data-book="'+i+'">Plan a visit ↗</button><button data-list>All services</button>')}
const form=$('#request'), fields=form.elements, pages=[...form.querySelectorAll('fieldset')]
const options=[...services.map(([name])=>name),'Help me decide']
$('#choices').innerHTML=options.map((name,i)=>'<label><input type="checkbox" name="job" value="'+i+'">'+name+'</label>').join('')
const jobs=[...fields.job]
let page=0
function syncJobs(){
 jobs[0].setCustomValidity(jobs.some(b=>b.checked)?'':'Choose a service or select Help me decide.')
}
function dateBounds(){
 const now=new Date()
 fields.day.min=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
 fields.year.max=now.getFullYear()+1
}
dateBounds()
function method(){
 const email=fields.method.value==='Email'
 fields.contact.type=email?'email':'tel'
 fields.contact.autocomplete=fields.contact.type
 if(email)fields.contact.removeAttribute('pattern')
 else fields.contact.pattern=String.raw`[+0-9 \(\)\-]{7,24}`
 $('#contactLabel').textContent=email?'Email address':'Phone number'
}
fields.method.onchange=()=>{fields.contact.value='';method()}
function summary(){
 return [
 ['Vehicle',[fields.year.value,fields.make.value,fields.model.value].join(' ')],
 ['Services',jobs.filter(b=>b.checked).map(b=>options[b.value]).join(', ')],
 ['Notes',fields.notes.value.trim()||'None'],
 ['Preferred visit',fields.day.value+' · '+fields.time.value],
 ['Name',fields.customer.value],
 [fields.method.value,fields.contact.value]
 ]
}
function display(step,move=true){
 page=step
 pages.forEach((f,i)=>{f.hidden=i!==step;f.disabled=i!==step})
 document.querySelectorAll('#progress li').forEach((li,i)=>{
  if(i===step)li.setAttribute('aria-current','step')
  else li.removeAttribute('aria-current')
 })
 $('#previous').hidden=!step
 $('#stepCount').textContent='Step 0'+(step+1)+' / 03'
 $('#continue').textContent=['Continue →','Review request →','Download summary ↓'][step]
 $('#status').textContent=''
 $('#clear').hidden=true
 if(step===2){
   $('#review').replaceChildren()
   summary().forEach(([name,value],i)=>{
     const row=document.createElement('div'), label=document.createElement('span'), info=document.createElement('b'), edit=document.createElement('button')
     label.textContent=name;info.textContent=value
     edit.type='button';edit.textContent='Edit';edit.setAttribute('aria-label','Edit '+name)
     edit.onclick=()=>display(i<3?0:1)
     row.append(label,info,edit);$('#review').append(row)
   })
 }
 if(move){
   const legend=pages[page].querySelector('legend')
   legend.tabIndex=-1;legend.focus({preventScroll:true})
   form.scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'})
 }
}
display(0,false)
function book(i){
 dialog.close()
 if(Number.isInteger(i)){
   jobs.at(-1).checked=false
   jobs[i].checked=true
 }
 display(0)
}
$('#previous').onclick=()=>display(page-1)
$('#clear').onclick=()=>{form.reset();method();display(0)}
$('#choices').onchange=e=>{
 if(e.target.checked){
   if(e.target===jobs.at(-1))jobs.slice(0,-1).forEach(b=>b.checked=false)
   else jobs.at(-1).checked=false
 }
 syncJobs()
}
form.onsubmit=e=>{
 e.preventDefault()
 dateBounds()
 syncJobs()
 for(const field of [fields.make,fields.model,fields.customer,fields.contact])field.value=field.value.trim()
 fields.contact.setCustomValidity(fields.method.value==='Phone'&&fields.contact.value.replace(/\D/g,'').length<7?'Enter a phone number with at least seven digits.':'')
 if(!form.reportValidity())return
 if(page<2)return display(page+1)
 if(fields.day.value<fields.day.min)return display(1)
 const text=['AXIOM MOTORWORKS','Service request · Draft only','No appointment booked or sent.','',...summary().map(([k,v])=>k+' — '+v)].join('\n')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
 link.download='Axiom-service-'+fields.day.value+'.txt'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 $('#status').textContent='Download requested. Keep this copy private. No booking was sent.'
 $('#clear').hidden=false
}
$('#book').onclick=()=>book()
$('#steps').innerHTML=chapters.map((c,i)=>'<button data-step="'+i+'" aria-label="'+c[2]+'"></button>').join('')
document.addEventListener('click',e=>{
 const d=e.target.closest('button')?.dataset
 if(!d)return
 if('step'in d){dialog.close();jump(+d.step)}
 if('link'in d){dialog.close();document.getElementById(d.link).scrollIntoView()}
 if('list'in d)list()
 if('service'in d)detail(+d.service)
 if('book'in d)book(+d.book)
})

const hero=$('#hero'),hotspots=$('#hotspots')
const sweep={progress:-1}
const sound=createSound($('#sound'))
const directLink=location.hash && document.getElementById(location.hash.slice(1))
const world=new T.Group()
let transitioning=true,opening=true
if(!directLink)scrollTo({top:0,behavior:'instant'})
hero.inert=true
$('#company').inert=true
function finishStep(){
 transitioning=false
 sweep.progress=-1
 $('#hotspots').style.visibility=''
 request()
}
function runScan(i){
 const check=i===4
 sound.cue('scan')
 const showResult=()=>{
   sound.cue(check?'clear':'fault')
   $('#label').textContent=check?'04 / Verified · 100%':'02 / Scan complete · 100%'
   $('#details').innerHTML=check?chapters[4][3]:'Cooling fault detected · Inspect the highlighted parts.　<button data-list>All services ↗</button>'
   $('h1').textContent=chapters[i][0]
   finishStep()
 }
 if(reduced)return showResult()
 $('h1').textContent=check?'VERIFYING':'DIAGNOSTICS'
 $('#details').textContent=check?'Checking temperature and brakes…':'Scanning vehicle systems…'
 sweep.progress=0
 gsap.to(sweep,{progress:1,duration:1.9,ease:'none',onUpdate(){
   $('#label').textContent=(check?'04 / Final check':'02 / System scan')+' · '+Math.floor(sweep.progress*100)+'%'
   request()
 },onComplete:showResult})
}
function jump(i){
 if(i<0||i>=chapters.length||transitioning)return
 if(scrollY>1)scrollTo({top:0,behavior:'instant'})
 if(i===index)return
 const [,,,,,yaw,elev,lift,split,zoom]=chapters[i]
 state.yaw+=angle
 angle=0
 state.yaw-=Math.round((state.yaw-yaw)/(2*Math.PI))*2*Math.PI
 transitioning=true
 drag=null
 const braking=index===0&&i===1&&!reduced
 const entering=index===1&&i===2&&!reduced
 const delay=braking ? .34 : entering ? .71 : 0
 $('#hotspots').style.visibility='hidden'
 if(entering){
   hero.classList.add('recovering')
   $('#name').textContent='Recovery'
   $('#label').textContent='Roadside assistance'
   $('h1').textContent='RECOVERY'
   $('#details').textContent='Wheel dollies lift the M4 with the engine off.'
   $('#next').textContent='Transferring to Bay 01'
 }
 if(!delay)go(i)
 else gsap.to('#copy > *,#details',{opacity:0,delay:braking ? .9 : 3.08,duration:.28,overwrite:true})
 gsap.to(state,{p:i,yaw,elev,lift,split,zoom,duration:reduced?0:braking?3.7:entering?4.8:[1.15,1.7,1.65,2.65,2.55,2.8][i],
  ease:entering?'none':'sine.inOut',onUpdate(){
   if(delay&&index!==i&&state.p>=i-1+delay){go(i);if(entering)$('#details').textContent='Arriving at Bay 01…'}
   request()
  },onComplete(){
   if(index!==i)go(i)
   if(i===2||i===4)runScan(i)
   else finishStep()
  }})
}
$('#back').onclick=()=>jump(index-1)
$('#forward').onclick=()=>jump(index+1)
$('#next').onclick=()=>index===5?$('#about').scrollIntoView({behavior:reduced?'instant':'smooth'}):jump(index+1)
function go(i){
 hero.classList.remove('recovering')
 index=i
 document.body.dataset.pose=i
 const [title,label,name,text,next]=chapters[i]
 $('h1').textContent=i===4&&!reduced?'VERIFYING':title
 $('#label').textContent=label
 $('#counter').textContent='0'+(i+1)
 $('#name').textContent=name
 $('#details').innerHTML=i===4&&!reduced?'Reassembling and checking systems…':i===2?text+'　<button data-list>All services ↗</button>':text
 $('#next').textContent=next
 $('#back').disabled=!i
 $('#forward').disabled=i===5
 document.querySelectorAll('#steps button').forEach((el,k)=>el.classList.toggle('active',k===i))
 $('#hotspots').innerHTML=(i===2?[0,1,2,5]:i===3?[0,1]:[]).map(k=>'<button aria-label="'+services[k][0]+'" data-service="'+k+'">+</button>').join('')

 if(!reduced)gsap.fromTo('#copy > *,#details',{opacity:0,y:10},{opacity:1,y:0,duration:.32,overwrite:true})
}
// Consume one gesture, including its momentum. At the final pose the page
// resumes native scrolling. Links and form controls always remain accessible.
let lastWheel=-Infinity,delta=0,touch
const canStep=dir=>transitioning||(dir>0?index<5:index>0)
addEventListener('wheel',e=>{
 if(dialog.open||scrollY>1||e.ctrlKey||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return
 const now=performance.now(),dir=Math.sign(e.deltaY)
 const tail=now-lastWheel<160
 if(!canStep(dir)&&!tail)return
 e.preventDefault()
 lastWheel=now
 if(transitioning){delta=null;return}
 if(!tail)delta=0
 if(delta===null)return
 delta+=e.deltaY*(e.deltaMode?40:1)
 if(Math.abs(delta)>=10){delta=null;jump(index+dir)}
},{passive:false})
hero.addEventListener('touchstart',e=>{
 touch=scrollY<=1&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY,used:transitioning}:null
},{passive:true})
hero.addEventListener('touchmove',e=>{
 if(!touch||e.touches.length!==1)return
 const dy=touch.y-e.touches[0].clientY
 if(Math.abs(dy)<=Math.abs(touch.x-e.touches[0].clientX))return
 const dir=Math.sign(dy)
 if(!touch.used&&!canStep(dir))return
 if(e.cancelable)e.preventDefault()
 if(!touch.used&&Math.abs(dy)>36){touch.used=true;drag=null;jump(index+dir)}
},{passive:false})
addEventListener('keydown',e=>{
 if(dialog.open||scrollY>1||e.altKey||e.ctrlKey)return
 const dir=['ArrowDown','PageDown'].includes(e.key)?1:['ArrowUp','PageUp'].includes(e.key)?-1:0
 if(dir&&canStep(dir)){e.preventDefault();if(!e.repeat)jump(index+dir)}
 if(!transitioning&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){angle+=e.key==='ArrowLeft'?-.18:.18;request()}
})
const stage=$('#stage')
stage.onpointerdown=e=>{if(transitioning)return;stage.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,angle]}
stage.onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag[0]
 if(Math.abs(dx)>Math.abs(e.clientY-drag[1])){angle=drag[2]-dx*5/innerWidth;request()}
}
stage.onpointercancel=()=>drag=null
stage.onpointerup=e=>{
 if(!drag)return
 const dy=drag[1]-e.clientY,dx=e.clientX-drag[0]
 drag=null
 if(Math.hypot(dx,dy)<6&&ready){
 const ray=new T.Raycaster()
 ray.setFromCamera({x:e.clientX/stage.clientWidth*2-1,y:1-(e.clientY-stage.getBoundingClientRect().top)/stage.clientHeight*2},camera)
 const hit=ray.intersectObjects([shell,base])[0]
 if(hit)detail(hit.object.userData.service??(hit.point.z>1?0:4))
 }}
function request(){if(ready&&!frame)frame=requestAnimationFrame(render)}
go(0)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.1,80)
const bonnet=new T.Group()
const shell=new T.Group(),base=new T.Group(),brakes=[]
scene.add(shell,base)
let driveTime=0,renderer,scan,outline,shadow,animateJourney,lastFrame=0,visible=true,playing=!reduced
const toggle=$('#playDrive')
function updatePlay(){
 toggle.textContent=playing?'Ⅱ':'▶'
 toggle.setAttribute('aria-label',playing?'Pause driving animation':'Play driving animation')
 request()
}
toggle.onclick=()=>{playing=!playing;updatePlay()}
updatePlay()
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sound.view(visible);if(visible)request()}).observe(hero)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)request()})
dialog.addEventListener('close',request)
const hologram=new T.Group()
const slice=[new T.Plane(vec(0,0,1),0),new T.Plane(vec(0,0,-1),0)]
function vec(...a){return new T.Vector3(...a)}
// A pair of projected vents share one small canvas. Once the car stops,
// steam remains animated independently of the WebGL scene.
function makeSteam(){
 const layer=document.createElement('canvas')
 layer.width=420;layer.height=340
 layer.setAttribute('aria-hidden','true')
 layer.style.cssText='pointer-events:none;position:absolute;transform:translate(-50%,-90%)'
 stage.append(layer)
 const ctx=layer.getContext('2d')
 const wisps=['#647a90','#ffffff'].map(color=>{
  const stamp=document.createElement('canvas')
  stamp.width=stamp.height=120
  const ink=stamp.getContext('2d')
  for(let i=0;i<24;i++){
   const x=60+Math.sin(i*7.7)*25,y=60+Math.cos(i*3.2)*23
   const g=ink.createRadialGradient(x,y,0,x,y,17+i%14)
   g.addColorStop(0,color+'76');g.addColorStop(1,color+'00')
   ink.fillStyle=g;ink.fillRect(0,0,120,120)
  }
  return stamp
 })
 let frame=0,time=.45,last=0,strength=0,heat=0,wind=0
 const sources=[{},{}]
 function draw(now){
   frame=0
   if(!visible||document.hidden||!heat)return
   if(playing&&!dialog.open){
     frame=requestAnimationFrame(draw)
     if(now-last<42)return
     time+=Math.min(.075,(now-last)/1000)
   }
   last=now
   ctx.clearRect(0,0,420,340)
   ctx.save()
   ctx.translate(210,298)
   ctx.scale(1,.38)
   const glow=ctx.createRadialGradient(0,0,0,0,0,112)
   glow.addColorStop(0,'#ff6926')
   glow.addColorStop(.4,'#ff3018a0')
   glow.addColorStop(1,'#ff251000')
   ctx.fillStyle=glow
   ctx.globalAlpha=heat*(.62+.23*Math.sin(time*6))
   ctx.fillRect(-112,-112,224,224)
   ctx.restore()
   if(!strength)return
   for(let pass=0;pass<2;pass++)sources.forEach(({x,y},j)=>{
     for(let i=0;i<15;i++){
       const seed=i*7.37+j*3
       const t=(time*(.43+.06*Math.sin(seed))+i/15+j*.4)%1
       const spread=Math.sin(t*10-time*2+j)*24+Math.sin(seed)*42
       const size=(47+113*t)*(1+.18*Math.sin(seed))*(pass ? .84 : 1)
       const left=x+Math.sin(seed*3)*12+t*(wind*72+spread)-size/2
       const top=y-(166+Math.sin(seed)*20)*t-size/2
       ctx.globalAlpha=strength*(pass ? .5 : .34)*(1-j*.38)*Math.sin(Math.PI*t)**.68
       ctx.drawImage(wisps[pass],left+pass*6,top-pass*6,size,size)
     }
   })
 }
 return (p,a,w,h)=>{
   strength=T.MathUtils.smoothstep(p,.49,.93)*(1-T.MathUtils.smoothstep(p,1.14,1.68))
   heat=T.MathUtils.smoothstep(p,.12,.43)*(1-.67*T.MathUtils.smoothstep(p,.65,1))*(1-T.MathUtils.smoothstep(p,1.14,1.68))
   layer.hidden=!heat
   if(!heat){cancelAnimationFrame(frame);frame=0;return}
   const side=Math.tanh(3*Math.sin(a))
   const center=vec(side*.49,.81,1.91).project(camera)
   const scale=(vec(side*.49,1.81,1.91).project(camera).y-center.y)*h/330
   wind=Math.sin(a)
   sources.forEach((v,i)=>{
     const pt=vec(side*(i ? .58 : .32),i ? .79 : .73,i?2.04:2.21).project(camera)
     v.x=210+(pt.x-center.x)*w/(2*scale)
     v.y=306-(pt.y-center.y)*h/(2*scale)
   })
   Object.assign(layer.style,{left:(1+center.x)*w/2+'px',top:(1-center.y)*h/2+'px',width:420*scale+'px',height:340*scale+'px'})
   if(!frame)draw(performance.now())
 }
}
let steam
// Shared satin finishes keep fine geometry legible at the scale of the street.
function satin(color,roughness=.64,metalness=.06){
 return new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide})
}
const paint=new T.MeshPhysicalMaterial({color:0x567ca2,metalness:.16,roughness:.55,clearcoat:.10,clearcoatRoughness:.48})
const trim=satin(0x364f65), rubber=satin(0x2d4155,.82), silver=satin(0xa6bdd0,.5,.26)
async function init(){
 renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.localClippingEnabled=true
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.98
 stage.append(renderer.domElement)
 const env=new RoomEnvironment()
 // Broad studio strips are baked into the environment once at startup.
 for(const lamp of env.children){
   if(!lamp.material?.emissiveIntensity||!lamp.material.emissive?.r)continue
   lamp.material.emissiveIntensity*=.58
   if(lamp.position.y>18)lamp.scale.set(9,.1,2.1)
   else if(Math.abs(lamp.position.x)>10)lamp.scale.z*=1.8
   else lamp.scale.x*=1.65
 }
 const pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(env,.065).texture
 scene.environmentIntensity=.48
 scene.add(new T.HemisphereLight(0xf4f9ff,0xa6bdd8,1.19))
 scene.fog=new T.Fog(0xe6eef8,12,30)
 env.dispose();pm.dispose()
 const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'')
 car=gltf.scene
 car.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(car),center=box.getCenter(vec()),s=4.8/box.getSize(vec()).z
 const norm=new T.Matrix4().makeScale(s,s,s).multiply(new T.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z))
 car.traverse(o=>{
 if(!o.isMesh)return
 let id=+o.name.split('_')[1]
 if([10,15,18,19].includes(id))return // Hidden behind the opaque cabin glass.
 if(id>=32)id--
 
 let g=o.geometry
 // Expand normalized GLB positions before baking the world transform.
 const pos=g.attributes.position
 const v=vec()
 const xyz=new Float32Array(pos.count*3)
 for(let i=0;i<pos.count;i++)v.fromBufferAttribute(pos,i).toArray(xyz,i*3)
 g.setAttribute('position',new T.BufferAttribute(xyz,3))
 g.applyMatrix4(norm.clone().multiply(o.matrixWorld))
 let m=trim
 if([6,7,23,28].includes(id))m=paint
 if([8,9,16,29,32].includes(id))m=silver
 if(id===6){
   // Connected bonnet surface in m4-light.glb, expressed as triangle index ranges.
   const ranges=[[34686,37728],[37800,38664],[38736,40596],[40932,41148],[41196,41853],[42129,43782],[43926,44289],[44343,44463],[44565,44844],[44892,44925],[44937,45069],[45522,45555],[45666,45672],[45747,45780],[46017,46095],[46155,46161],[47220,47244],[47283,47289],[47370,47463],[47787,47799],[47805,47841],[47892,47919],[47928,47934],[47943,48015],[48042,48060],[48066,48096],[48114,48120],[48522,48528],[48720,52011],[52179,52230],[52740,52746],[52821,52827],[52836,52842],[53055,53079],[53166,53178],[53211,53214],[53244,53265],[53388,53424],[53454,53496],[53508,53526],[53538,53568],[53577,53580],[53628,53646],[53658,53670],[53682,53688],[53706,53820],[57483,58677],[58743,58806],[59379,59391],[59400,59424],[60489,60540],[60807,60813],[61743,61749],[61767,61779],[61806,61872],[61893,61899],[62085,62091],[63111,63180],[63204,63255],[63261,63276],[63348,63450],[63462,63480],[63486,63504],[63528,63531],[63537,63540],[63657,63663],[63690,63696],[63969,63972],[64020,64023],[64053,64059],[64125,64143],[64191,64200],[64212,64221],[64233,64248],[64260,64266],[64359,64371],[64455,64461]]
   const indices=g.index.array, body=[],lid=[]
   let start=0
   for(const [a,b] of ranges){
     body.push(...indices.subarray(start,a))
     lid.push(...indices.subarray(a,b))
     start=b
   }
   for(let i=start;i<indices.length;i++)body.push(indices[i])
   const panel=new T.BufferGeometry()
   panel.attributes={...g.attributes}
   panel.setIndex(lid)
   g.setIndex(body)
   const cover=new T.Mesh(panel,paint)
   cover.position.set(0,-.965,-.9)
   bonnet.add(cover)
   bonnet.position.set(0,.965,.9)
   bonnet.userData.service=cover.userData.service=0
   shell.add(bonnet)
 }
 if(id===21)m=satin(0x273b4d,.62,.13)
 if(id===33)m=rubber
 if(id===14||id===26)m=o.material
 if(id===25)m=satin(0x466787,.34,.2)
 if(id===32)m=satin(0x69869e,.56,.18)
 if(id===13)m=new T.MeshStandardMaterial({color:0x7d9bb8,transparent:true,opacity:.37,roughness:.36,metalness:.2,depthWrite:false})
 if(id===17)m=satin(0x943545)
 if(id===27)m=new T.MeshBasicMaterial({color:0xe2faff})
 if(id===31){m=satin(0x2454a8);brakes.push(m)}
 if(id>=32){
 const bins=[[],[],[],[]],p=g.attributes.position,arr=g.index.array
 for(let i=0;i<arr.length;i+=3)bins[(p.getX(arr[i])>0?1:0)+(p.getZ(arr[i])>0?2:0)].push(arr[i],arr[i+1],arr[i+2])
 bins.forEach((indices,k)=>{
 const geom=new T.BufferGeometry()
 geom.attributes={...g.attributes};geom.setIndex(indices)
 const part=new T.Mesh(geom,m)
 const front=k>1
 const pivot=vec(0,front ? .381:.372,front?1.538:-1.322)
 part.userData={side:k%2?1:-1,service:3,pivot,front}
 wheels.push(part);base.add(part)
 })
 }else{
 const part=new T.Mesh(g,m)
 if(id===31)part.userData.service=1
 if(id===21||id===22)part.userData.service=0
 ;([21,31].includes(id)?base:shell).add(part)
 }
 })
 // Illustrative frame, axles and discs behind the original calipers.
 const steel=satin(0x425977)
 const alloy=silver
 function addPart(geometry,material,x,y,z,service,rotate=false){
   const mesh=new T.Mesh(geometry,material)
   mesh.position.set(x,y,z)
   if(rotate)mesh.rotation.z=Math.PI/2
   mesh.userData.service=service
   base.add(mesh)
 }
 for(const side of [-1,1]){
   addPart(new T.BoxGeometry(.115,.12,3.54),steel,side*.54,.28,0,2)
   addPart(new T.CylinderGeometry(.052,.052,1.54,16),steel,0,side>0 ? .363 : .372,side>0?1.538:-1.322,2,true)
   for(const axle of [-1,1]){
     const z=axle>0?1.538:-1.322,cy=axle>0 ? .363 : .372
     addPart(new T.CylinderGeometry(.187,.187,.035,64),alloy,side*.78,cy,z,1,true)
     addPart(new T.CylinderGeometry(.09,.09,.075,32),steel,side*.8,cy,z,1,true)
     const points=Array.from({length:61},(_,i)=>vec(.075*Math.cos(i*Math.PI/5),.24*i/60,.075*Math.sin(i*Math.PI/5)))
     addPart(new T.TubeGeometry(new T.CatmullRomCurve3(points),60,.012,5),steel,side*.69,.42,z,2)
     addPart(new T.CylinderGeometry(.036,.036,.36,16),alloy,side*.69,.49,z,2)
     for(let i=0;i<5;i++){
       const t=i*Math.PI*2/5
       addPart(new T.CylinderGeometry(.014,.014,.026,6),alloy,side*.84,cy+.06*Math.sin(t),z+.06*Math.cos(t),1,true)
     }
   }
 }
 addPart(new T.BoxGeometry(.53,.25,1.05),steel,0,.36,.25,7)
 // Batch the structural components by finish and service.
 for(const mat of [steel,alloy]){
   for(const service of [1,2]){
     const parts=base.children.filter(p=>p.material===mat&&p.userData.service===service)
     if(parts.length<2)continue
     const merged=mergeGeometries(parts.map(p=>{p.updateMatrix();return p.geometry.applyMatrix4(p.matrix)}))
     if(merged){base.remove(...parts);addPart(merged,mat,0,0,0,service)}
   }
 }
 car=null
 const wire=new T.MeshBasicMaterial({wireframe:true,color:0x61ceff,transparent:true,opacity:.38,depthWrite:false,depthTest:false,clippingPlanes:slice})
 for(const mesh of shell.children){
   if(mesh.material?.isMeshPhysicalMaterial)hologram.add(new T.Mesh(mesh.geometry,wire))
 }
 hologram.add(new T.Mesh(bonnet.children[0].geometry,wire))
 scene.add(hologram)
 const key=new T.DirectionalLight(0xf8fbff,1.69);key.position.set(3,7,4);scene.add(key)
 const rim=new T.DirectionalLight(0xc0dbff,1.22);rim.position.set(-4,3,-4);scene.add(rim)
 const tex=document.createElement('canvas');tex.width=tex.height=128
 const ctx=tex.getContext('2d'),grad=ctx.createRadialGradient(64,64,15,64,64,64)
 grad.addColorStop(0,'#101926ff');grad.addColorStop(.55,'#17253a9b');grad.addColorStop(.83,'#111a291f');grad.addColorStop(1,'#0000')
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 shadow=new T.Mesh(new T.PlaneGeometry(3.12,5.65),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),toneMapped:false,color:0x566a80,transparent:true,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;scene.add(shadow)
 // Small contact patches move with the wheels.
 for(const side of [-1,1])for(const axle of [-1,1]){
   const patch=new T.Mesh(new T.PlaneGeometry(.68,.92),shadow.material.clone())
   patch.rotation.x=-Math.PI/2
   patch.position.set(side*.84,.003,axle>0?1.538:-1.322)
   patch.userData={side,contact:true,front:axle>0}
   scene.add(patch);wheels.push(patch)
 }

 scan=new T.Mesh(new T.BoxGeometry(2.27,1.65,.035),new T.MeshBasicMaterial({color:0x65daff,transparent:true,opacity:.48,blending:T.AdditiveBlending}))
 outline=new T.LineSegments(new T.EdgesGeometry(scan.geometry),new T.LineBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}))
 scan.add(outline)
 scene.add(scan)
 scene.add(camera)
 scene.add(world)
 animateJourney=createJourney(world,camera)

 steam=makeSteam()
 ready=true
 if(reduced||directLink)endOpening()
 else startOpening()
}
function render(now){
 frame=0
 if(!visible||document.hidden)return
 const dt=Math.min(.06,(now-lastFrame)/1000)
 const drive=(!opening||intro.time>1.32)&&playing&&!dialog.open&&(state.p<1||state.p>4.62)
 
 lastFrame=now
 const innerWidth=stage.clientWidth,innerHeight=stage.clientHeight
 const {yaw,elev,lift,split,zoom}=state,aspect=innerWidth/innerHeight
 if(camera.aspect!==aspect||renderer.domElement.clientHeight!==innerHeight||renderer.domElement.clientWidth!==innerWidth||renderer.domElement.width===300){
 renderer.setPixelRatio(Math.max(1,Math.min(devicePixelRatio,2)))
 renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=aspect;camera.updateProjectionMatrix()
 }
 const p=state.p
 const transfer=T.MathUtils.smoothstep(p,1.16,1.25)-T.MathUtils.smoothstep(p,1.78,1.87)
 const raise=.161*transfer+.49*(T.MathUtils.smoothstep(p,2,2.56)-T.MathUtils.smoothstep(p,3.5,4))
 // Use a single dolly path for both driving shots. The camera settles
 // before each stop and yields to manual rotation.
 const shot=!reduced?(1-T.MathUtils.smoothstep(p,0,.8)+T.MathUtils.smoothstep(p,4.4,5)):0
 const motion=opening?T.MathUtils.smoothstep(intro.time,1.32,2.46):1
 if(drive)driveTime+=dt*motion
 const sway=shot*Math.sin(driveTime*.44)
 const a=yaw+angle+.17*sway+(p>1&&p<2?.37*Math.sin(Math.PI*(p-1)):0)
 const frontal=split*Math.pow(Math.cos(a),4)
 const d=Math.max(10.55,12.1/aspect)*(1+.13*transfer)/zoom*(1-.025*sway+.12*frontal)
 sound.update(p,drive,opening?intro.time:4)
 const travel=animateJourney(p,dt*motion,a,raise,split,drive,d)
 const y=.83+lift*.37+raise*.7+(aspect<1?0:.06)+split*.14-.35*frontal
 camera.position.set(Math.sin(a)*d*Math.cos(elev),y+d*Math.sin(elev+.025*sway-.047*frontal),Math.cos(a)*d*Math.cos(elev))
 camera.lookAt(0,y,0)
 scene.fog.near=d+5.4;scene.fog.far=d+30
 const stop=T.MathUtils.smoothstep(p,.48,1)
 if(!reduced){camera.position.y+=.046*Math.sin(Math.PI*stop)*Math.sin(stop*9);camera.lookAt(0,y,0)}
 const shudder=reduced?0:.012*Math.sin(54*p)*Math.sin(Math.PI*Math.min(1,p))
 shell.position.y=lift+raise+shudder
 base.position.y=raise
 bonnet.rotation.x=-1.05*T.MathUtils.smoothstep(split,.04,.68)
 wheels.forEach(w=>{
   const {side,contact,pivot,front}=w.userData
   const gap=front?split:0
   if(contact){
     w.position.x=side*(gap+(front ? .791 : .819))
     w.material.opacity=1-T.MathUtils.smoothstep(raise,0,.26)
     w.visible=w.material.opacity>0
     return
   }
   w.rotation.x=travel/(front ? .363:.372)
   w.position.copy(pivot).applyQuaternion(w.quaternion).negate().add(pivot)
   if(front)w.position.y-=.018+.39*T.MathUtils.smoothstep(gap,.55,1)
   w.position.x=side*gap
   w.position.z-=.78*T.MathUtils.smoothstep(gap,.55,1)
   w.userData.service=index===3?1:3
 })
 brakes.forEach(m=>{m.color.set(index===4?0x17a886:0x2357ab);m.emissive.set(0)})
 const scanZ=2.95-5.9*sweep.progress
 scan.position.set(0,.82+raise+lift*.5,scanZ)
 scan.scale.y=1+lift*.55
 scan.visible=sweep.progress>=0&&Math.abs(scanZ)<2.84
 scan.material.opacity=.36*T.MathUtils.smoothstep(2.84-Math.abs(scanZ),0,.32)
 outline.material.color.set(index===4?0x0caa80:0x008ad9)
 outline.material.opacity=scan.material.opacity*2.35
 hologram.visible=scan.visible
 hologram.position.y=lift+raise
 slice[0].constant=.27-scanZ
 slice[1].constant=scanZ+.27
 hologram.children[0].material.color.set(index===4?0x66ffbb:0x54dfff)
 scan.material.color.set(index===4?0x66ffbb:0x54dfff)
 if(opening)drawOpening(innerWidth,innerHeight)
 else renderer.render(scene,camera)
 steam(p<1.17?p:Math.min(2,1.17+(p-1.17)*4),a,innerWidth,innerHeight)
 if(drive)request()
 if(transitioning||!hotspots.childElementCount)return
 const placed=[]
 const spacing=matchMedia('(max-aspect-ratio:1/1)').matches?34:42
 for(const el of hotspots.children){
 const point=index===3&&el.dataset.service==='0'?vec(0,.57,3.32):vec(...services[el.dataset.service].slice(2));point.y+=raise
 const p=point.project(camera)
 const ax=(p.x+1)*innerWidth/2,ay=(1-p.y)*innerHeight/2
 let x=ax,y=ay
 // Search outward from the projected part, keeping earlier targets stable.
 for(let n=0;n<144;n++){
   const r=spacing*Math.ceil(n/16)/2,theta=n*Math.PI/8
   x=T.MathUtils.clamp(ax+r*Math.cos(theta),spacing,innerWidth-spacing)
   y=T.MathUtils.clamp(ay+r*Math.sin(theta)-(index===3?spacing*1.15:0),spacing,innerHeight-spacing)
   if(placed.every(q=>Math.hypot(q.x-x,q.y-y)>=spacing-0.01))break
 }
 placed.push({x,y})
 el.style.left=x+'px';el.style.top=y+'px'
 el.style.setProperty('--leader',Math.max(0,Math.hypot(ax-x,ay-y)-spacing*.4)+'px')
 el.style.setProperty('--direction',Math.atan2(ay-y,ax-x)+'rad')
 }
}
addEventListener('resize',request)
const intro={time:0}
function endOpening(){
 opening=transitioning=false

 hero.inert=false
 $('#company').inert=false
 document.documentElement.classList.remove('starting')
 $('#loading')?.remove()
 intro.target?.dispose()
 intro.pass?.geometry.dispose()
 intro.pass?.material.dispose()
 intro.pass=intro.target=intro.screen=intro.caption=intro.readout=null
 if(directLink)directLink.scrollIntoView({behavior:'instant'})
 else scrollTo({top:0,behavior:'instant'})
 touch=null
 request()
}
function startOpening(){
 // One live view feeds both the technical drawing and the finished street.
 // Only the opening uses a render target. Keep its working set bounded on HiDPI.
 intro.target=new T.WebGLRenderTarget(1,1,{depthBuffer:true,samples:2})
 intro.target.texture.colorSpace=T.SRGBColorSpace
 intro.screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 intro.pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,depthTest:false,depthWrite:false,toneMapped:true,
   uniforms:{picture:{value:intro.target.texture},pixel:{value:new T.Vector2()},progress:{value:0},ratio:{value:1}},
   vertexShader:`
    varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
   `,
   fragmentShader:`
    varying vec2 coord;
    uniform sampler2D picture;
    uniform vec2 pixel;
    uniform float progress,ratio;
    float shade(vec2 at){
      vec4 c=texture2D(picture,at);
      return sqrt(max(.0,dot(c.rgb,vec3(.24,.62,.14))+1.-c.a));
    }
    void main(){
      vec4 source=texture2D(picture,coord);
      float u=coord.x+.11*(coord.y-.5)/ratio-progress;
      vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
      float l=shade(coord);
      vec2 grad=vec2(shade(coord+dx)-shade(coord-dx),shade(coord+dy)-shade(coord-dy));
      float ink=smoothstep(.012,.22,length(grad)*(1.+1.7*(1.-l)));
      float region=smoothstep(.12,.48,1.-l);
      float hatch=1.-smoothstep(.0,.21,abs(fract((coord.x/pixel.x+coord.y/pixel.y)*.154)-.5));
      vec3 paper=mix(vec3(.924,.965,1.),vec3(.6,.771,.91),region*(.12+.16*hatch+.92*max(.0,.54-l)));
      vec3 drawing=mix(paper,vec3(.025,.15,.327),ink*.94);
      float dist=u*ratio;
      float scan=1.-smoothstep(.0,.063,abs(dist));
      float ticks=1.-smoothstep(.0006,.0023,abs(dist-.024));
      float dashes=step(.6,fract(coord.y*46.));
      float echo=1.-smoothstep(.0008,.0023,abs(dist+.041));
      float rim=ink*exp(-abs(dist)*9.);
      float stripe=step(.85,fract(coord.y*114.))*scan;
      float core=1.-smoothstep(.0008,.0035,abs(u)*ratio);
      float trail=exp(-abs(u)*ratio*20.)*step(u,0.);
      float blend=smoothstep(-.03,.024,u*ratio);
      source.rgb=ACESFilmicToneMapping(source.rgb);
      vec4 result=mix(source,vec4(drawing,1.),blend);
      result.rgb=mix(result.rgb,vec3(.07,.53,.98),.34*scan+.22*trail);
      result.rgb=mix(result.rgb,vec3(.01,.32,.72),ticks*dashes*.83);
      result.rgb=mix(result.rgb,vec3(.43,.88,1.),min(.92,.56*echo+.18*stripe+rim*.84));
      result.rgb=mix(result.rgb,vec3(.95,1.,1.),core);
      result.a=max(result.a,scan);
      gl_FragColor=result;
      #include <colorspace_fragment>
    }
   `
 }))
 intro.caption=$('.scan-title')
 intro.readout=$('.calibration strong')
 const ui='#hero header,#hero footer,#steps,#details,#copy'
 gsap.killTweensOf('#copy > *,#details')
 gsap.set('#copy > *',{opacity:1,y:0})
 gsap.set('#details',{y:0,opacity:0})
 const timeline=gsap.timeline({onComplete(){
   gsap.set(ui,{clearProps:'opacity'})

   hero.style.removeProperty('--sky')
   endOpening()
 }})
 timeline.to(intro,{time:4,duration:4,ease:'none',onUpdate:request},0)
 timeline.seek(Math.min(.64,performance.now()/1000),false)
 timeline.to(ui,{opacity:1,duration:.79,ease:'sine.out'},3.21)
}
function drawOpening(w,h){
 const t=intro.time,ease=(a,b)=>T.MathUtils.smoothstep(t,a,b)
 const loader=$('#loading'),move=ease(.48,1.22)
 const set=(name,value)=>loader.style.setProperty('--'+name,value)
 set('page',1-ease(.7,1.29))
 set('grid',ease(.42,1.05)*(1-ease(1.59,2.12)))
 set('axis',ease(.5,.8)*(1-ease(.84,1.1)))
 set('scale',1-.49*move)
 set('height',(50-41*move)+'%')
 set('mark',1-ease(2.78,3.14))
 set('caption',ease(.97,1.38)*(1-ease(2.84,3.19)))
 set('readout',ease(.97,1.35)*(1-ease(3.02,3.31)))
 const progress=ease(1.21,3.06)
 const margin=.15*h/w
 const cursor=(1+margin*2)*progress-margin
 const pct=Math.round(progress*100)
 if(intro.lastPct!==pct){
   intro.readout.textContent=String(pct).padStart(3,'0')+'%'
   intro.lastPct=pct
 }
 set('progress',pct+'%')
 if(intro.w!==w||intro.h!==h){
   intro.w=w;intro.h=h
   const box=intro.caption.getBoundingClientRect()
   intro.start=.11*(box.top-h*.5)
   intro.end=.11*(box.bottom-h*.5)
 }
 set('top',cursor*w+intro.start+'px')
 set('bottom',cursor*w+intro.end+'px')
 hero.style.setProperty('--sky',.52+.48*ease(1.3,2.97))
 if(t>=3.06){renderer.render(scene,camera);return}
 const {target,pass,screen}=intro
 const density=Math.min(renderer.getPixelRatio(),1.5,Math.sqrt(2350000/(w*h)))
 target.setSize(Math.max(1,Math.round(w*density)),Math.max(1,Math.round(h*density)))
 const uniforms=pass.material.uniforms
 uniforms.pixel.value.set(.82/target.width,.82/target.height)
 uniforms.ratio.value=w/h
 uniforms.progress.value=cursor
 renderer.setRenderTarget(target)
 renderer.render(scene,camera)
 renderer.setRenderTarget(null)
 renderer.render(pass,screen)
}
init().catch(e=>{
 console.error(e)
 endOpening()
 $('#details').textContent='3D unavailable · Use the service menu'
})











