import * as T from 'three'
import {Batch,makeSheet,softened} from './coachwork.js'
const {sin,cos,min,max,sqrt,pow,abs,PI:pi}=Math,tau=2*pi
const V=(...a)=>new T.Vector3(...a)
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const lerp=(a,b,t)=>a+(b-a)*t
const sides=[-1,1],dashX=-.365

function instruments(root,mesh,metal,brushed){
 const g=new T.Group()
 g.position.set(dashX,.758,-.744);g.scale.setScalar(.886);g.rotation.x=-.29;root.add(g)
 const mount=new Batch(),rings=new Batch()
 const step=pi*1.515
 const dial=a=>pi*.742+step*a
 function ring(batch,x,y,z,r,size,tint){
  batch.push(new T.TorusGeometry(r,size,8,80).translate(x,y,z),tint)
 }
 const steel=0xaaa9ab
 // Curved leather binnacle above both LCDs, metal bezel, raised needle.
 const profile=softened([[-.208,-.051],[-.196,.021],[-.14,.067],[-.069,.085],[0,.087],[.069,.085],[.14,.067],[.196,.021],[.208,-.051],[.073,-.055],[.032,-.067],[-.034,-.067],[-.073,-.055]],.344,6)
 const shield=(batch,c,h,z1,k,z2)=>batch.surface(c,profile.length-1,1,(u,v,i)=>{
  const [x,y]=profile[i],s=v?k:h;return [x*s,y*s,v?z2:z1]
 })
 shield(mount,0x202029,1.043,-.066,1.061,.013)
 shield(mount,0x414450,1.061,.013,1.044,.023)
 shield(rings,0x898785,1.044,.023,1.023,.023)
 shield(mount,0x08090c,1.023,.023,1.0,-.003)
 mount.rod(0x151720,[0,0,-.019],[0,0,.004],.068,80)
 ring(rings,0,0,.008,.067,.0038,steel)
 ring(mount,0,0,.009,.061,.0024,0x222732)
 ring(rings,0,0,.011,.0605,.00081,0xcdcbca)
 const dialFace=makeSheet(768,768,(c,w,h)=>{
  c.translate(w/2,h/2)
  let grad=c.createRadialGradient(0,-32,64,0,0,379)
  grad.addColorStop(0,'#09101c');grad.addColorStop(.7,'#142436');grad.addColorStop(.93,'#0b141f');grad.addColorStop(1,'#364357')
  c.fillStyle=grad;c.fillRect(-384,-384,768,768)
  c.textAlign='center';c.textBaseline='middle'
  for(let i=0;i<=100;i++){
   const a=dial(i/100),r=i%10===0?294:i%2?334:319
   c.lineWidth=i%10===0?8:i%2?2.6:3.4;c.strokeStyle=i>84?'#ff6046':i%2?'#70859c':'#d0deec'
   c.beginPath();c.moveTo(cos(a)*r,sin(a)*r);c.lineTo(cos(a)*357,sin(a)*357);c.stroke()
   if(i%10===0){
    c.fillStyle=i>84?'#ff7d61':'white';c.font='600 51px Segoe UI';c.fillText(i*5,247*cos(a),247*sin(a))
   }
  }
  c.strokeStyle='#51667c';c.lineWidth=3;c.beginPath();c.arc(0,0,188,0,tau);c.stroke()
  c.font='600 italic 52px Segoe Script,Georgia';c.fillStyle='#cad7e5';c.fillText('Chiron',0,-103)
  c.font='32px Segoe UI';c.fillStyle='#b2c4d4';c.fillText('km/h',0,122)
  c.fillStyle='#f0e6dd';c.font='bold 25px Arial';c.fillText('B U G A T T I',0,288)
 })
 const face=mesh(g,new T.CircleGeometry(.064,80),new T.MeshBasicMaterial({map:dialFace}),0,0,.007,false)
 const needle=new T.Group();g.add(needle);needle.name="Needle"
 const indicator=new T.Shape()
 indicator.moveTo(-.012,-.0017);indicator.lineTo(.054,-.0009);indicator.lineTo(.059,0);indicator.lineTo(.054,.00091);indicator.lineTo(-.012,.00172)
 mesh(needle,new T.ShapeGeometry(indicator),new T.MeshBasicMaterial({color:0xff4921}),0,0,.012,false)
 mount.rod(0x080b12,[0,0,.01],[0,0,.019],.008,32)
 ring(rings,0,0,.019,.007,.0008,steel)
 const glass=new T.MeshBasicMaterial({color:0x89bbee,transparent:true,opacity:.042,depthWrite:false})
 mesh(g,new T.CircleGeometry(.0615,64),glass,0,0,.022,false)
 mesh(g,mount.geom(),metal,0,0,0,false)
 mesh(g,rings.geom(),brushed,0,0,0,false)
 const panel=makeSheet(1024,384,()=>{})
 panel.minFilter=T.LinearFilter;panel.generateMipmaps=false
 const ctx=panel.image.getContext('2d')
 const display=mesh(g,new T.PlaneGeometry(.411,.1541),new T.MeshBasicMaterial({map:panel,alphaTest:.33}),0,.007,0,false)
 function LCD(c){
  c.save();c.clearRect(0,0,1024,384);c.translate(512,209)
  c.beginPath()
  for(let [x,y] of profile)c.lineTo(x*2501,-y*2501)
  c.closePath();c.clip()
  let grad=c.createLinearGradient(0,-164,0,145)
  grad.addColorStop(0,'#182637');grad.addColorStop(.51,'#09111a');grad.addColorStop(1,'#06090e')
  c.fillStyle=grad;c.fillRect(-522,-230,1044,452)
  c.textAlign='center';c.textBaseline='middle'
 }
 let lim=0,prior=''
 function refresh(dt,inside,v,rpm,gear,manual,boost,night){
  const kmh=Math.hypot(v.x,v.y)*3.6
  needle.rotation.z=-dial(kmh/500)
  lim+=dt
  if(!inside&&lim<.3&&prior)return
  if(lim<1/36&&prior)return
  lim=0
  const rev=Math.round(rpm/50)*50,speed=Math.round(kmh)
  const state=[speed,gear,rev,manual,night,Math.round(boost*20)].join(' ')
  if(prior===state)return
  prior=state
  const c=ctx
  LCD(c)
  let print=(s,x,y,size,fill='#f4f7fb',weight='600')=>{
   c.fillStyle=fill;c.font=weight+' '+size+'px Segoe UI, Arial';c.fillText(String(s),x,y)
  }
  print(gear===-1?'R':gear||'N',-277,2,105)
  print(manual?'MANUAL':'AUTO',-277,64,24,'#70c5ff')
  print(speed,271,2,80)
  print('km/h',271,64,25,'#77ccff')
  for(let k=0;k<32;k++){
   let f=k/32,l=(k%4===0?10:7),x=-433+7.51*k
   c.fillStyle=(rpm/8000>f)?(k>=27?'#f13c25':'#5fbdfd'):'#283445'
   c.fillRect(x,107+sin(f*pi)*4-l,5.72,l+9)
  }
  print(rev+'   RPM',-261,-94,26,rpm>6750?'#ff5e30':'#a7bedd')
  print('W 1 6',267,-94,26,'#a7bedd','700')
  for(let k=0;k<16;k++){
   c.fillStyle=k/16<boost?'#91d5ff':'#263647'
   c.fillRect(213+k*13.5,103,9.5,8)
  }
  c.restore()
  panel.needsUpdate=true
  display.material.color.setScalar(night?.71:1)
  face.material.color.setScalar(night?.79:1)
 }
 return refresh
}


