import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const {sin,cos,abs,pow,sqrt,max,min,PI:pi}=Math,tau=pi*2
const V=(...a)=>new T.Vector3(...a)
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const lerp=(a,b,t)=>a+(b-a)*t
const sides=[-1,1]
// Build indexed, coloured batches at load time. Separate by material and
// motion (shell, knuckle or wheel) rather than per bolt or per blade.
export class Batch{
 p=[];c=[];f=[];n=[]
 push(g,tint=0xffffff){
  const {position:a,normal:n}=g.attributes,offset=this.p.length/3
  if(!n)g.computeVertexNormals()
  let col=typeof tint==='number'?new T.Color(tint):null
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
   this.p.push(x,y,z)
   let b=n||g.attributes.normal
   this.n.push(b.getX(i),b.getY(i),b.getZ(i))
   let c=col||new T.Color(tint(x,y,z,i))
   this.c.push(c.r,c.g,c.b)
  }
  if(g.index)for(const j of g.index.array)this.f.push(j+offset)
  else for(let i=0;i<a.count;i++)this.f.push(offset+i)
  return this
 }
 geom(){
  const g=new T.BufferGeometry()
  for(let [name,data] of [['position',this.p],['color',this.c],['normal',this.n]])g.setAttribute(name,new T.Float32BufferAttribute(data,3))
  g.setIndex(this.f)
  return g
 }
 box(tint,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){
  let g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
  return this.push(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),tint)
 }
 rod(tint,p,q,r,steps=10,r2=r){
  let a=V(...p),b=V(...q),d=b.clone().sub(a),c=a.lerp(b,.5)
  const g=new T.CylinderGeometry(r2,r,d.length(),steps)
  return this.push(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())).translate(c.x,c.y,c.z),tint)
 }
 tube(tint,path,r,closed=false,n=6){
  let c=new T.CatmullRomCurve3(path.map(q=>V(...q)),closed)
  return this.push(new T.TubeGeometry(c,path.length*3,r,n,closed),tint)
 }
 surface(color,m,n,f){
  let p=[],ix=[]
  for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
   p.push(...f(i/m,j/n,i,j))
   let a=i*(n+1)+j
   if(i*j)ix.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
  }
  let g=new T.BufferGeometry()
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(ix)
  return this.push(g,color)
 }
}

// Round the shoulders of a polygon, retaining the straight flanks.
export function softened(pts,amount=.16,sub=5){
 const ring=[]
 for(let i=0;i<pts.length;i++){
  let p=pts[(i+pts.length-1)%pts.length],q=pts[i],r=pts[(i+1)%pts.length]
  for(let j=0;j<=sub;j++){
   let k=j/sub
   ring.push(q.map((v,d)=>v+amount*((1-k)**2*(p[d]-v)+k*k*(r[d]-v))))
  }
 }
 return [...ring,ring[0]]
}

