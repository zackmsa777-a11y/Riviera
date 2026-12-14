// The physical ribbon remains 15.5 m wide. Paint defines traffic lanes within the shoulders.
const {fs,root,model,src,prodFile,TAU,plus,minus,mul,norm,dot,cross,mix,clamp,unit,rnd,between,t,wrap,height,yaw,place,derive,instances,instance,saveInstances,declare,commit,Mesh}=require('./Geometry.cjs')
const {abs,PI,sin,cos,min,max,atan2}=Math
function art(id,rows,cull=18500,cast=true,mat=id,shape){
 let name='Detail_'+id
 declare(name,mat,'Scenery',{cast,cull})
 if(shape)shape.save(name)
 let b=fs.readFileSync(prodFile(name+'.rvm'))
 model.groups.find(k=>k.name===name).tri=b.readUInt32LE(4)/3
 saveInstances(id,rows)
}
function modify(id,fn){
 let out=instances(id).map((r,i)=>fn(r,...derive(r),i)).filter(Boolean)
 saveInstances(id,out)
}
const first=s=>s<92||s>1516
const gallery=s=>s>=1382&&s<=1496
const roomForSea=s=>s<120||s>1560
const align=(s,l,h,rot=0)=>{
 let pitch=Math.atan(t[Math.floor(wrap(s))*7+5]),roll=Math.atan(t[Math.floor(wrap(s))*7+6])
 let a=(yaw(s)+rot)/2,q=sin(a),z=cos(a)
 return [...mul(place(s,l,h),100),-(roll*z-pitch*q)*.5,-(pitch*z+roll*q)*.5,q,z]
}
// Painted lines are open at the start line. Rebuild them from the same centre spline as the chassis solver.
for(let n=0;n<32;n++){
 const key='Route_stripe_'+String(n).padStart(2,'0')
 const g=model.groups.find(a=>a.name===key),o=mul(g.origin,.01)
 const b=new Mesh()
 b.grid(1,100,(u,v,i,j)=>{
  const s=(n%16)*100+j,l=(n<16?-1:1)*(5.829+u*.172)
  let p=minus(place(s,l,.015),o)
  return b.v(p,[0,0,1],[u*.59,s*.23])
 })
 b.save(key)
}
let dash=[]
for(let i=0;i<200;i++){
 let s=i===199?1593.99:4.08+i*8
 dash.push([...align(s,0,.009),3.87,.173,.012,1.])
}
saveInstances('stripe',dash)
for(let ix of [0,15]){
 const g=model.groups.find(a=>a.name==='Route_zinc_'+String(ix).padStart(2,'0'))
 let mesh=new Mesh().load(g.name)
 mesh.omit(([x,y,z])=>first(derive(plus(mul([x,y,z],100),g.origin))[0]))
 mesh.save(g.name)
}
for(let k of ['brace','stud','railMarker','railAmber','post','amber','reflector']){
 modify(k,(row,s,l,h)=>first(s)&&l>0?null:row)
}
// Move the guardrail end away from the opening hero view. Keep all reflectors along the high sections.
for(let k of ['p0','p1','treeBase','p2','pineTuft','p3','rock']){
 modify(k,(row,s,l,h)=>{
   if(l<0&&roomForSea(s))return null
   if(l>0&&first(s)){
    if(k==='p0'||k==='p1'||k==='treeBase'){
      if(l<17||Math.round(s)%7>1)return null
      row[2]-=146
      row[8]*=.91;row[9]*=.93
    }
    if(k==='p2'||k==='p3'||k==='pineTuft')return null

   }
   return row
 })
}
// Ground the stock ridges behind a broken run of scanned faces.
for(let id of ['cliff1','cliff2','cliff3','cliff4','cliff5','ridge']){
 modify(id,(r,s,l,h)=>{
  if(l<0)return r
  if(first(s)){
    if(id!=='ridge'&&l<13.3)return null
    r[0]-=328*sin(yaw(s));r[1]+=328*cos(yaw(s))
    r[2]-=98;r[9]*=.819
  }
  return r
 })
}
// Rebuild street lighting: tapered mast, collar, arched support, finned LED housing and lens.
// Cast aluminium head on a curved steel neck. The optical cassette sits
// in front of the spigot, clear of the tubular arm from every angle.
const mast=new Mesh(),bar=[92,91,94],edge=[159,157,149],cap=[61,61,67]
mast.pipe([[0,0,.121],[0,0,.33],[0,0,.978],[0,0,1.02],[0,0,5.92],[0,0,6.45],[0,0,6.47]],
 [.165,.148,.121,.087,.061,.061,.017],14,bar)
