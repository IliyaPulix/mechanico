import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const glazing=[0x527596,0x6284a3,0x486989]
// Merge each layer once and use the same studio lighting as the vehicle.
function layer(parent,build){
 const parts=[]
 function block(x,y,z,w,h,d,color,angle=0,tilt=0){
  const thickness=Math.min(w,h,d)
  const g=thickness>.45&&w<50 ? new RoundedBoxGeometry(w,h,d,1,Math.min(.11,thickness*.18)) : new T.BoxGeometry(w,h,d).toNonIndexed()
  g.rotateX(tilt);g.rotateZ(angle);g.translate(x,y,z)
  const n=g.attributes.normal, rgb=[], c=new T.Color(color),pane=glazing.includes(color)
  for(let i=0;i<n.count;i++){
   const pt=g.attributes.position
   const height=pt.getY(i)
   const k=1-.24*(1-ramp(height,0,1.4))
   // Bake sky reflections and pavement contact shading into the merged meshes.
   if(pane){
     const sky=.08+.30*ramp(height,y-h*.5,y+h*.5)+.055*Math.sin(pt.getZ(i)*1.7)
     rgb.push(c.r*k+sky*.46,c.g*k+sky*.58,c.b*k+sky*.72)
   }else if(color===0xc0cddb){
     const ao=ramp(Math.abs(pt.getX(i)),3.3,7.3)
     rgb.push(c.r*k*(1-.44*ao),c.g*k*(1-.38*ao),c.b*k*(1-.31*ao))
   }else rgb.push(c.r*k,c.g*k,c.b*k)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  parts.push(g)
 }
 function crown(x,y,z,w,h,d,color){
   const g=new T.IcosahedronGeometry(1,1)
   g.scale(w,h,d);g.translate(x,y,z)
   const colors=[],c=new T.Color(color)
   for(let i=0;i<g.attributes.position.count;i++){
     const sun=ramp(g.attributes.position.getY(i),y-h,y+h)
     colors.push(c.r*(.64+.43*sun),c.g*(.68+.46*sun),c.b*(.84+.4*sun))
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   parts.push(g)
 }
 function gable(x,y,z,w,h,color){
  const g=new T.CylinderGeometry(1,1,3.15,3,1,false,Math.PI/2)
  g.rotateZ(Math.PI/2)
  g.scale(1,h/1.5,w/Math.sqrt(3))
  g.translate(x,y+h/3,z)
  const c=new T.Color(color),colors=[]
  for(let i=0;i<g.attributes.position.count;i++)colors.push(c.r,c.g,c.b)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  parts.push(g.toNonIndexed())
 }
 build(block,crown,gable)
 const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.13}))
 parent.add(mesh)
 return mesh
}
const ramp=(p,a,b)=>T.MathUtils.smoothstep(p,a,b)
export function createJourney(scene,camera){
 const white=0xf5f8fc,ice=0xd4dee9,metal=0x849ab2,blue=0x3866a2,dark=0x273953
 const ground=layer(scene,b=>b(0,-.061,0,110,.1,110,0x74869b))
 ground.name='asphalt'
 const city=new T.Group(),shop=new T.Group()
 scene.add(city,shop)
 // Four independently culled streets per loop. Static details are batched
 // by block rather than submitting the entire neighbourhood every frame.
 const materials=[0xd3dde6,0xc0d0e0,0xe2e6e9,0xcad8e5]
 const glass=glazing
 const tiles=[]
 const blockLength=16
 function building(b,x,z,w,h,style){
   const face=x+1.5
   b(x,h/2,z,3,h,w,materials[style])
   b(x,h+.027,z,3.14,.095,w+.12,white)
   b(face+.025,.68,z,.06,1.14,w-.25,glass[style%3])
   const post=style===1 ? .095 : .055
   for(let i=-2;i<=2;i++)b(face+.08,.66,z+i*(w-.24)/4,post,1.16,.045,ice)
   b(face+.24,1.23,z,.59,.075,w+.12,white)
   b(face+.08,.18,z,.19,.09,w-.18,metal)
   b(face+.104,.67,z-.33,.052,1.02,.04,metal)
   b(face+.104,.67,z+.33,.052,1.02,.04,metal)
   b(face+.14,.67,z-.25,.033,.25,.033,white)
   b(face+.14,.67,z+.25,.033,.25,.033,white)
   b(face+.19,1.16,z,.42,.045,w-.05,metal)
   for(let y=1.77;y<h-.25;y+=.87){
     if(style===1||style===3){
       b(face+.015,y,z,.06,.65,w-.22,glass[style%3])
       for(let i=-3;i<=3;i++)b(face+.07,y,z+i*(w-.22)/7,.12,.69,.038,white)
       b(face+.12,y-.35,z,.29,.08,w+.04,white)
     }else{
       for(let k=-1;k<=1;k++){
         const pos=z+k*w*.302
         b(face+.016,y,pos,.04,.57,w*.226,metal)
         b(face+.04,y-.026,pos,.032,.5,w*.2,glass[style])
         b(face+.065,y,pos,.025,.5,.027,ice)
       }
       if(style===0){
         b(face+.24,y-.32,z,.55,.084,w-.05,white)
         b(face+.48,y-.17,z,.055,.23,w-.12,0xb7c9d9)
         b(face+.48,y-.04,z,.06,.027,w-.1,metal)
       }
     }
   }
   if(style===2)for(let k=0;k<6;k++)b(face+.11,h*.52,z-w*.42+k*.095,.18,h*.94,.034,white)
 }
 function bench(b,z){
   for(const dz of [-.49,.49])b(-4.37,.255,z+dz,.36,.25,.056,metal)
   b(-4.37,.405,z,.4,.065,1.28,0x9ca9b9)
   b(-4.56,.566,z,.055,.28,1.28,0xaab9c5)
 }
 function house(b,gable,x,z,w){
   const h=Math.random()<.48?1.46:2.33
   const face=x+1.5
   b(x,h/2,z,3,h,w,materials[Math.floor(Math.random()*4)])
   gable(x,h,z,w+.14,.9,ice)
   for(const sign of [-1,1]){
     const slope=Math.atan2(.95,w/2+.18)
     b(x,h+.46,z+sign*(w/4+.09),3.48,.105,Math.hypot(w/2+.18,.95),0x637b95,0,sign*slope)
     for(let y=.74;y<h;y+=.87){
       const center=z+sign*w*.29
       b(face+.02,y,center,.075,.62,.9,white)
       b(face+.07,y,center,.04,.52,.79,glass[1])
       b(face+.1,y,center,.035,.54,.035,white)
       b(face+.1,y-.31,center,.18,.06,1,ice)
     }
     b(face+.35,.3,z+sign*w*.29,.44,.38,1.08,0x829e92)
   }
   b(face+.03,.61,z,.08,.99,.59,0x547495)
   b(face+.18,1.17,z,.56,.087,.89,white)
   b(face+.092,.66,z+.19,.04,.18,.034,white)
   b(face+.12,.93,z+.43,.095,.17,.08,metal)
   b(face+.17,.93,z+.43,.018,.12,.052,white)
   b(face+.36,.14,z,.44,.045,1.06,ice)
   b(face+.18,.16,z,.5,.12,.87,metal)
   b(x-.7,h+.96,z+.66,.28,.88,.34,ice)
 }
 // Both sidewalks stay in world space. Only foreground architecture fades
 // where it would pass between the orbit camera and the car.
 function scenery(mesh){
   mesh.material.onBeforeCompile=shader=>{
     shader.vertexShader='varying float facing;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       facing = -mvPosition.z - length(cameraPosition.xz);
     `)
     shader.fragmentShader='varying float facing;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
       if(facing < -1.6) discard;
       #include <alphatest_fragment>
     `)
   }
   return mesh
 }
 function avenue(i){
   return scenery(layer(city,(b,crown,gable)=>{
     const home=Math.floor(Math.random()*3)
     for(let k=0;k<3;k++){
       const z=k*5.33-5.33,style=(i*3+k)%4
       const h=2.2+Math.floor(Math.random()*5)*.87
       if(k===home||(k===(home+1)%3&&Math.random()<.38))house(b,gable,-8.7,z,3.55+.72*Math.random())
       else building(b,-8.7,z,4.42+Math.random()*.55,h,(style+Math.floor(Math.random()*4))%4)
       b(-14,3.1,z+.8,6,5.4+((i+k)%3)*1.5,4.3,ice)
     }
     for(const z of [-6.7,1.65,6.45]){
       b(-4.18,.249,z,.84,.24,.89,ice)
       b(-4.18,.154,z,.86,.05,.91,metal)
       b(-4.18,.369,z,.89,.036,.94,white)
       b(-4.18,.375,z,.76,.022,.78,0x69877f)
       b(-4.18,.94,z,.091,1.2,.091,0x647788)
       crown(-4.18,1.76,z,.59,.83,.57,0x799d93)
       crown(-4.17,2.13,z+.12,.46,.64,.43,0x93b0a5)
     }
     b(-3.68,1.62,4,.046,3.04,.046,0x51677e)
     b(-3.36,3.14,4,.68,.052,.086,metal)
     b(-3.1,3.105,4,.24,.022,.071,white)
     bench(b,-2.8)
     if(i===1){
       for(const z of [-4.1,-1.5])b(-4.96,1.15,z,.067,2.04,.067,metal)
       b(-4.95,1.25,-2.8,.044,1.68,2.48,0xb4c9d9)
       b(-4.5,2.19,-2.8,1.15,.095,2.93,0x7087a1)
       b(-4.55,1.35,-4.13,.77,1.24,.05,blue)
     }else{
       b(-3.68,.97,-.26,.04,1.7,.04,metal)
       b(-3.68,1.78,-.26,.066,.36,.37,blue)
       b(-3.64,1.78,-.26,.018,.032,.2,white)
     }
   }))
 }
 // Soft planter shadows share one small texture, one draw per street block.
 const shade=document.createElement('canvas')
 shade.width=shade.height=64
 const pen=shade.getContext('2d')
 const gradient=pen.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#1b3854aa');gradient.addColorStop(.52,'#1b385458');gradient.addColorStop(1,'#1b385400')
 pen.fillStyle=gradient;pen.fillRect(0,0,64,64)
 const shadeMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,toneMapped:false})
 const patches=[]
 for(const s of [-1,1]){
   for(const z of [-6.7,1.65,6.45,-2.8]){
     const patch=new T.PlaneGeometry(1.78,2.13)
     patch.rotateX(-Math.PI/2)
     patch.translate(s*(z===-2.8?4.37:4.18)-.12,.132,z-.18)
     patches.push(patch)
   }
 }
 const contacts=scenery(new T.Mesh(mergeGeometries(patches),shadeMaterial))
 for(let i=0;i<4;i++){
   const block=new T.Group()
   block.add(contacts.clone())
   city.add(block)
   const left=avenue(i)
   const right=avenue((i+2)%4)
   right.scale.x=-1
   const road=layer(city,b=>{
     for(const s of [-1,1]){
     b(s*-5.3,.058,0,4,.136,16,0xc0cddb)
     for(let k=-8;k<8;k++){
       b(s*-3.23,.077,k+.5,.18,.16,.982,0xe3e9ee)
       b(s*-5.3,.127,k,3.8,.002,.013,0x99a9b8)
     }
     b(s*-3.02,0,0,.065,.005,16,white)
     b(s*-3.178,-.002,0,.078,.004,16,0x475e76)
     b(s*-3.105,-.003,0,.055,.005,16,0x50687d)
     b(s*-4.9,.127,0,.02,.004,16,metal)
     }
     for(let k=-8;k<8;k+=4)b(1.86,.001,k+.96,.094,.006,1.92,white)
     // Narrow white bars remain behind the vehicle as it crosses.
     if(i===2)for(let k=0;k<12;k++)b(-2.66+k*.5,-.006,-4,.26,.004,1.35,0xd9e1eb)

   })
   block.add(left,right,road)
   tiles.push(block)
 }

 // Street ends exactly at the workshop threshold.
 const boundary=new T.Plane(new T.Vector3(0,0,-1),24)
 city.traverse(m=>{if(m.isMesh)m.material.clippingPlanes=[boundary]})

 const bay=layer(shop,(b,crown,gable)=>{
  for(let i=-6;i<=6;i++){
   if(i>=-6&&i<=-3)continue
   b(-5.3,2.4,i,.2,4.8,.99,ice)
   b(-5.18,2.45,i,.09,4.9,.975,white)
   b(-5.08,.56,i,.14,1.12,1,0xadc0d2)
   b(-5.06,1.16,i,.16,.075,1,blue)
   if(i%4===0)b(-5.04,2.35,i,.17,4.7,.154,metal)
  }
  for(const z of [-6.5,-2.5])b(-5,2,z,.33,4,.21,metal)
  b(-5.1,.46,-4.5,.18,.92,4,0xacc0d2)
  b(-5.02,.96,-4.5,.26,.083,4,white)
  for(const z of [-5.5,-4.5,-3.5])b(-5,2.4,z,.105,2.86,.066,white)
  b(-5,2.98,-4.5,.104,.073,4,white)
  b(-5,4.09,-4.5,.4,.45,4.3,ice)
  b(-9,-.03,-4.5,8,.05,12,0x829ab1)
  b(-11,.07,-4.5,2,.15,12,ice)
  house(b,gable,-13,-4.4,4.3)
  building(b,-13,-9,4.4,4,1)
  building(b,-13,.25,4.5,3.8,2)
  for(const z of [-6,-3]){
    b(-10,1,z,.1,2,.1,metal)
    crown(-10,1.9,z,.64,.98,.67,0x799d93)
  }
  for(const z of [-5,-2,1,4]){
   b(-2.51,3.84,z,5.02,.086,.2,metal)
   b(-2.51,3.78,z,4.98,.048,.155,white)
  }
  // Drawers, handles, monitor and a pegboard.
  for(const z of [-1.23,3.5]){
   b(-4.42,.45,z,.86,.89,1.94,dark)
   b(-4.42,.93,z,.96,.08,2,white)
   for(let i=0;i<5;i++){
    b(-3.97,.145+i*.16,z,.05,.135,1.86,0x536e91)
    b(-3.93,.185+i*.16,z,.04,.019,1.53,ice)
   }
   if(z>0){
     b(-4.94,1.78,z,.18,.77,.77,dark)
     b(-4.76,1.78,z,.24,.14,.14,metal)
     b(-4.37,1.01,z-.14,.54,.065,.69,blue)
     b(-4.37,1.08,z-.14,.44,.085,.59,dark)
     b(-4.37,1.15,z-.14,.18,.055,.23,metal)
     continue
   }
   b(-4.4,1.15,z,.1,.4,.1,metal)
   b(-4.4,1.48,z,.09,.63,1.09,dark)
   b(-4.34,1.48,z,.03,.55,1,blue)
   for(let i=0;i<7;i++)b(-4.32,1.43,z-.34+i*.11,.02,.1+.19*Math.sin(i*.53),.06,ice)
  }
  for(const z of [.02,2.14])b(-4.58,1.16,z,.66,2.32,.06,dark)
  for(const y of [.12,1.15,2.18])b(-4.58,y,1.08,.7,.07,2.12,blue)
  for(const z of [-2.7,2.7])b(-2.51,.002,z,4.92,.004,.046,white)
 })
 scenery(bay)
 const opposite=bay.clone();opposite.scale.x=-1;shop.add(opposite)
 // Wall-mounted pneumatic hose, shared by the two cutaway views.
 const hose=[]
 for(const x of [-4.75,-4.68,-4.61]){
   const ring=new T.TorusGeometry(.298,.042,8,32)
   ring.rotateY(Math.PI/2);ring.translate(x,1.78,3.5);hose.push(ring)
 }
 const tail=new T.CatmullRomCurve3([[-4.61,1.78,3.798],[-4.58,1.36,3.82],[-4.35,1.18,3.78],[-4.22,1.21,3.52]].map(v=>new T.Vector3(...v)))
 hose.push(new T.TubeGeometry(tail,18,.024,7,false))
 const air=new T.Mesh(mergeGeometries(hose),new T.MeshStandardMaterial({color:0x3271ad,roughness:.5}))
 scenery(air)
 const airRight=air.clone();airRight.scale.x=-1;shop.add(air,airRight)
 const tires=[]
 for(const y of [.58,1.61])for(let i=0;i<6;i++){
   const tire=new T.TorusGeometry(.294,.112,10,32)
   tire.translate(-4.55,y,.29+i*.31)
   tires.push(tire)
 }
 const rack=new T.Mesh(mergeGeometries(tires),new T.MeshStandardMaterial({color:dark}))
 shop.add(scenery(rack))
 const otherRack=rack.clone();otherRack.scale.x=-1;shop.add(otherRack)

 // Drive-through bay with two end walls, glazed shutters and equipment.
 const gates=[],ends=[]
 for(const dir of [-1,1]){
  const end=layer(shop,b=>{
   for(const s of [-1,1]){
    b(s*3.68,2.5,0,3.36,5,.22,ice)
    b(s*3.68,.54,-dir*.13,3.36,1.08,.08,0x93a9bf)
    b(s*3.68,1.15,-dir*.16,3.36,.063,.05,blue)
    b(s*2.045,1.97,-dir*.14,.16,3.94,.26,dark)
    b(s*2.19,1.62,-dir*.18,.12,3.19,.18,metal)
    b(s*2.37,1.31,-dir*.25,.19,.35,.13,blue)
    b(s*2.37,1.38,-dir*.33,.08,.08,.04,white)
    // Enclosed storage and wall-mounted tool rail.
    b(s*3.68,.49,-dir*.55,2.2,.98,.79,dark)
    b(s*3.68,1,-dir*.55,2.26,.08,.88,white)
    for(let i=0;i<5;i++){
      b(s*3.68,.15+i*.17,-dir*.956,2.12,.148,.055,0x58728f)
      b(s*3.68,.19+i*.17,-dir*.99,1.84,.022,.03,ice)
    }
    b(s*3.68,1.87,-dir*.23,2.12,1.19,.1,metal)
    for(let i=0;i<9;i++){
     const x=s*(2.86+i*.2)
     b(x,1.93,-dir*.32,.056,.48+.065*(i%4),.065,white)
     b(x,2.21,-dir*.32,.119,.13,.076,dark)
     b(x,1.67,-dir*.32,.087,.21,.076,blue)
    }
    b(s*3.68,2.56,-dir*.28,2.22,.075,.29,white)
   }
   b(0,4.36,0,4.16,1.28,.25,white)
   b(0,3.71,-dir*.14,4.33,.23,.33,metal)
  })
  end.position.z=dir*6.46
  scenery(end);ends.push(end)
  const gate=layer(shop,b=>{
    for(let i=0;i<12;i++){
      const y=.15+i*.30
      b(0,y,0,4,.289,.085,i%2?0xc1cfde:0xd0dbe6)
      if(i===6)for(let k=-2;k<=2;k++){
        b(k*.75,y,0,.68,.26,.115,dark)
        b(k*.75,y,0,.62,.21,.13,0x7897b5)
      }
    }
    b(0,.045,0,4,.09,.13,dark)
    b(0,.88,0,4,.054,.11,blue)
  })
  gate.position.z=dir*6.42
  scenery(gate)
  gates.push(gate)
 }
 function sign(parent,words,w,h,color){
   const c=document.createElement('canvas');c.width=768;c.height=144
   const ctx=c.getContext('2d')
   ctx.font='italic 900 106px Arial';ctx.textAlign='center';ctx.fillStyle=color
   ctx.fillText(words,384,110,740)
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
   const tag=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
   parent.add(tag);return tag
 }
 const baySign=sign(shop,'AXIOM   /   BAY 01',3.3,.57,'#254769')
 baySign.position.set(-4.92,2.65,.32);baySign.rotation.y=Math.PI/2
 scenery(baySign)

 const engineCover=layer(scene,b=>{
   b(0,0,0,.55,.09,.55,dark)
   for(let k=-2;k<=2;k++)b(k*.084,.05,0,.03,.021,.42,metal)
   b(0,.062,.17,.48,.024,.044,blue)
 })
 const intake=layer(scene,b=>{
   b(0,0,0,.35,.14,.24,dark)
   b(0,.073,0,.32,.018,.21,ice)
   for(let k=-5;k<=5;k++)b(k*.026,.089,0,.012,.02,.195,metal)
   b(-.205,0,0,.085,.098,.13,blue)
 })
 const coolant=layer(scene,b=>{
   b(0,0,0,.21,.21,.22,ice)
   b(0,-.041,0,.214,.052,.223,blue)
   b(0,.118,0,.118,.049,.12,dark)
   b(0,.15,0,.09,.021,.094,metal)
 })
 const indicators=layer(scene,b=>{
   for(const s of [-1,1]){
    b(s*.796,.65,2.08,.165,.035,.075,0xff922c)
    b(s*.75,.79,-2.18,.19,.04,.06,0xff922c)
   }
 })
 indicators.material=new T.MeshBasicMaterial({color:0xff981a,toneMapped:false})
 const platform=layer(shop,b=>{
  for(const x of [-.56,.56]){
   b(x,0,0,.26,.095,2.74,dark)
   b(x,.005,0,.265,.035,2.72,blue)
   for(let z of [-1,1])b(x,.07,z,.22,.06,.3,metal)
  }
 })
 const lift=layer(shop,b=>{
  for(const x of [-.56,.56]){
   b(x,.025,0,.36,.05,2.7,metal)
   for(const side of [-1,1]){
     b(x,.5,0,.13,.14,2.36,blue,0,side*.44)
     b(x+side*.075,.5,0,.033,.18,.1,metal)
   }
  }
 })
 const tool=layer(scene,b=>{
  b(.04,0,0,.18,.066,.066,metal)
  b(.16,0,0,.09,.12,.12,dark)
  b(.3,0,0,.22,.165,.155,blue)
  b(.42,0,0,.06,.17,.16,dark)
  b(.33,-.16,0,.09,.23,.11,dark,.15)
  b(.34,-.29,0,.19,.085,.16,blue)
  for(let i=0;i<3;i++)b(.265+i*.04,0,.08,.019,.09,.006,metal)
 })
 const arm=layer(shop,b=>{
   b(1.48,.085,1.54,.41,.14,.42,blue)
   b(1.48,.34,1.54,.1,.49,.1,metal)
   b(1.36,.62,1.54,.32,.076,.085,dark,-.48)
 })
 const pads=[0x9d4739,0x246abd].map(color=>layer(scene,b=>{
  b(0,0,0,.044,.21,.115,dark)
  b(.029,0,0,.02,.18,.092,color)
  for(const y of [-.11,.11])b(0,y,0,.045,.024,.054,metal)
 }))
 const radiator=layer(shop,b=>{
   b(0,0,0,1.12,.51,.1,dark)
   for(let j=-5;j<=5;j++)b(0,j*.04,.056,1,.016,.018,metal)
   for(const side of [-1,1])b(side*.55,0,0,.079,.54,.15,blue)
   b(.41,.288,0,.14,.064,.11,0x7197bb)
 })
 const fan=layer(shop,b=>{
   b(0,0,0,.98,.46,.075,dark)
   for(const x of [-.24,.24]){
    for(let i=0;i<4;i++)b(x,0,.056,.39,.042,.04,metal,i*Math.PI/4)
    b(x,0,.085,.105,.105,.055,blue)
   }
 })
 const dolly=layer(shop,b=>{
   for(const s of [-1,1]){
    b(s*1.79,.084,.758,.49,.07,.87,blue)
    for(const z of [.48,1.04])b(s*1.79,.033,z,.38,.064,.08,dark)
   }
 })
 const stand=layer(shop,b=>{
    b(0,.78,0,1.19,.06,.24,blue)
    b(0,.435,0,.08,.72,.08,metal)
    b(0,.24,0,.135,.43,.135,blue)
    b(0,.076,0,.89,.059,.14,dark)
    for(const s of [-1,1])b(s*.4,.043,0,.07,.076,.54,metal)
 })
 // Two self-propelled wheel cradles slide in sideways, grip and lift.
 const carrier=layer(scene,b=>{
   for(const z of [-1.322,1.538]){
     b(1.115,.143,z,.225,.205,1.14,blue)
     b(1.233,.15,z,.018,.112,1.06,dark)
     b(1.245,.152,z,.016,.034,.44,white)
     b(1.13,.252,z,.21,.036,.89,metal)
     for(const s of [-1,1]){
       b(.864,.133,z+s*.264,.51,.077,.11,metal)
       b(.864,.183,z+s*.29,.49,.038,.085,dark)
       b(1.243,.18,z+s*.446,.018,.061,.099,0xffae3e)
       for(let n=0;n<3;n++)b(1.253,.138,z+s*(.275+n*.041),.016,.054,.021,ice)
     }
   }
 })
 const leftCarrier=carrier.clone();leftCarrier.scale.x=-1;scene.add(leftCarrier)
 const rollers=[]
 for(const z of [-1.322,1.538])for(const s of [-1,1]){
   const wheel=new T.CylinderGeometry(.094,.094,.133,16)
   wheel.rotateZ(Math.PI/2);wheel.translate(1.145,.094,z+s*.46)
   rollers.push(wheel)
 }
 const wheels=new T.Mesh(mergeGeometries(rollers),new T.MeshStandardMaterial({color:dark}))
 carrier.add(wheels);leftCarrier.add(wheels.clone())
 let travel=0
 return function update(p,dt,angle,raise,split,active,d){
  const speed=active?3.5*(1-ramp(p,.15,.93)+ramp(p,4.91,5)):0
  travel+=dt*speed

  const arrival=ramp(p,1.26,1.77),departure=ramp(p,4.18,5)
  const distance=15*(arrival+departure)
  const grip=ramp(p,1.01,1.17)-ramp(p,1.86,1.995)
  carrier.visible=leftCarrier.visible=grip>0
  carrier.position.x=4.4*(1-grip)
  leftCarrier.position.x=-carrier.position.x
  carrier.position.y=leftCarrier.position.y=-.078*(1-ramp(p,1.16,1.25)+ramp(p,1.78,1.87))
  shop.position.z=15-distance
  shop.visible=p>1&&p<5
  const exit=p>4.1
  city.visible=p<1.84||exit
  boundary.normal.z=exit?1:-1
  boundary.constant=exit? -shop.position.z-6.5:shop.position.z-6.5
  if(p<=1||p>=5)boundary.constant=45
  const openings=[1-ramp(p,1.64,1.99),ramp(p,4,4.32)]
  gates.forEach((g,i)=>{
    g.scale.y=1-.98*openings[i]
    g.position.y=3.6*(1-g.scale.y)
  })
  const extract=ramp(split,.53,1)
  engineCover.visible=intake.visible=coolant.visible=split>.4
  engineCover.position.set(0,.88+raise+.5*extract,1.53+.24*extract)
  intake.position.set(.4+.26*extract,.81+raise+.42*extract,1.81+.22*extract)
  coolant.position.set(-.42-.26*extract,.8+raise+.32*extract,1.84+.24*extract)
  // Hide the cutaway wall as a unit rather than leaving slices of cabinetry.
  const sideView=Math.sin(angle)
  bay.visible=air.visible=rack.visible=sideView>-.72
  opposite.visible=airRight.visible=otherRack.visible=sideView<.72
  ends.forEach((wall,i)=>{
    const behind=(i?1:-1)*Math.cos(angle)
    wall.visible=gates[i].visible=behind<.82||Math.abs(shop.position.z)>6
  })
  baySign.visible=bay.visible&&(camera.aspect<1||p<2.2)
  baySign.material.opacity=1-(camera.aspect>=1?ramp(p,2,2.2):0)
  indicators.visible=p>.22&&p<1.34&&Math.cos(p*21)>.1
  tiles.forEach((m,k)=>{m.position.z=((blockLength*k-travel-distance+32)%64+64)%64-32})
  const side=1
  platform.position.y=.065+raise
  lift.scale.y=raise+.035
  const repair=ramp(p,2.18,2.63)-ramp(p,3.38,3.83)
  const extension=ramp(split,.24,.97)
  dolly.visible=extension>0
  dolly.position.y=-.17*(1-extension)
  stand.visible=extension>0
  stand.scale.y=extension
  stand.position.z=2.2+1.12*extension
  fan.visible=radiator.visible=repair>0
  fan.position.set(0,.57+raise,2.12+.55*extension)
  radiator.position.set(0,.57+raise,2.18+1.14*extension)
  arm.visible=tool.visible=repair>.001
  arm.scale.y=repair
  arm.position.x=1.75*(1-repair)
  tool.scale.setScalar(repair)
  tool.position.set(.9+1.75*(1-repair),raise+.363,1.538)
  tool.rotation.x=.12*Math.sin(32*p)
  pads.forEach((m,i)=>{
   const u=i?1-ramp(p,3,3.38):ramp(p,2.63,3)
   const size=i?ramp(p,3,3.16):1-ramp(p,2.8,3)
   m.visible=split>.1&&size>0
   m.scale.setScalar(size)
   m.position.set(side*(.865+.64*u),raise+.38+u*.04,1.38+u*(i ? .37 : -.37))
  })
  return travel+15*departure
 }
}