export function bodyDetails({car,mesh,metal,facets,shadow,bodyMaterial,black,glass,grainMap,grade,energy}){
 const shell=new Batch(),hardware=new Batch()
 // The exhaust escutcheon has a stepped outer bevel and twin recessed
 // six-sided mouths. A narrow rib separates the two flow paths per bank.
 for(const side of sides){
  const ring=softened([[.011,.274],[.048,.205],[.166,.205],[.252,.279],[.219,.333],[.046,.333]],.187)
  const section=(p,s,z)=>[side*(.123+(p[0]-.123)*s),.269+(p[1]-.269)*s,z+(p[1]-.269)*.249-(p[0]-.13)*.019]
  function skirt(batch,c,from,to){
   batch.surface(c,ring.length-1,1,(u,v,i)=>section(ring[i],...v?to:from))
  }
  skirt(shell,0x181a23,[1.13,2.187],[1.125,2.278])
  skirt(hardware,0x61606a,[1.125,2.278],[1.091,2.292])
  skirt(hardware,0xd3cabc,[1.091,2.292],[1.055,2.295])
  skirt(hardware,0xa49b96,[1.055,2.295],[.962,2.294])
  skirt(hardware,0xc3c7cf,[.962,2.294],[.924,2.289])
  skirt(shell,0x555065,[.924,2.289],[.893,2.269])
  skirt(shell,0x6b5345,[.893,2.269],[.883,2.254])
  skirt(shell,0x23202a,[.883,2.254],[.872,2.242])
  skirt(shell,0x08090c,[.872,2.242],[.775,2.215])
  skirt(shell,0x050507,[.775,2.215],[0,2.202])
  const x=side*.121
  shell.box(0x35384b,x,.27,2.252,.008,.122,.069,.002,-.237)
  hardware.box(0xb9b2a6,x,.27,2.286,.0055,.115,.004,.001,-.237)
  // Horizontal louvres sit over the coolers, with shorter ones at top.
  for(let i=0;i<4;i++){
   const h=.421+i*.046
   shell.surface((x,y,z,j)=>[0x0d0e16,0x1a1b22,0x353640,0x101115][j%4],16,3,(u,v,j,k)=>{
    const x=lerp(.507,.836,u)
    return [x*side,h+[.009,.002,-.002,-.009][k]-(u-.42)**2*.009,2.092-.331*(x-.49)+[.008,.031,.029,-.003][k]]
   })
  }
 }
 const attach=(batch,m)=>{
  let obj=mesh(car,batch.geom(),bodyMaterial(m))
  obj.customDepthMaterial=shadow;obj.castShadow=false;return obj
 }
 // Anti-glare plate frame, brushed inlay and fasteners.
 shell.box(0x24252b,0,.486,2.17,.589,.144,.032,.011,-.112)
 hardware.box(0x646064,0,.487,2.181,.559,.123,.011,.004,-.112)
 for(let sign of sides){
  hardware.rod(0xa5a6aa,[sign*.249,.487,2.188],[sign*.249,.487,2.194],.0048,6)
  shell.box(0x0e1118,sign*.325,.465,2.16,.024,.024,.022,.009)
 }
 attach(shell,metal);attach(hardware,facets)
}


export function makeSheet(w,h,draw){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d')
 draw(ctx,w,h)
 const t=new T.CanvasTexture(canvas);t.anisotropy=4
 t.colorSpace=T.SRGBColorSpace
 return t
}