mast.box([0,0,.315],[.32,.32,.15],cap)
for(let z of [.52,.878,1.06,5.669,6.23,6.381])mast.tube([0,0,z],[0,0,z+(z<1?.064:.049)],z<1?.162:.074,z<1?.162:.074,edge,14)
const arm=[[],[]]
for(let i=0;i<=22;i++){
 let f=i/22, curve=1.-(1.-f)**1.67
 arm[0].push([0,.014+f*2.089,5.71+1.492*curve+.038*f])
 arm[1].push(.069-.027*f)
}
mast.pipe(...arm,12,bar)
mast.tube([0,.021,6.17],[0,.868,6.596],.023,.021,edge,10)
mast.tube([0,1.784,7.172],[0,2.163,7.246],.065,.057,cap,14)
mast.tube([0,1.951,7.205],[0,2.036,7.221],.067,.068,edge,14)
const glass=new Mesh()
mast.box([0,2.745,7.228],[.317,1.472,.112],cap)
mast.box([0,2.729,7.297],[.238,1.361,.037],bar)
mast.box([0,2.738,7.244],[.333,1.474,.017],edge)
for(let i=0;i<6;i++)mast.box([-.069+i*.027,2.625,7.319],[.01,.773,.016],bar)
mast.box([0,2.778,7.16],[.316,1.369,.062],cap)
glass.box([0,2.797,7.105],[.276,1.267,.069])
for(let sign of [-1,1]){
 mast.box([.145*sign,2.788,7.155],[.026,1.352,.087],bar)
 mast.box([0,2.795+sign*.642,7.126],[.322,.046,.115],cap)
}
for(let k=0;k<3;k++)mast.box([0,2.48+.315*k,7.103],[.301,.009,.066],edge)
for(let part of [mast,glass])for(let p of part.data)if(p[2]>7.||p[1]>1.94){
 p[2]+=.027*(p[1]-2.53)
 p[2]+=.134*p[0]
}
let positions=[]
for(let station=16.714;station<1600;station+=31){
 let s=station<20?station:station<52?40.27:station<82?73.816:station
 if(!gallery(s))positions.push(instance(s,-8.365,0,0,[1.,1.,station<21?.903:.884]))
}
art('ArchLamp',positions,32500,true,'metal',mast)
art('ArchGlass',positions,32500,false,'lit',glass)
for(let k of ['lampPole','lampFoot','lit'])model.groups=model.groups.filter(a=>a.name!=='Detail_'+k)
for(let id of ['bendFace','bendPole','bendArrow']){
 modify(id,(r,s,l,h)=>{
   if(s<61.)return null
   if(s<100.){r[7]*=.844;r[8]*=.844;r[9]*=.866}
   return r
 })
}
modify('rail',(r,s,l,h)=>{
 if(h>3.4&&l<0&&l>-9. &&!(s>1381&&s<1494))return null
 if(l<0&&h<1.42){
   if(r[9]>.5){r[9]=.592;r[2]-=5.06;r[7]=.111;r[8]=.112}
   else {r[2]-=h<.8?3.86:10.32;r[9]=h<.8?.047:.059;r[8]=.077}
 }
 return r
})
// The rail meshes and the continuous parapet share their footing all along the route.
for(const g of model.groups.filter(o=>o.name.startsWith('Route_wall_'))){
 const wall=new Mesh().load(g.name)
 const n=Number(g.name.split('_').pop())
 for(let i=1;i<wall.data.length;i+=2){
   wall.data[i][2]-=.075
   if(n>=16&&n<32)wall.data[i-1][2]-=.075
 }
 wall.save(g.name)
}
// Individual limestone coping stones. Rounded corners, shadowed joints
// and deliberately different block lengths follow the bank and grade.
const arch=new Mesh()
const section=[
 [-.209,-.069,-1,0],[-.205,.172,-1,.084],[-.202,.19,-.689,.724],[-.179,.198,-.134,.99],
 [.177,.199,.09,.991],[.199,.192,.691,.757],[.211,.176,.951,.273],
 [.211,.133,.984,-.149],[.192,.123,.671,-.731],[.185,.118,.89,-.38],[.185,.105,.958,.035],
 [.201,.098,.816,.552],[.205,.084,.998,0],[.205,-.058,1,0]]
