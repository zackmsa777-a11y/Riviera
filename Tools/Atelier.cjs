// Road specification. All loops for the new outlet assembly are true geometry.
const {Mesh,plus,minus,mix,mul,norm,dot,cross,model,declare,commit,clamp,TAU}=require('./Geometry.cjs')
const {min,max,sin,cos,abs,sign,PI}=Math
const black=[11,12,15],shadow=[17,17,21],graphite=[31,32,36],gun=[77,75,74],rolled=[172,160,148],silver=[204,201,196],nickel=[149,145,140]
const shell=new Mesh().load('Shell_enamel'),metal=new Mesh().load('Shell_titanium')
const satin=new Mesh().load('Outer_BlackSatin'),carbon=new Mesh().load('Shell_carbon')
const glass=new Mesh().load('Shell_glass'),led=new Mesh().load('Shell_tail')
const noseEmblem=new Mesh().load('Shell_chrome')
const vent=new Mesh().load('Shell_Honeycomb')
function soften(points,f=.196,rings=6){
  let out=[],N=points.length
  points.forEach((p,i)=>{
   let a=mix(p,points[(i+N-1)%N],f),b=mix(p,points[(i+1)%N],f)
   for(let j=0;j<=rings;j++){let t=j/rings;out.push(mix(mix(a,p,t),mix(p,b,t),t))}
  })
  return out
}
function ring(m,points,from,to,col,inner=false){
 let n=points.length
 for(let i=0;i<n;i++){
  let j=(i+1)%n,p=points[i],q=points[j]
  let a=from(p),b=from(q),c=to(q),d=to(p)
  let normal=norm(cross(minus(b,a),minus(d,a)))
  if(inner)normal=mul(normal,-1)
  const k=m.v(a,normal,[i/n,0],col)
  m.v(b,normal,[j/n,0],col)
  m.v(c,normal,[j/n,1],col)
  m.v(d,normal,[i/n,1],col)
  m.tri(k,k+1,k+2);m.tri(k+2,k+3,k)
 }
}
function exhaust(){
 // Delete just the old cans and horizontal cooler slats, keeping all unrelated fasteners.
 shell.omit(([x,y,z])=>(x<-2.159&&abs(y)<.276&&z<.351)||(x<-1.949&&abs(y)>.5&&z>.4&&z<.587))
 metal.omit(([x,y,z])=>x<-2.16&&abs(y)<.273&&z<.349)
 const surround=soften([[-.281,.048],[-.253,.081],[.253,.081],[.281,.048],[.215,-.079],[-.215,-.079]],.138,8)
 const profile=(x,ys,zs)=>p=>[x+.032-.165*p[1]+.019*p[0]*p[0],p[0]*ys*.796,.305+p[1]*zs*.856]
 function step(m,col,a,b){ring(m,surround,profile(...a),profile(...b),col)}
 step(carbon,[15,16,23],[-2.167,1.11,1.138],[-2.26,1.051,1.15])
 step(shell,[48,47,52],[-2.26,1.051,1.15],[-2.268,1.,1.])
 step(metal,[86,89,96],[-2.268,1.,1.],[-2.279,.985,.971])
 step(metal,nickel,[-2.279,.985,.971],[-2.282,.97,.929])
 step(shell,[22,23,25],[-2.282,.97,.929],[-2.259,.951,.883])
 step(shell,black,[-2.259,.951,.883],[-2.249,.001,.001])
 // Four rolled titanium tips recessed under the common dark shroud.
 for(let side of [-1,1])for(let i=0;i<2;i++){
  const half=i?.056:.054
  const pts=soften([[-half,.024],[-half+.012,.051],[half-.013,.051],[half,.028],[half-.003,-.032],[half-.019,-.051],[-half+.014,-.051],[-half,-.034]],.268,6)
  const location=(x,scale)=>p=>[x+.032-.157*p[1],side*(.059+i*.119+p[0]*scale+(i?.098:.028)*p[1])*.796,.307+p[1]*scale*.856]
  function join(m,col,a,b){ring(m,pts,location(...a),location(...b),col,side<0)}
  join(shell,graphite,[-2.247,.968],[-2.287,1.])
  join(metal,gun,[-2.287,1.],[-2.293,1.013])
  join(metal,silver,[-2.293,1.013],[-2.296,.994])
  join(metal,rolled,[-2.296,.994],[-2.296,.936])
  join(metal,gun,[-2.296,.936],[-2.293,.908])
  join(shell,[65,55,51],[-2.293,.908],[-2.28,.91])
  join(shell,[27,24,28],[-2.28,.91],[-2.266,.853])
  join(shell,[5,5,7],[-2.266,.853],[-2.261,.013])
 }
}
exhaust()
// Sharper rear lens extending onto each haunch. Carry its thin blackout moulding along with it.
for(let m of [led,shell])for(let v of m.data){
 let [x,y,z]=v
 if(x<-1.849&&z>.594&&z<.691){
   const centre=.63+.017*y*y
   // The light guide follows the brow and kicks up around the duct at either end.
   const edge=clamp((abs(y)-.731)/.069,0.,1.)
   const tip=clamp((abs(y)-.774)/.026,0.,1.)
   const sweep=(.0087*edge*edge+.0042*tip*tip)
   v[2]=.65-.048*y*y+(z-centre)*(m===led?.596:.68)+sweep
   if(m===led)v[0]-=.0014+.0043*edge*edge
 }
}
for(let v of noseEmblem.data){
 if(v[0]<-2.15&&v[2]>.657){v[1]*=1.124;v[2]=.711+(v[2]-.699)*1.09;v[0]-=.0024}
}
// Slightly recessed W16 covers, distinct black rubber weatherstrip and a curved clear lid.
const slope=x=>1.043-.239*(x-1.044)
for(let m of [shell,metal])for(let v of m.data){
 let [x,y,z]=v
 if(x<-.917&&x>-1.57&&z>.77&&abs(y)<.45){
  v[2]-=.015
  if(m===metal&&abs(y)>.17){
    const q=.499+.19*clamp((-x-1.09)/.33)
    for(let j=8;j<11;j++)v[j]*=q
  }
 }
}
for(let side of [-1,1]){
 let g=side
 // Intake manifolds and the carbon tail are attached by the finishing pass.
}
// Preserve the markings on top of their cast straps.
for(let key of ['Shell_Deck','Shell_Badge']){
 const mesh=new Mesh().load(key)
 for(let v of mesh.data)v[2]-=.015
 mesh.save(key)
}
for(let v of metal.data)if(v[0]<-2.158&&v[2]>.38&&v[2]<.56)for(let j=8;j<11;j++)v[j]*=.53
// Clean apertures extend down to the carbon lip.
for(let v of vent.data)if(v[0]<-1.87){
 v[0]-=.012*clamp((.6-v[2])/.173)
 v[2]-=.009*clamp((.5-v[2])/.16)
}
require('./Sculpt.cjs')({shell,metal,carbon,led,glass,vent,noseEmblem,soften,ring,slope})
for(let [k,obj] of Object.entries({Shell_enamel:shell,Shell_titanium:metal,Shell_tail:led,Shell_carbon:carbon,Shell_Honeycomb:vent,Shell_glass:glass,Shell_chrome:noseEmblem}))obj.save(k)
const aero=new Mesh().load('Aero_weave')
const trailing=aero.data.filter(p=>p[3]<-.82&&Math.abs(p[1])<.715).sort((a,b)=>a[1]-b[1])
if(trailing.length>=28){
 const seam=trailing.map(a=>a.slice(0,3))
 const rolled=seam.map(p=>.00475-.00191*Math.abs(p[1]))
 aero.pipe(seam,rolled,8,graphite)
 const lower=seam.map(([x,y,z])=>[x+.0044,y,z-.0086+.0029*Math.abs(y)])
 aero.pipe(lower,rolled.map(x=>x*.79),7,graphite)
 aero.grid(1,seam.length-1,(u,v,i,j)=>aero.v(mix(seam[j],lower[j],u),[-1.,seam[j][1]*.64,-.39],[v,u],[23,26,30]))
}
aero.save('Aero_weave')
commit()
console.log('Atelier',metal.idx.length/3,'metal faces',shell.idx.length/3,'trim faces',glass.idx.length/3,'glass faces')