function sidewall(rear){
 return makeSheet(2048,128,(c,W,H)=>{
  c.fillStyle='#333337';c.fillRect(0,0,W,H)
  for(let y of [4,11,16,20,98,106,112,117,121]){
   c.fillStyle='#16171a';c.fillRect(0,y,W,2)
   c.fillStyle='#5a5b5e';c.fillRect(0,y+2,W,1)
  }
  for(let i=0;i<W;i+=8){
   c.fillStyle='#24252b';c.fillRect(i,25,1,67)
   if(i%56===0){c.fillStyle='#47494e';c.fillRect(i,6,4,6)}
  }
  function stamp(text,x,y,font,level='#595a5c'){
   c.textAlign='center';c.textBaseline='middle';c.font=font
   c.fillStyle='#151619';c.fillText(text,x-1,y+2)
   c.fillStyle='#848485';c.fillText(text,x+1,y-1)
   c.fillStyle=level;c.fillText(text,x,y)
  }
  for(let i of [0,1024]){
   stamp('MICHELIN',i+311,61,'italic 900 48px Arial')
   stamp('PILOT  SPORT',i+592,59,'italic 800 33px Arial')
   stamp('C U P   2',i+594,83,'bold 13px Arial')
   stamp(rear?'355 / 25  ZR 21':'285 / 30  ZR 20',i+854,54,'bold 22px Arial')
   stamp('RADIAL     •     TUBELESS',i+853,78,'bold 12px Arial')
   for(let j=0;j<3;j++){
    c.fillStyle='#545559';c.beginPath()
    c.moveTo(i+84+j*12,44);c.lineTo(i+92+j*12,44);c.lineTo(i+82+j*12,77);c.lineTo(i+74+j*12,77);c.fill()
   }
  }
  c.fillStyle='#da943a';c.beginPath();c.arc(998,94,3,0,tau);c.fill()
 })
}
function tireGeometry(sign,rear){
 // Front and rear use different bead diameters, widths and side profiles.
 const r=rear?.364:.356,b=rear?.281:.268,w=rear?.1775:.15
 const cross=[[w-.024,b-.014],[w-.009,b-.002],[w-.004,b+.004],[w-.004,b+.009],[w-.001,b+.014],[w,b+.024],[w,b+.035],[w-.001,b+.044],[w-.005,r-.026],[w-.01,r-.017],[w-.017,r-.009],[w-.027,r-.004],[w-.04,r-.0009],[w-.067,r]]
 const profile=[...cross,[0,r],...cross.slice().reverse().map(([d,r])=>[-d,r])]
 let n=profile.length,points=[],uv=[],ix=[]
 for(let i=0;i<=96;i++)for(let j=0;j<n;j++){
  const [x,y]=profile[j],a=tau*i/96
  const k=points.length/3
  points.push(x*sign,y*cos(a),-sign*y*sin(a))
  uv.push(i/96,T.MathUtils.clamp((y-b-.006)/(r-b-.025),.001,.994))
  if(i&&j)ix.push(k-n-1,k-1,k,k-n-1,k,k-n)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(ix);g.computeVertexNormals()
 return g
}
function tyreMaterial(map,travel){
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.79,map})
 m.onBeforeCompile=o=>{
  o.uniforms.turn=travel
  o.vertexShader='varying vec3 wheelPos;\n'+o.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   wheelPos=position;
   // Deform only the rubber, in world space. The contact patch stays at
   // road height while the tread rotates and a damaged wheel tilts.
   vec3 upAxis=vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y);
   float h0=modelMatrix[3].y+dot(upAxis,position);
   float radius=length(position.yz);
   float pressure=clamp(radius-modelMatrix[3].y+.013,.003,.046);
   float bead=smoothstep(.069,.132,abs(position.x));
   float bulge=(1.-smoothstep(.012,.079,abs(h0-.018)))*bead;
   transformed.x+=sign(position.x)*bulge*(.0036+.39*pressure);
   float roadY=modelMatrix[3].y+dot(upAxis,transformed)-.002;
   transformed+=upAxis*.5*(sqrt(roadY*roadY+.000012)-roadY);
  `)
  o.fragmentShader='uniform float turn;varying vec3 wheelPos;\n'+o.fragmentShader.replace(
   '#include <map_fragment>',`
    float sweep=clamp(turn*2.8,0.,1.);
    vec4 ink=texture2D(map,vMapUv);
    vec4 rolling=texture2D(map,vMapUv,3.21*sweep+.22);
    diffuseColor*=mix(ink,rolling,min(1.,sweep*2.8));
   `).replace('#include <opaque_fragment>',`
   float x=wheelPos.x,r=length(wheelPos.yz);
   float a=atan(wheelPos.z,wheelPos.y);
   float radius=step(.36,r);
   float shoulder=smoothstep(.037,.063,abs(x));
   float blade=abs(fract(a*10.9817+abs(x)*4.5+x*x*11.)-.5);
   float band=abs(fract(x*15.9)-.5);
   float edge=1.-smoothstep(.062,.095,band);
   float tread=max(edge*(1.-smoothstep(.08,.127,abs(x))),
              shoulder*(1.-smoothstep(.038,.125,blade)));
   float fade=(1.-smoothstep(.32,.91,fwidth(a)*10.9817))*(1.-smoothstep(.04,.224,turn));
   outgoingLight*=.97-vMapUv.y*.21;
   outgoingLight+=diffuseColor.rgb*.065;
   outgoingLight*=1.-.71*fade*tread*smoothstep(.86,.98,vMapUv.y);
   #include <opaque_fragment>
  `)
 }
 return m
}
function axials(batch,sign){
 return function (c,profile,n=72){
  batch.surface(c,n,profile.length-1,(u,v,i,j)=>{
   const [x,r]=profile[j],a=u*tau
   return [sign*x,r*cos(a),-sign*r*sin(a)]
  })
 }
}

// Five forged forks with a shallow dished centre. The darker shoulders
// are solid geometry, distinct from the polished face of each spoke.
function forgedWheel(w,mesh,base,polish,brakeRotor,treadMap,caliperInk,logo){
 const travel={value:0},tyre=tyreMaterial(treadMap,travel)
 const rotor=brakeRotor.clone()
 rotor.onBeforeCompile=o=>{
  brakeRotor.onBeforeCompile(o)
  o.uniforms.turn=travel
  o.fragmentShader='uniform float turn;\n'+o.fragmentShader.replace(
   '.12+.88*smoothstep(.073,.195,hole)', 'mix(.12+.88*smoothstep(.073,.195,hole),.961,smoothstep(.0,.11,turn))')
 }

 const sign=Math.sign(w.position.x),rear=w.position.z>0
 const b=rear?.281:.268,out=rear?.168:.141,lip=b-.008
 const cast=new Batch(),machine=new Batch(),upright=new Batch()
 const dark=axials(cast,sign),silver=axials(machine,sign)
 dark(0x181d29,[[out-.005,b+.001],[out-.022,b+.001],[-out,b],[-out,b-.022],[-out+.017,b-.022],[out-.032,b-.021],[out-.012,b-.018],[out-.005,b-.014]])
 silver(0xc1c5cc,[[out-.01,b-.012],[out+.0005,b-.008],[out+.002,b-.004],[out,b-.001],[out-.005,b+.001],[out-.015,b-.001]])
 dark(0x02349b,[[out-.003,b-.01],[out+.0002,b-.008],[out-.0005,b-.006]])
 dark(0x181d2b,[[.077,.0001],[.081,.077],[.102,.081],[.115,.067],[.114,.044],[.119,.038],[.119,.001]])
 dark(0x0c111b,[[.116,.04],[.122,.035],[.122,.0001]])
 silver(0xababaf,[[.115,.039],[.121,.039],[.124,.037],[.124,.035]])
 const project=(a,r,u,x)=>[sign*x,cos(a)*r-sin(a)*u,-sign*(sin(a)*r+cos(a)*u)]
 const cut=cast.f.length,edgeCut=machine.f.length
 for(let i=0;i<5;i++){
  const a=tau*i/5
  for(const side of sides){
   function rail(t,edge,bevel,depth){
    const root=smooth(0,.34,t),r=lerp(.049,lip+.001,t)
    const centre=side*(.018+.0045*sin(pi*t)+.046*smooth(.14,1.17,t)+.014*t)
    const width=.022-.0095*root-.0033*t+.0046*smooth(.77,.993,t)
    const off=centre+edge*(width+bevel)
    const face=.108+(out-.105)*smooth(0,.93,t)+.008*sin(pi*t)
    return project(a,r,off,face-depth)
   }
   // Folded bevels and spoke backs. We keep the cut face a little proud.
   for(const edge of sides){
    cast.surface(0x17233d,13,2,(t,v,j,k)=>rail(t,edge,[0,.005,.007][k],[.001,.006,.027][k]))
    machine.surface(edge===side?0xa8acb6:0x818794,13,1,(t,v)=>rail(t,edge,-.0028+v*.004,-.001+v*.0024))
   }
   cast.surface(0x132853,13,2,(t,v)=>rail(t,2*v-1,-.0024,0))
   cast.surface(0x171d29,11,1,(t,v)=>rail(t,2*v-1,.007,.027))
   if(i===0&&side===1){
    const path=[project(a+.39,lip-.011,0,out-.017),project(a+.39,lip-.029,0,out-.01)]
    cast.rod(0x0a0d12,...path,.0037,8)
    machine.rod(0x7a7d82,path[1],project(a+.39,lip-.035,0,out-.007),.004,7)
   }
  }
 }
 const spokeIDs=cast.f.splice(cut),accentIDs=machine.f.splice(edgeCut)
 for(let i=0;i<5;i++){
  const a=tau*i/5
  // Counterbored lug seats, hex nuts and dark sockets.
  const at=x=>project(a+.5*pi/5,.057,0,x)
  cast.rod(0x080c16,at(.11),at(.118),.0134,17)
  machine.rod(0x7f8897,at(.117),at(.122),.0091,6)
  cast.rod(0x0a0d15,at(.122),at(.123),.005,6)
 }
 for(let i=0;i<10;i++){
  const a=tau*i/10+.23
  const at=x=>project(a,.091,0,x)
  machine.rod(0x5a5a61,at(.07),at(.075),.0056,6)
 }
 const r=rear?.213:.208
 const disc=new T.CylinderGeometry(r,r,.032,80).rotateZ(pi/2).translate(sign*.047,0,0)
 mesh(w,disc,rotor)
 dark(0x222735,[[.063,.104],[.07,.104],[.073,.098],[.073,.067],[.08,.062],[.08,.001]])
 silver(0x767b83,[[.065,.104],[.069,.104],[.073,.102]])
 // Make the carrier follow steering, spring travel and toe, but never spin.
 for(let i=0;i<3;i++){
  const t=i-1
  upright.box(0xad120b,sign*.061,.066*t,.175-.013*abs(t),.108,.088,.074,.014,-.21*t)
 }
 upright.box(0xe32814,sign*.111,0,.174,.024,.197,.058,.009)
 for(let q of sides){
  upright.rod(0x1e1930,[sign*.123,.078*q,.174],[sign*.124,.078*q,.174],.0067,8)
  upright.box(0x630c0c,sign*.119,.099*q,.169,.009,.005,.052,.001)
 }
 const caliper=mesh(w.parent,upright.geom(),base)
 w.userData.caliper=caliper
 const mark=mesh(caliper,new T.PlaneGeometry(.129,.028),caliperInk,sign*.124,0,.175,false)
 mark.rotation.set(0,sign*pi/2,pi*.5*sign,'YXZ')
 const rimCut=cast.f.length,metalCut=machine.f.length
 cast.f.push(...spokeIDs);machine.f.push(...accentIDs)
 const rim=mesh(w,cast.geom(),base)
 const edge=mesh(w,machine.geom(),polish,0,0,0,false)
 const film=spinningFace(w,mesh,sign,out,lip,base,travel)
 w.userData.rotateShutter=(omega)=>{
  travel.value=min(.627,abs(omega)/332)
  const fast=travel.value>.049
  rim.geometry.setDrawRange(0,fast?rimCut:Infinity)
  edge.geometry.setDrawRange(0,fast?metalCut:Infinity)
  film.visible=fast
 }
 const cap=mesh(w,new T.PlaneGeometry(.057,.05),logo,sign*.124,0,0,false)
 cap.rotation.y=pi/2*sign
 mesh(w,tireGeometry(sign,rear),tyre)
}

export function fitWheels({wheels,mesh,base,polish,brakeRotor}){
 const tires=[sidewall(false),sidewall(true)]
 const decal=(w,h,draw)=>new T.MeshBasicMaterial({map:makeSheet(w,h,draw),transparent:true,depthWrite:false})
 const caliperInk=decal(512,112,(c,w,h)=>{
  c.fillStyle='#f9efda';c.font='bold 82px Arial';c.textAlign='center';c.fillText('B U G A T T I',w/2,85,464)
 })
 const logo=decal(256,224,c=>{
  c.lineJoin='round';c.lineWidth=18;c.strokeStyle='#cbd0d8'
  c.beginPath();c.moveTo(124,47);c.lineTo(38,47);c.lineTo(38,66)
  c.moveTo(124,113);c.lineTo(61,113)
  c.moveTo(124,177);c.lineTo(38,177);c.lineTo(38,157);c.stroke()
  c.beginPath();c.moveTo(123,29);c.lineTo(123,195)
  c.moveTo(104,47);c.lineTo(173,47);c.bezierCurveTo(223,47,223,111,169,111);c.lineTo(101,111)
  c.moveTo(162,111);c.bezierCurveTo(219,111,219,177,176,177);c.lineTo(105,177);c.stroke()
 })
 for(let w of wheels)forgedWheel(w,mesh,base,polish,brakeRotor,tires[Number(w.position.z>0)],caliperInk,logo)
 return logo.map
}


// Projector modules, each with a milled frame, a dark aperture, a
// luminous perimeter and a glass optic that wakes up with the headlights.
export function lampModules({mesh,car,bodyMaterial,shadow,led,metal,facets,dusk}){
 const housings=new Batch(),bevels=new Batch()
 const border=softened([[-.036,-.028],[-.036,.028],[.036,.028],[.036,-.028]],.147,5)
 const lensPositions=[],uv=[],indices=[]
 for(let sign of sides){
  for(let j=0;j<4;j++){
   const cx=.5349+.0961*j,cy=.5575+.0099*j,cz=-1.935+.03645*j
   const proj=(dx,dy,dz)=>[sign*(cx+dx*.936-dz*.354),cy+dy+dx*.063,cz+dx*.354+dz*.936]
   const band=(target,color,f,d,g,e)=>target.surface(color,border.length-1,1,(a,b,i)=>{
    const [x,y]=border[i],k=b?g:f;return proj(x*k,y*k,b?e:d)
   })
   band(housings,0x122039,1.13,.083,1.11,.002)
   band(bevels,0x606772,1.107,.004,1.024,-.002)
   band(housings,0x080b10,1.024,-.002,.957,-.002)
   const first=lensPositions.length/3
   for(let y of [-1,1])for(let x of [-1,1]){
    lensPositions.push(...proj(x*.036,y*.028,-.0025));uv.push(.5+.5*x,.5+.5*y)
   }
   indices.push(first,first+2,first+3,first,first+3,first+1)
  }

 }
 for(let [batch,m] of [[housings,metal],[bevels,facets]]){
  let obj=mesh(car,batch.geom(),bodyMaterial(m),0,0,0,false);obj.customDepthMaterial=shadow
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(lensPositions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 led.customProgramCacheKey=()=>'optic'
 led.onBeforeCompile=o=>{
  Object.assign(o.uniforms,{dusk})
  o.vertexShader='varying vec2 optic;\n'+o.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noptic=2.*uv-1.;')
  o.fragmentShader='uniform float dusk; varying vec2 optic;\n'+o.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 h=optic*vec2(1.22,1.);
   vec2 q=abs(h)-vec2(.916,.714);
   float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.175;
   float aa=clamp(fwidth(d),.021,.19);
   float ring=1.-smoothstep(.061-aa*.5,.083+aa,abs(d));
   float r=length(h);
   vec3 cool=vec3(.685,.842,1.);
   vec3 fresnel=cool*(.4+.6*pow(abs(h.y),4.));
   float shine=exp(-dot(h-vec2(.11,.202),h-vec2(.11,.202))*26.);
   float lens=1.-smoothstep(.505,.531,r);
   vec3 eye=mix(vec3(.009,.016,.023),vec3(.041,.151,.32),smoothstep(-.3,.32,-h.y));
   eye+=cool*(.076+.125*cos(r*27.))*.44+.53*shine;
   vec3 mirror=vec3(.49,.68,.90)*(.019+.16*pow(abs(cos(atan(h.y,h.x)*6.)),8.));
   outgoingLight=mix(vec3(.009,.013,.021),mirror,smoothstep(.48,.64,r)*(1.-smoothstep(.634,.68,r)));
   outgoingLight+=lens*max(eye,vec3(.016))+.082*exp(-abs(d)*6.)*fresnel;
   outgoingLight+=ring*mix(cool,vec3(1.),.47)*(1.46+.39*dusk);
   outgoingLight+=dusk*cool*(exp(-r*r*3.8)*2.41+.087);
   #include <opaque_fragment>
  `)
 }
 mesh(car,g,bodyMaterial(led),0,0,0,false)
}