let chart=section.map((_,i)=>section.slice(1,i+1).reduce((a,[y,z],j)=>a+Math.hypot(section[j][0]-y,section[j][1]-z),0))
let joints=[[-.492,.876,.857,-.916],[-.487,.989,.983,-.386],[-.462,1,1,-.066],[-.219,1,1,0],[.091,1.,.992,0],[.318,1,1.,0],[.46,1,1,.033],[.489,.99,.971,.441],[.492,.883,.847,.916]]
function cutEdge(u,j){
 let [x,w,h,r]=joints[u]
 let [y,z,ny,nz]=section[j],sun=(1.-.166*Math.abs(r))*(1.-.189*(j===9||j===10))
 let pos=[x,y*w,z*h+.00271*sin(8*j+u*2.41)]
 return arch.v(pos,[r,ny,nz],[(x+.5)*.529,chart[j]*.575],[251*sun,249*sun,241*sun])
}
arch.grid(joints.length-1,section.length-1,(s,t,i,j)=>cutEdge(i,j))
for(let end of [0,joints.length-1]){
 let sign=end===0?-1:1
 let centre=arch.v([.496*sign,0,.03],[sign,0,0],[.28,.3],[111,99,91])
 for(let i=0;i<section.length-1;i++){
    let u=cutEdge(end,i),v=cutEdge(end,i+1)
    arch.idx.push(...(end==0?[v,u,centre]:[u,v,centre]))
 }
}
let caps=[]
for(let s=0;s<1600;s+=2.){
 const cut=1.+.206*cos(s*7.778)+.133*sin(s*14.21)
 for(let [delta,w] of [[.5*cut,cut],[1.+.5*cut,2.-cut]]){
   let station=s+delta,l=-8.428+.008*sin(12.1*station)
   let curve=yaw(station+.5)-yaw(station-.5)
   if(curve>3.)curve-=TAU
   if(curve<-3.)curve+=TAU
   caps.push([...align(station,l,.146+.013*cos(4.721*station)),w*(1.-l*curve)-.011,.998+.061*sin(51.41*station),1.+.019*sin(3.718*station),.913+.127*sin(14.*station)])
 }
}
art('SeaWall',caps,19300,true,'Cutstone',arch)
// Airy canopy layers in the foreground, plentiful parallax without a forest of intersecting cards.
let stands=[[],[]]
const tree=(id,s,l,z,sz,r=0,spread=1)=>{
 let size=[sz*spread,sz*spread,sz]
 stands[id-1].push(instance(s,l,z,r,size))
}
tree(2,-5.82,11.85,1.83,1.824,3.24,.913)
tree(1,6.748,13.87,2.31,.893,1.56,.938)
tree(2,1.14,16.182,2.413,.735,2.82,.851)
tree(1,16.66,14.429,2.281,.732,-1.42,.813)
tree(2,22.129,14.217,3.129,.661,2.58,.861)
tree(2,32.8,14.624,2.021,.738,2.68,.823)
tree(1,39.6,11.064,.171,1.34,2.16,.824)
tree(1,44.,10.051,.584,1.89,.306)
tree(2,57.,9.79,.494,2.26,2.8)
tree(2,-4.8,-10.45,-.68,2.916,.22,1.22)
tree(1,51.94,-13.43,-4.773,.815,1.38,1.21)
tree(1,83.42,-13.618,-2.849,1.339,2.655,.83)
tree(2,-11.79,-11.93,-.38,2.47,.02,.88)
tree(1,-8.92,-11.96,-.79,1.69,1.46)
tree(2,104.,-10.611,-2.07,1.96,-.11)
// A shallow headland hides the water as the road curls into the hillside.
// Buried carob trunks provide leaf silhouettes behind the parapet.
for(let [s,x,l,z,w,h] of [
 [8.217,2,-12.124,-3.991,1.291,1.731],
 [16.33,1,-11.361,-3.174,.572,.838],
 [23.493,2,-10.893,-2.671,.773,.882],
 [33.217,2,-11.671,-2.787,.874,.965],
 [40.731,1,-10.813,-2.933,.693,.973],
 [46.93,2,-11.712,-2.743,.786,1.425],
 [54.71,1,-11.95,-3.517,.967,.851],
 [59.04,2,-10.661,-3.175,.66,.881],
 [62.14,1,-11.137,-2.81,1.09,.932],
 [67.16,1,-10.971,-3.271,.972,.788],
 [70.28,2,-10.83,-2.374,1.167,1.142],
 [79.31,1,-11.56,-2.236,1.219,.967],
 [86.72,2,-11.25,-2.462,.95,1.116],
 [91.57,1,-10.72,-2.18,1.15,1.043],
 [98.1,2,-11.6,-2.24,1.29,1.25],
 [109.24,1,-11.47,-2.611,1.28,1.478]]){
 tree(x,s,l,z,h,s===8.217?4.061:(s*.871)%TAU,w/h)
}
for(let i=0;i<17;i++){
 let l=-10.47-1.31*(.5+.5*sin(i*7.7))
 let s=43.8+i*4.423+.913*cos(i*7.92)
 tree(i%3?2:1,s,l,-1.916-.287*sin(i*4.63),i%3?.687:.532,(s*1.43)%TAU,1.21)
}
require('./Parasols.cjs')(art)
for(let s=69;s<=1580;s+=between(22,48)){
 if(gallery(s))continue
 let coast=rnd()<.36&&!first(s)
 let which=rnd()<.51?2:1
 tree(which,s,coast?-10.8:10.9,coast?-.849:between(-.2,2.1),(which===2?2.5:1.93)*between(.72,1.17),between(-.465,.465)+(coast?0:PI),between(.88,1.21))
}
for(let set of stands)for(let i=set.length-1;i>=0;i--){
   let q=set[i],[s,l,h]=derive(q)
   if(l<0&&s>57&&s<71){
      q[2]-=48.+85.*Math.max(0.,1.-Math.abs(s-64.)/7.)
      q[7]*=.79;q[8]*=.77;q[9]*=.686
   }
}
stands.forEach((set,j)=>{for(let t of ['Carob','Boughs','Canopy'])art(t+(j+1),set,19400,true)})
let facets=[],blocks=[],herbs=[],flowers=[],rye=[]
for(let s=-93;s<128;s+=between(16.3,21.7)){
 let width=between(.5,.653),depth=between(.37,.658),angle=between(-.111,.111)
 let sz=between(.626,.846)
 let slope=max(0.,yaw(s+4.)-yaw(s-4.))/8.
 let lane=8.44+4.54*depth+abs(angle)*5.+slope*width*width*179
 facets.push(instance(s,lane,-1.24,PI+angle,[width,depth,sz]))
}
for(let s=123;s<1492;s+=between(81,222)){
 if(gallery(s))continue
 facets.push(instance(s,14.,-1.17,PI,[.64,.72,1.07]))
}
// Slabs and talus are fitted together below.
// A shallow run of cut stone where there is no Armco. Match its inner
// edge to the collision envelope and vary the visible block lengths.
const curb=new Mesh()
const profile=[[0.,-.11],[0.,.21],[.023,.265],[.104,.283],[.454,.284],[.62,.246],[.62,-.12]]
curb.grid(1,profile.length-1,(u,v,i,j)=>{
 const a=profile[j],p=profile[max(0,j-1)],q=profile[min(j+1,profile.length-1)]
 return curb.v([u-.5,a[0],a[1]],[0.,p[1]-q[1],q[0]-p[0]],[u*.419,v*.216])
})
const stones=[]
for(let s=-84;s<92;s+=1){
 let lane=8.145+.012*cos(7.1*s)
 let w=.985+(yaw(s+1)-yaw(s))*-lane
 stones.push([...align(s+.5,lane+.042,-.116-.041*cos(s*.53)),w,1,.995+.047*sin(1.579*s),1])
}
art('Sill',stones,17950,true,'wall',curb)
for(let s=0;s<1600;s+=between(.79,2.04)){
 if(gallery(s))continue
 let hero=first(s)
 if(hero||rnd()<.158){
  let sz=hero?between(.55,2.68):between(.41,1.72)
  let l=hero?(8.38+sz*.92):9.47+sz*.774
  blocks.push(instance(s,l,-sz*.272,between(-PI,PI),[sz*between(.89,1.22),sz*.865,sz*between(.79,1.47)]))
 }
 if(!hero&&rnd()>.23)continue
 const l=hero?between(7.84,8.31):between(8.55,9.64)
 const elev=hero?-.074:-.076
 if(rnd()<.62)herbs.push(instance(s,l+.075,elev,between(-PI,PI),[1.26,1.47,between(1.74,3.9)]))
 for(let i=0;i<(hero?5:2);i++){
  let size=between(.65,1.42)
  rye.push(instance(s+between(-.85,.81),l+between(-.072,.465),elev,between(-3,3),[size*1.31,size*1.43,size]))
 }
 if(rnd()<.41)for(let i=0;i<3;i++)flowers.push(instance(s+between(-.73,.72),l-.121+between(.0,.32),elev+.017,between(-PI,PI),[1.31,1.45,between(1.46,2.73)]))
}
for(let s=-82;s<94;s+=between(1.65,3.35)){
 let size=between(1.36,2.53)
 blocks.push(instance(s,10.31+size*.46,between(-.58,1.35),between(0,PI),[size*2.15,size*.826,size*between(1.85,2.26)]))
}
// The edge of the coastal parapet has a strip of low vegetation.
for(let j=0;j<143;j++){
 const s=2.54+j*.637+.187*sin(j*6.7)
 const r=.663+.177*sin(j*9.17)
 const theta=Math.PI*sin(j*8.319)
 if(j%11<3||j%9<4)continue
 let l=-8.684+.048*cos(j*8)
 herbs.push(instance(s,l,-.238,theta,[.997,.811,1.8+r*1.97]))
 for(let t=0;t<4;t++){
    let row=instance(s+.184*t,l-.09,-.164,theta+t,[1.149,1.267,1.35+1.97*r+.79*cos(29*j+t)])
    if(t==3)flowers.push(row)
    else rye.push(row)
 }
}
// Rough outcrops at the pines, and planting in small pockets in the verge.
for(let [s,l,z] of [[5.,9.45,.978],[9.9,9.93,1.832],[10.87,9.24,1.038],[17.,9.26,1.541],[28.,9.49,1.37],[37.7,9.77,1.247],[43.7,9.351,.952],[55.,9.633,.681],[57.05,9.73,.988],[68.59,10.18,1.38],[71.747,9.935,1.284],[75.33,9.989,1.7],[82.,9.757,1.688],[92.,10.318,1.614]]){
 for(let i=0;i<4;i++){
   let r=1.148+.361*sin(i*3.49+s)
   blocks.push(instance(s+1.320*sin(3.646*i+s),l+.159*cos(i*6.249),z-.593*cos(s*5.73+i)-.931,(i*.63+s)%PI,[r*1.84,r*.816,r*1.689]))
   for(let j=0;j<4;j++){
      let a=s+.843*sin(i*4.66+3.041*j)
      let size=2.1+.487*cos(3.7*i+2.166*j+s)
      herbs.push(instance(a,l-.513-.129*j,z-.342-.203*j+.261*sin(a*2.643+i),j+i*2.44,[1.561,size,2.241*size]))
   }
 }
}
require('./Corniche.cjs')({art,herbs,flowers,rye,blocks,facets,tree,stands})
require('./Terrace.cjs')({art,herbs,flowers,rye,blocks})
for(let a of [herbs,rye,flowers])for(let i=a.length-1;i>=0;i--){
 const p=a[i], [s,l,h]=derive(p)
 if(l<0&&s<38.&&a===herbs){if(s<15.4){a.splice(i,1);continue}p[9]=min(2.73,p[9])}
 if(l<0||!first(s))continue
 if(l<7.911||h>.114||a===herbs&&(i%3===0||p[9]>4.78)){a.splice(i,1);continue}
 p[9]*=.716
 p[2]-=1.1
}
require('./Verge.cjs')(art)
require('./Maritime.cjs')(art)
// Leave the stratified limestone visible between the lower scree and pines.
for(let q of blocks){let [s,l,h]=derive(q);if(s<48.&&l>0&&q[9]>1.167){q[9]*=.623;q[2]-=21.7;q[0]-=58.*sin(yaw(s));q[1]+=58.*cos(yaw(s))}}
art('Scarp',facets,24500,true)
art('Ochre',blocks,12350,true)
art('Shrub',herbs,9100,true)
// Clumps of yellow gazania at the foot of gaps between the tilted limestone slabs.
for(const [s,l] of [[7.35,7.964],[11.59,7.872],[12.35,8.061],[18.24,8.27],[23.418,7.927],[29.052,7.914],[35.47,8.11]]){
 for(let i=0;i<10;i++){
    const a=2.399*i+.53*s,r=.185*Math.sqrt(i)
    let k=1.+.29*cos(a*3.67)
    flowers.push(instance(s+r*cos(a)*1.475,l+.49*r*sin(a),.004,2.45*i,[1.34*k,1.07*k,k*between(1.476,3.161)]))
 }
}
art('Gazania',flowers,6600,false)
art('Fescue',rye,6180,false)
commit()
console.log('New scenery',model.groups.length,'meshes,',stands.map(a=>a.length),'trees,',blocks.length,'boulders,',flowers.length,'flowers.')