// A single atlas keeps the switch legends backlit and legible at night.
function controls(root,mesh){
 const glyphs=makeSheet(768,264,c=>{
  c.font='600 36px Segoe UI, Arial';c.fillStyle='#e7f3ff'
  c.textAlign='center';c.textBaseline='middle'
  for(const [j,row] of [['RES +','SET −','‹','›'],['LIM','I/O','−','+'],['MAIN','CNL','◀','▶']].entries()){
   for(let i=0;i<4;i++)c.fillText(row[i],89+i*195,44+j*88)
  }
 })
 const v=[],uv=[],indices=[]
 for(const side of sides)for(let j=0;j<3;j++){
  const base=v.length/3,x=side*.122,y=.006+(1-j)*.0138
  for(const [u,t] of [[0,0],[1,0],[1,1],[0,1]]){
   const d=(u-.5)*.068
   v.push(x+d,y+d*.063*side+(t-.5)*.011,.0138)
   uv.push((side>0?.5:0)+u*.5,1.-(j+1-t)/3)
  }
  indices.push(base,base+1,base+2,base,base+2,base+3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 const m=new T.MeshBasicMaterial({map:glyphs,transparent:true,opacity:.81,depthWrite:false})
 mesh(root,g,m,0,0,0,false)
 return m
}
function shifters(steering,mesh,metal,brushed){
 const panels=[]
 for(const k of sides){
  const paddle=new T.Group(),trim=new Batch(),rim=new Batch()
  steering.add(paddle)
  const x=k*.133
  trim.box(0x8a8992,x,.009,-.043,.022,.069,.009,.006,0,k*.35,k*.16)
  trim.box(0xb4b5ba,k*.128,.047,-.042,.026,.046,.0085,.007,0,k*.35,k*.16)
  rim.box(0x111b2e,k*.127,.056,-.036,.012,.002,.002,0,k*.35,k*.16)
  if(k>0)rim.box(0x111b2e,k*.127,.056,-.036,.002,.012,.002,0,k*.35,k*.16)
  for(let j=0;j<3;j++)rim.box(0x464a53,x-k*j*.001,.009+.004*j,-.0375,.015,.001,.002,0,k*.35,k*.16)
  mesh(paddle,trim.geom(),brushed,0,0,0,false)
  mesh(paddle,rim.geom(),metal,0,0,0,false)
  panels.push(paddle)
 }
 let prior=0,t=0,index=0
 return (dt,gear,manual)=>{
  if(prior!==gear&&prior>0&&gear>0&&manual){
   index=gear>prior?1:0
   t=.129
  }
  prior=gear
  panels[0].position.z=panels[1].position.z=0
  if(t>0){
   panels[index].position.z=.012*smooth(0,.095,t)
   t=max(0,t-dt)
  }
 }
}

function wheelColumn(root,mesh,leather,metal,brushed,logo){
 const hub=new T.Group(),steering=new T.Group()
 hub.position.set(dashX,.716,-.531);hub.rotation.x=-.285
 root.add(hub);hub.add(steering);steering.name="WheelColumn"
 const hide=new Batch(),rim=new Batch(),trim=new Batch()
 function wheel(a,offset=0,d=0){
  const bump=.006*smooth(.5,.83,abs(sin(a)))
  const r=.189+offset+bump
  return [sin(a)*r,max(-.144-offset,r*cos(a)),d]
 }
 function roundGrip(a){
  return .017+.002*pow(sin(a),2)+.0048*expTaper(abs(cos(a))-.38,.152)
 }
 function expTaper(t,w){return Math.exp(-t*t/(w*w))}
 function handle(batch,color,lo,hi,extra=0){
  batch.surface(color,max(3,Math.ceil(27*(hi-lo))),20,(x,y)=>{
   const a=lerp(lo,hi,x),b=y*tau,r=roundGrip(a)+extra
   return wheel(a,r*cos(b),r*sin(b)*1.09)
  })
 }
 // Carbon crown, leather thumb grips and a machined centre mark.
 handle(hide,0x242836,-.913,.913)
 handle(hide,0x171d2a,2.249,tau-2.249)
 for(let sign of sides){
  const a=sign===1?0:pi
  handle(hide,0x292d37,a+.913,a+2.249)
  for(let b of [.913,2.249])handle(trim,0xbab8ae,a+b-.019,a+b+.019,.001)
 }
 handle(rim,0x026afd,-.046,.046,.00094)
 for(let sign of sides)for(let i=0;i<85;i++){
  const a=(i+.14)*.029*sign
  hide.rod(abs(a)<.91?0x2673bc:0x046cd4,wheel(a,-.0116,roundGrip(a)*.852),wheel(a+.014*sign,-.0116,roundGrip(a)*.852),.00087,4)
 }
 // Horseshoe boss. Each layer of the trim is formed along the same edge.
 const outline=softened([[-.066,-.012],[-.065,.033],[-.044,.063],[0,.075],[.044,.063],[.065,.033],[.066,-.012],[.052,-.058],[-.052,-.058]],.42,7)
 function boss(part,col,r0,z0,r1,z1){
  part.surface(col,outline.length-1,1,(u,v,i)=>{
   let [x,y]=outline[i],r=v?r1:r0;return [x*r*.904,y*r*.88,v?z1:z0]
  })
 }
 boss(rim,0x12151d,1.06,-.045,1.06,0)
 boss(trim,0xbcc5d0,1.06,0,1.011,.012)
 boss(hide,0x17243a,1.011,.012,.87,.021)
 boss(trim,0x9097a3,.87,.021,.844,.021)
 boss(rim,0x0f4c9d,.844,.021,.815,.022)
 boss(hide,0x273149,.815,.022,.764,.028)
 boss(hide,0x222634,.764,.028,0,.032)
 const eb=mesh(steering,new T.PlaneGeometry(.055,.048),new T.MeshBasicMaterial({map:logo,transparent:true,opacity:.84,depthWrite:false}),0,.006,.0321,false)
 for(let i=0;i<outline.length-1;i++){
  const pt=(t,z)=>[.756*outline[i][0]*(1.-t)+.756*outline[i+1][0]*t,.736*outline[i][1]*(1.-t)+.736*outline[i+1][1]*t,z]
  hide.rod(0x0d6ad3,pt(.04,.026),pt(.71,.026),.00077,4)
 }
 for(let k of sides){
  // Polished forks and satin face of the switch pods.
  trim.box(0x898b93,k*.117,.006,-.007,.139,.052,.024,.009,0,0,k*.065)
  rim.box(0x080d18,k*.122,.006,.006,.078,.044,.009,.004,0,0,k*.063)
  for(let a of [-1,0,1]){
   rim.box(0x353f51,k*.122,.006+a*.0138,.011,.071,.0119,.0052,.0023,0,0,k*.063)
   trim.box(0xc2c2c0,k*.122,.0009+a*.0138,.013,.062,.00094,.001,0,0,k*.063)
   trim.box(0x778091,k*.122,.006+a*.0138,.014,.0059,.008,.003,.0016,0,0,k*.063)
  }
  rim.rod(0x0f121c,[k*.086,-.046,-.024],[k*.086,-.046,.001],.021,24)
  trim.rod(0xd1c4b2,[k*.086,-.046,.001],[k*.086,-.046,.003],.018,24)
  rim.rod(k>0?0x0269c3:0x0462b8,[k*.086,-.046,.003],[k*.086,-.046,.006],.0155,28)
  const glyph=makeSheet(128,128,(c,w,h)=>{
   c.font='bold 29px Arial';c.textAlign='center';c.fillStyle='white'
   if(k>0)c.fillText('MODE',64,72);else {c.fillText('START',64,59);c.fillText('STOP',64,87)}
  })
  mesh(steering,new T.PlaneGeometry(.025,.025),new T.MeshBasicMaterial({map:glyph,transparent:true,opacity:.71,depthWrite:false}),k*.086,-.046,.007,false)

 }
 trim.box(0xb0b1ac,0,-.097,-.011,.041,.095,.018,.006)
 rim.box(0x14161f,0,-.096,.0001,.025,.071,.011,.004)
 rim.rod(0x0d1018,[0,0,-.157],[0,0,-.031],.05,30)
 mesh(steering,hide.geom(),leather,0,0,0,false)
 mesh(steering,rim.geom(),metal,0,0,0,false)
 mesh(steering,trim.geom(),brushed,0,0,0,false)
 const legends=controls(steering,mesh),pull=shifters(steering,mesh,metal,brushed)
 return (turn,light,dt,gear,manual)=>{
  legends.opacity=.586+.26*light
  pull(dt,gear,manual)
  steering.rotation.z=-turn
  eb.material.opacity=.41+.42*light
 }
}


// Soft leather sections follow the cowl, door and transmission tunnel.
// Keep the fine grooves, bezels and bezelled buttons in the shared batches.
function cockpitTrim({hide,carbon,metalwork,seams,pillars,night,sky,navy}){
 const anthracite=0x262933, blue=0x075dba,edge=0x17181d
 const rightEnd=new T.CatmullRomCurve3([
  V(.065,.765,-.827),V(.23,.767,-.812),V(.46,.756,-.813),
  V(.603,.745,-.794),V(.655,.724,-.773),V(.681,.676,-.762),
  V(.681,.622,-.778),V(.642,.57,-.801),V(.566,.554,-.831),V(.151,.551,-.846)
 ])
 const shell=(f,n=34)=>Array.from({length:n+1},(_,j)=>f(j/n))
 // Padded fascia rolls under the lip of the dash.
 const cushion=(x,t)=>{
  const b=t*pi,bulge=Math.exp(-((abs(x)-.34)**2)*24)
  return [x,.655+.109*cos(b)-.019*x*x,-.843+.078*sin(b)+.035*x*x+.002*bulge]
 }
 hide.surface(0x323441,46,24,(u,v)=>cushion((u-.5)*1.418,v))
 hide.surface(0x151720,34,7,(u,v)=>{
  const [x,y,z]=cushion((u-.5)*1.418,.854)
  return [x,y-.051*v,z-.132*v*v]
 })
 hide.box(edge,0,.574,-.889,1.391,.319,.176,.044)
 for(const sign of sides){
  const lip=shell(t=>{let q=rightEnd.getPoint(t);return [q.x*sign,q.y,q.z]})
  hide.tube(blue,lip,.0112,false,10)
  seams.tube(0x1780d4,lip.map(([x,y,z])=>[x,y+.001,z+.012]),.00116)
  for(let j=0;j<33;j++){
   const x=sign*(.102+j*.0152)
   const pt=x=>{const [u,y,z]=cushion(x,.25);return [u,y,z+.0008]}
   hide.rod(0x4775a3,pt(x),pt(x+.0076*sign),.00067,4)
  }
  // Curved, upright air outlets on either side of the dashboard.
  for(const x of [.139,.629]){
   const px=sign*x,side=x<.3?-1:1,z=-.755+.033*x*x
   const face=(a,r,d)=>{
    const y=.046*cos(a),q=sign*side*(.004-y*y*4.95)
    return [px+r*.0141*sin(a)+q,.664+r*y,z+d-y*.127]
   }
   const bezel=(batch,col,r,d,v,w)=>batch.surface(col,44,1,(a,b)=>face(a*tau,b?v:r,b?w:d))
   bezel(hide,0x0a0c11,1.395,-.025,1.31,.003)
   bezel(carbon,0x0b0c0f,1.31,.003,1.206,.007)
   bezel(metalwork,0xd2d3d4,1.206,.007,1.127,.008)
   bezel(metalwork,0x8c919c,1.127,.008,1.008,.005)
   bezel(carbon,0x05070b,1.008,.005,.99,-.002)
   bezel(hide,0x020307,.99,-.002,0,-.003)
   const van=(y,d)=>[px+sign*side*(.004-y*y*4.95),.664+y,z+.001+d-y*.127]
   for(let j=-4;j<=4;j++){
    const h=j*.0088,p=van(h,.0005),w=.0132*sqrt(1-(h/.044)**2)
    carbon.rod(0x272a32,[p[0]-w,p[1],p[2]],[p[0]+w,p[1],p[2]],.00094,5)
   }
   metalwork.tube(0xbebec3,shell(a=>van(.089*(a-.5),.004),8),.00189)
   metalwork.rod(0xc4c7ce,van(-.012,.005),van(.012,.005),.0041,10)
   hide.rod(0x14161c,van(-.009,.0075),van(.009,.0075),.0019,8)
  }
  // Door top, rubber reveal and a single recessed demister grille.
  const ledge=(u,v)=>{
   const z=lerp(-.772,.224,u)
   return [sign*(.646+.152*v),.794+.048*v-.011*v*v+.009*sin(pi*u),z]
  }
  pillars.surface(navy,18,9,ledge)
  pillars.surface(0x222531,18,9,(s,t)=>{
   const z=-.721+.389*s
   const outer=sign*(.769-.11*s),inner=sign*(.628+.026*cos(s*3.5))
   return [lerp(outer,inner,t),.805+.247*s-.041*cos(2.2*s)+.081*t*s-.02*sin(pi*t),z-.006*t]
  })
  pillars.tube(0x101219,shell(t=>ledge(t,.934),11),.006)
  pillars.box(0x171a23,sign*.705,.791,-.719,.14,.065,.134,.03)
  pillars.tube(0x171b25,[[sign*.782,.819,-.582],[sign*.759,.88,-.564],[sign*.722,.944,-.541],[sign*.677,.976,-.508]],.0084,false,10)
  const path=softened([[-.014,-.145],[.014,-.145],[.014,.145],[-.014,.145]],.139,5)
  const pt=(x,z,y=0)=>{
   const v=(.697+x-.646)/.152
   let q=ledge((z+.293)/.996,v);q[1]+=y;return q
  }
  const oval=(batch,col,r,h,q,k)=>batch.surface(col,path.length-1,1,(s,t,i)=>{
   const [x,z]=path[i],u=t?q:r
   return pt(x*u,z*u,(t?k:h)+.0027)
  })
  oval(hide,0x080a10,1.11,-.003,1.07,.0014)
  oval(metalwork,0x898a8f,1.07,.0014,1.02,.0028)
  oval(metalwork,0xbbbdc5,1.02,.0028,.93,.0023)
  oval(hide,0x05070b,.93,.0023,0,.0016)
  for(let k=-9;k<=9;k++)carbon.rod(0x30333b,pt(-.012,k*.0145,.00498),pt(.012,k*.0145,.00498),.00117,5)
  // A continuous blue inner panel and a chromed door release.
  hide.box(blue,sign*.684,.622,-.229,.101,.269,1.135,.041)
  const grab=[[sign*.631,.695,-.511],[sign*.616,.683,-.464],[sign*.611,.597,-.384],[sign*.609,.542,-.318],[sign*.605,.526,-.196],[sign*.609,.546,.03]]
  hide.tube(blue,grab,.018,false,14)
  seams.tube(0x1869bd,grab.map(([x,y,z])=>[x-.015*sign,y+.007,z]),.001)
  hide.box(0x081731,sign*.632,.683,-.395,.042,.066,.233,.019)
  metalwork.box(0xccccce,sign*.609,.688,-.392,.011,.043,.198,.012)
  carbon.box(0x0a0d13,sign*.601,.688,-.368,.008,.028,.125,.011)
  metalwork.tube(0xbebcc3,[[sign*.604,.692,-.438],[sign*.593,.698,-.381],[sign*.592,.697,-.343],[sign*.6,.69,-.317]],.006)
  metalwork.rod(0xb3b7c4,[sign*.61,.689,-.464],[sign*.594,.689,-.464],.016,24,.011)
  carbon.rod(0x060c15,[sign*.594,.689,-.464],[sign*.592,.689,-.464],.008,24)
 }
 // Dark carpet and the footwells stay below the steering column.
 hide.box(0x0a0d12,0,.291,-.282,1.49,.117,1.63,.025)
 hide.box(night,0,.467,-.968,1.454,.27,.25,.055)
 hide.box(0x11131b,dashX,.616,-.769,.256,.18,.119,.054)
 carbon.rod(0x0a0e15,[dashX,.603,-.798],[dashX,.671,-.604],.042,33,.033)
 // Headliner and edge seal. The exterior can still be seen in photo mode.
 pillars.surface(0x10121a,24,8,(u,v)=>{
  const x=(u-.5)*1.34
  return [x,1.087-.025*x*x+.006*v,-.451+.136*x*x+v*.634]
 })
 pillars.tube(0x12131a,shell(u=>{
  const x=(u-.5)*1.29
  return [x,1.087-.025*x*x,-.451+.136*x*x]
 }),.0066,false,9)
}

export function cockpit({car,mesh,grade,grainMap,logo,probeTexture}){
 const root=new T.Group();car.add(root);root.name="Interior"
 const leather=new T.MeshStandardMaterial({roughness:.627,metalness:.033,vertexColors:true,side:T.DoubleSide})
 const metal=new T.MeshStandardMaterial({roughness:.39,metalness:.47,vertexColors:true,side:T.DoubleSide})
 const brushed=new T.MeshStandardMaterial({roughness:.332,metalness:.64,vertexColors:true,side:T.DoubleSide})
 for(let [material,r] of [[leather,0],[metal,.044],[brushed,.22]]){
  material.customProgramCacheKey=()=>'cabin'+r
  material.onBeforeCompile=o=>{
   Object.assign(o.uniforms,{grade,grainMap,interiorEnv:probeTexture})
   o.vertexShader='varying vec3 surfaceV;\n'+o.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfaceV=position;')
   o.fragmentShader='varying vec3 surfaceV;uniform samplerCube interiorEnv;uniform sampler2D grainMap;uniform float grade;\n'+o.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 v=normalize(vViewPosition);
    float rim=1.-clamp(dot(v,normal),0.,1.);
    float t=texture2D(grainMap,(surfaceV.xy+surfaceV.z*vec2(.31,.89))*4.56).r;
    vec3 spec=normalize((vec4(reflect(-v,normal),0.)*viewMatrix).xyz);
    float intensity=.06+grade*.94;
    float occlusion=1.-step(.32,surfaceV.y)*(.82-.82*smoothstep(.518,.824,surfaceV.y));
    float hood=length((surfaceV.xy-vec2(-.365,.748))*vec2(4.4,8.6));
    occlusion*=1.-.52*(1.-smoothstep(.96,1.31,hood))*smoothstep(.60,.75,-surfaceV.z);
    outgoingLight*=.775;
    outgoingLight+=diffuseColor.rgb*vec3(.141,.21,.30)*(.22+.39*grade);
    ${r>0?`
    vec3 finish=textureCube(interiorEnv,spec,2.31).rgb;
    outgoingLight+=finish*(${r}+pow(rim,4.)*.135)*(.6+.7*t);
    outgoingLight+=.044*vec3(.35,.46,.68)*rim;
    `:`
    outgoingLight*=.79+.41*t;
    outgoingLight+=vec3(.014,.021,.028)*rim*rim*(.3+grade);
    `}
    outgoingLight*=occlusion;
    #include <opaque_fragment>
   `)
  }
 }
 const hide=new Batch(),carbon=new Batch(),metalwork=new Batch(),seams=new Batch(),pillars=new Batch()
 const ivory=0x155daa,navy=0x202633,night=0x191d27,sky=0x0278cd
 cockpitTrim({hide,carbon,metalwork,seams,pillars,night,sky,navy})
 hide.box(0x141621,0,.729,.433,1.186,.517,.196,.058)
 // A padded upper pad, glazed instrument hood and curved leather facia.
 hide.box(navy,0,.690,-.976,1.454,.188,.376,.067)

 hide.box(navy,dashX,.727,-.92,.464,.151,.219,.04)
 // Arched instrument brow, with a raised, contrast-colour seam.
 const hood=(a,z)=>{
  const arc=Math.sin(a*pi)**.52
  return [dashX+.226*(2*a-1),.724+.13*arc-.045*smooth(.05,.16,z),-.735-z]
 }
 hide.surface(navy,46,16,(u,v)=>{
  let [x,y,z]=hood(u,v*.226)
  return [x,y,z]
 })
 hide.surface(0x151921,46,2,(u,v)=>{
  const [x,y,z]=hood(u,0)
  return [x,y-.012*v,z-.015*v*v]
 })
 let topLine=Array.from({length:31},(_,i)=>hood((.7+i)/31.4,.005))
 hide.tube(0x978b7c,topLine,.0025)
 seams.tube(0x185a9d,topLine.map(([x,y,z])=>[x,y-.004,z+.004]),.00118)
 for(let sign of sides){
  pillars.tube(0x262938,[[sign*.652,.761,-.879],[sign*.684,.831,-.834],[sign*.699,.884,-.723],[sign*.651,.976,-.542],[sign*.593,1.081,-.38],[sign*.57,1.146,-.284]],.036,false,14)
  pillars.tube(navy,[[sign*.657,.773,-.91],[sign*.663,.801,-.822],[sign*.694,.796,-.726],[sign*.706,.787,-.606]],.043)
  pillars.tube(0x161924,[[0,.758,-1.016],[sign*.331,.753,-1.021],[sign*.523,.765,-.985],[sign*.647,.757,-.889],[sign*.68,.762,-.749]],.046,false,12)

 }
 carbon.surface(0x171923,44,6,(u,v)=>{
  const x=1.447*(u-.5)
  return [x,.78+.017*cos(x*4.1)-.012*v,-.965-v*.209+.375*x*x]
 })
 for(let x of [-.288,.244])carbon.tube(0x0b0e14,[[x-.18,.797,-1.119],[x-.084,.805,-1.121],[x+.04,.804,-1.115],[x+.16,.803,-1.095]],.004)

 for(let side of sides){
  const p=side
  // Seats, adjustable headrests, door cards and the two seam colours.
  hide.box(0x354357,p*.38,.708,.144,.478,.546,.18,.068,.23)
  hide.box(ivory,p*.38,.769,.107,.36,.388,.101,.052,.227)
  hide.box(navy,p*.38,.973,.205,.26,.183,.144,.059,.174)
  hide.box(ivory,p*.38,.975,.17,.229,.139,.093,.044,.184)
  for(let k of sides){
   hide.box(navy,p*.38+k*.18,.732,.058,.098,.392,.133,.053,.234,0,k*.09)
   seams.tube(sky,[[p*.382+k*.109,1.015,.128],[p*.382+k*.099,.945,.112],[p*.38+k*.152,.899,.066],[p*.38+k*.174,.798,-.008],[p*.38+k*.159,.58,-.058]],.0016)
  }
  for(let i=-3;i<=3;i++){
   const x=p*.38+i*.038
   hide.rod(0x0b3c73,[x,.58,.008],[x,.894,.084],.0011,6)
  }
  hide.box(navy,p*.705,.598,-.204,.093,.393,1.239,.037)
  hide.box(night,p*.699,.779,-.228,.116,.039,1.162,.017)
  let seam=[[p*.652,.761,.26],[p*.652,.761,-.384],[p*.642,.76,-.681],[p*.571,.743,-.803],[p*.468,.737,-.824]]
  seams.tube(sky,seam,.0022)
  hide.tube(night,seam.map(([x,y,z])=>[x,y+.006,z]),.0025)

 }
 // The polished spine follows a shallow S curve toward the gear lever.
 const spine=[[0,.783,-.934],[0,.777,-.811],[0,.708,-.735],[0,.583,-.649],[0,.52,-.55],[0,.481,-.345],[0,.493,.115]]
 const bridge=new T.CatmullRomCurve3(spine.map(p=>V(...p)))
 function ribbon(batch,tint,offset,width,side=0){
  batch.surface(tint,55,16,(u,v)=>{
   const p=bridge.getPoint(u),n=bridge.getTangent(u)
   const w=width*(.86+.14*sin(u*pi)+.16*smooth(.6,.85,u))
   const rise=offset-(v-.5)**2*width*.61
   return [(v-.5)*w+side,p.y+n.z*rise,p.z-n.y*rise]
  })
 }
 ribbon(carbon,0x131726,.005,.23)
 ribbon(metalwork,0xb7b6b1,.008,.065)
 hide.box(navy,0,.484,-.287,.19,.167,.988,.069)
 for(let i=0;i<4;i++){
  const t=.224+i*.066,center=bridge.getPoint(t),n=bridge.getTangent(t)
  const pt=q=>[0,center.y+n.z*q,center.z-n.y*q]
  metalwork.rod(0xa8a8ac,pt(.006),pt(.022),.021,28,.019)
  carbon.rod(0x060910,pt(.023),pt(.024),.0161,28)
  metalwork.rod(0xdadad2,pt(.024),pt(.025),.0153,28)
  carbon.rod(0x10151a,pt(.025),pt(.0256),.0144,28)
  seams.rod(0x62b4f5,pt(.0258),pt(.026),.002,12)
  for(let k=0;k<12;k++){
   const a=(k-5.5)*.36
   let marks=pt(.0261);marks[0]+=.011*sin(a);marks[1]+=.011*n.z*cos(a);marks[2]-=.011*n.y*cos(a)
   seams.rod(k<8?0x94cfff:0x6f7894,marks,[marks[0],marks[1]+.0005*n.y,marks[2]+.0005*n.z],.00075,4)
  }
 }
 metalwork.rod(0x9a9c9d,[0,.485,-.477],[0,.617,-.456],.014,18,.023)
 carbon.box(0x0d1420,0,.617,-.454,.049,.047,.065,.017)
 for(let [batch,m] of [[hide,leather],[carbon,metal],[metalwork,brushed]])mesh(root,batch.geom(),m,0,0,0,false)
 const seamM=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 mesh(root,seams.geom(),seamM,0,0,0,false)
 const pillarTrim=mesh(root,pillars.geom(),leather,0,0,0,false)
 const reflect=interiorMirror(root,mesh,metal,brushed,probeTexture)
 const detail=new T.Group(); detail.name="Cockpit"
 root.add(detail)
 const steer=wheelColumn(detail,mesh,leather,metal,brushed,logo)
 const refresh=instruments(detail,mesh,metal,brushed)
 let turn=0
 const v=new T.Vector2()
 return (dt,view,bearing,steerRoad,speed,side,rpm,gear,manual,boost,night,angle)=>{
  const inside=view===3
  pillarTrim.visible=inside;pillarTrim.name="Pillars"
  reflect(inside,angle,night)
  detail.visible=inside||Math.cos(bearing)<.47
  const wanted=T.MathUtils.clamp(steerRoad*9.83,-4.84,4.84)
  turn+=(wanted-turn)*(1.-Math.exp(-dt*26))
  steer(turn,grade.value,dt,gear,manual)
  if(detail.visible)refresh(dt,inside,v.set(speed,side),rpm,gear,manual,boost,night)
 }
}

// Reuse the live, car-free environment probe. A narrow angular field
// keeps the reversed rear view readable with no second scene render.
function interiorMirror(root,mesh,metal,brushed,probe){
 const group=new T.Group()
 group.position.set(-.045,1.068,-.717)
 group.rotation.set(.111,-.47,-.01,'YXZ')
 root.add(group);group.name="Mirror"
 const mount=new Batch(),trim=new Batch()
 const points=softened([[-.105,-.027],[.105,-.027],[.112,.028],[-.112,.028]],.286,6)
 const sheet=(target,color,p,q,r,s)=>target.surface(color,points.length-1,1,(u,v,i)=>{
  const [x,y]=points[i],k=v?q:p
  return [x*k,y*k,v?s:r]
 })
 sheet(mount,0x11131a,.75,1.061,-.022,-.002)
 sheet(mount,0x20232a,1.061,1.039,-.002,.002)
 sheet(trim,0x575b64,1.039,1,.002,.003)
 mount.rod(0x17171a,[0,.012,-.021],[0,.061,.009],.01,9,.007)
 mount.rod(0x0b0c0e,[0,.07,.01],[0,.061,.009],.021,13,.017)
 mesh(group,mount.geom(),metal,0,0,0,false)
 mesh(group,trim.geom(),brushed,0,0,0,false)
 const cut=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
 const mat=new T.ShaderMaterial({
  uniforms:{panorama:probe,back:{value:0},dark:{value:0}},
  vertexShader:`varying vec2 coord;
   void main(){coord=position.xy/vec2(.11,.028);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
   varying vec2 coord;
   uniform samplerCube panorama;
   uniform float back,dark;
   void main(){
    vec3 v=normalize(vec3(coord.x*.514,coord.y*.132-.041,1.));
    vec3 r=vec3(cos(back)*v.x-sin(back)*v.z,v.y,sin(back)*v.x+cos(back)*v.z);
    vec3 col=textureCube(panorama,r,-.33).rgb;
    col=col*vec3(.62,.712,.79)+vec3(.0031,.0055,.0083)*(1.-dark*.59);
    col*=1.-.23*dot(coord,coord);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 })
 mesh(group,new T.ShapeGeometry(cut),mat,0,0,.002,false)
 return (inside,angle,night)=>{
  group.visible=inside
  mat.uniforms.back.value=angle
  mat.uniforms.dark.value=night?1:0
 }
}