// Fitted heat exchangers. The cells are evaluated in millimetres on the
// folded sheet, including a bevel and a dark layer behind each opening.
export function intakePanels({car,mesh,bodyMaterial,shadow,carbon,grade}){
 const grille=new Batch(),edge=new Batch()
 grille.surface(0xffffff,45,31,(u,v)=>{
  const y=lerp(.143,.581,v),x=(u*2-1)*(.227-.033*smooth(.433,.58,y)-.045*(1-smooth(.15,.29,y)))
  const q=y-.16
  return [x,y,-2.238+.62*x*x+.413*q*q+.024*(1.-smooth(.155,.211,y))+.026*q+.061*smooth(.475,.59,y)]
 })
 for(let sign of sides){
  grille.surface(0xffffff,49,20,(u,v)=>{
   const x=lerp(.212,.943,u)
   const y=lerp(.123+.047*x,.413+.042*x,v)
   return [sign*x,y,-2.131+.197*x+.212*x*x+.005*v]
  })
  grille.surface(0xffffff,38,28,(u,v)=>{
   const x=lerp(.415,.921,u)
   const y=lerp(.325+.019*x,.779-.039*(1-smooth(.419,.52,x))-.169*smooth(.767,.957,x),v)
   return [sign*x,y,2.218-.342*x+.022*x*x-.006*v]
  })
  // Shallow carbon lip ahead of the two cooling intakes.
  const zPath=[-2.267,-2.272,-2.261,-2.19,-2.149,-2.118,-2.104,-2.082,-2.042,-1.966,-1.898,-1.77]
  const chin=new T.CatmullRomCurve3(zPath.map((z,i)=>V(i*.089,.102+.018*smooth(6,11,i),z)))
  edge.surface(0xffffff,66,5,(u,v,i,j)=>{
   let p=chin.getPoint(u)
   return [sign*p.x,p.y+[.033,.012,.006,-.006,-.012,-.022][j],p.z+[.067,.018,-.004,-.003,.002,.112][j]+.034*smooth(.87,1,u)]
  })
  edge.surface(0xffffff,38,5,(u,v,i,j)=>{
   const z=lerp(-.896,.94,u),x=1.056-.041*smooth(.282,.818,u)
   const taper=.028*(1.-smooth(0,.13,u)+smooth(.91,1,u))
   return [sign*(x+[-.051,.009,.014,.013,.008,-.094][j]-taper),[.126,.111,.105,.095,.091,.09][j]+.012*smooth(.72,1,u),z]
  })
 }
 const meshMat=new T.MeshStandardMaterial({color:0x363a42,metalness:.47,roughness:.36,side:T.DoubleSide})
 meshMat.onBeforeCompile=o=>{
  o.uniforms.grade=grade
  o.vertexShader='varying vec3 ventPos;\n'+o.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nventPos=position;')
  o.fragmentShader='uniform float grade;varying vec3 ventPos;\n'+o.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 p=ventPos.xy*vec2(1.051,1.)*(ventPos.z>0.?68.:74.);
   vec2 h=vec2(1.73205,1.);
   vec2 a=mod(p,h)-h*.5;
   vec2 b=mod(p+.5*h,h)-h*.5;
   vec2 q=dot(a,a)<dot(b,b)?a:b;
   vec2 r=abs(q);
   float d=max(dot(r,vec2(.866025,.5)),r.y);
   float spread=min(.53,max(fwidth(p.x),fwidth(p.y)));
   float rim=smoothstep(.361-spread*.56,.37+spread*.57,d);
   float edge=smoothstep(.316-spread*.36,.35+spread*.58,d)*(1.-smoothstep(.41,.46,d));
   float resolve=1.-smoothstep(.35,.53,spread);
   float occlusion=(.57+.22*ventPos.y)*(.14+.86*grade);
   vec3 radiator=vec3(.002,.0022,.0037)*(1.+.41*sin(ventPos.y*1079.))*occlusion;
   vec3 wire=outgoingLight*.51+vec3(.003,.004,.007)*occlusion;
   vec3 edgeLight=(.46-q.y)*vec3(.027,.031,.042)*occlusion*edge;
   outgoingLight=mix(.51*wire+vec3(.003)*occlusion,mix(radiator,wire,rim)+edgeLight,resolve);
   #include <opaque_fragment>
  `)
 }
 mesh(car,grille.geom(),bodyMaterial(meshMat),0,0,0,false).receiveShadow=true
 const aero=mesh(car,edge.geom(),bodyMaterial(carbon))
 aero.customDepthMaterial=shadow
}


// The rear lamp follows the curve of the body right into the side grilles.
// A continuous lens over a microprismatic diffuser sits on a black carrier.
export const lensZ=x=>2.213-.213*x*x-.213*x*x*x*x
export const lensY=x=>.63+.017*x*x
export function rearLight({car,mesh,bodyMaterial,metal,tail,reverse}){
 const support=new Batch(),lamp=new Batch()
 const profile=[
  [-.015,-.142,0x090d14],[-.021,-.012,0x101219],[-.0215,-.006,0x242638],
  [-.018,.001,0x403439],[-.015,.0015,0x12070c],[.015,.0015,0x0e0609],
  [.018,.001,0x251016],[.0215,-.006,0x4a4a51],[.021,-.013,0x2a2b2f],[.014,-.142,0x12181c]
 ]
 function sweep(object,rows,half,round){
  object.surface((x,y,z,i)=>rows[i%rows.length][2],168,rows.length-1,(u,v,i,j)=>{
   let x=(u*2-1)*half
   const [dy,dz]=rows[j]
   const d=max(0,(abs(x)-half+round)/round)
   const tip=sqrt(max(.000001,1-d*d))
   return [x,lensY(x)+dy*tip,lensZ(x)+dz*tip-.004*d*d]
  })
 }
 sweep(support,profile,.813,.03)
 const diffuser=[
  [-.0157,.0005,0x5a0815],[-.0147,.0045,0xac1426],[-.0127,.0067,0xff9694],
  [-.0107,.0072,0xff959d],[-.0085,.008,0xffffff],[0,.009,0xffe4e5],
  [.0085,.008,0xfff2fa],[.011,.0073,0xff6664],[.013,.006,0xf72438],
  [.0148,.003,0xb70008],[.0153,.0007,0x560308]]
 sweep(lamp,diffuser,.80,.022)
 tail.vertexColors=true
 tail.onBeforeCompile=o=>{
  o.vertexShader='varying vec3 lensCoord;\n'+o.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlensCoord=position;')
  o.uniforms.reverse=reverse
  o.fragmentShader='uniform float reverse;varying vec3 lensCoord;\n'+o.fragmentShader.replace('#include <opaque_fragment>',`
   float center=lensCoord.y-.63-.017*lensCoord.x*lensCoord.x;
   vec2 cell=(lensCoord.xy-vec2(0.,.017*lensCoord.x*lensCoord.x))*vec2(226.,470.);
   float amount=1.-smoothstep(.36,.91,fwidth(cell.x));
   vec2 uv=abs(fract(cell)-.5);
   float spoke=1.-smoothstep(.28,.5,max(uv.x,uv.y));
   float back=(1.-smoothstep(.037,.039,abs(abs(lensCoord.x)-.732)))*(1.-smoothstep(.005,.008,abs(center)));
   outgoingLight=mix(outgoingLight,vec3(1.06,1.26,1.49),reverse*back);
   outgoingLight*=.952+amount*(spoke-.62)*.22;
   outgoingLight+=vec3(.116,.025,.016)*(1.-smoothstep(.0003,.0025,abs(center-.0069)));
   #include <opaque_fragment>
  `)
 }
 mesh(car,support.geom(),bodyMaterial(metal),0,0,0,false)
 mesh(car,lamp.geom(),bodyMaterial(tail),0,0,0,false)
}



// Integrate the opening time of a virtual shutter over each fork. The
// swept face follows the same dish and split as the solid wheel. The
// caliper and rotor keep their own depth, colour and motion.
function spinningFace(w,mesh,sign,out,lip,finish,travel){
 const shell=new Batch()
 shell.surface(0x333b57,76,24,(u,v)=>{
  const r=lerp(.068,lip,v),a=tau*u
  const t=(r-.049)/(lip-.049)
  const x=.108+(out-.105)*smooth(0,.93,t)+.008*sin(pi*t)
  return [sign*x,cos(a)*r,-sign*sin(a)*r]
 })
 const m=finish.clone()
 m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true
 m.customProgramCacheKey=()=> 'rim-shutter'
 m.onBeforeCompile=o=>{
  finish.onBeforeCompile(o)
  o.uniforms.turn=travel
  o.uniforms.splitSpan={value:lip-.049}
  o.fragmentShader=`
   uniform float turn,splitSpan;
   float visibleArc(float dist,float halfWidth,float h){
    float d=abs(mod(dist+.62831853,1.25663706)-.62831853);
    float t=clamp(halfWidth+h-d,0.,2.*min(h,halfWidth));
    t+=clamp(halfWidth+h+d-1.25663706,0.,2.*min(h,halfWidth));
    return t/(2.*h);
   }
   float pairCoverage(float theta,float angle,float width,float h){
    return visibleArc(theta-angle,width,h)+visibleArc(theta+angle,width,h);
   }
  `+o.fragmentShader.replace('#include <opaque_fragment>',`
   float r=length(localV.yz);
   float theta=atan(-sign(localV.x)*localV.z,localV.y);
   float t=clamp((r-.049)/splitSpan,0.,1.);
   float branch=.018+.0045*sin(3.14159*t)+.046*smoothstep(.14,1.17,t)+.014*t;
   float delta=asin(clamp(branch/r,.0,.59));
   float breadth=.022-.0095*smoothstep(0.,.34,t)-.0033*t+.0046*smoothstep(.77,.993,t);
   float h=min(.62831,max(.009,turn)+min(.032,fwidth(theta)*.26));
   float fill=pairCoverage(theta,delta,(breadth+.0066)/r,h);
   float edge=pairCoverage(theta,delta,(breadth+.0016)/r,h)-pairCoverage(theta,delta,(breadth-.0028)/r,h);
   vec3 base=vec3(.005,.014,.047)*(.56+.47*grade)+.42*outgoingLight;
   vec3 bright=vec3(.14,.148,.159)*(.33+.87*grade)+outgoingLight*.94;
   outgoingLight=mix(base,bright,clamp(edge/max(.001,fill),0.,1.));
   diffuseColor.a=clamp(fill,0.,1.);
   #include <opaque_fragment>
  `)
 }
 const sheet=mesh(w,shell.geom(),m,0,0,0,false)
 sheet.renderOrder=1
 return sheet
}

