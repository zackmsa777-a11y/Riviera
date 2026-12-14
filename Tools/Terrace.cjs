// Folded dolomite ledges. Each placement fits the closest exposed vertex at
// road level. This holds the 15.5 m driving width including curves and cambers.
const {fs,prodFile,place,instance,yaw,derive,mul,minus,Mesh,clamp,TAU}=require('./Geometry.cjs')
const {min,max,sin,cos,pow,abs,PI}=Math
let state=1761886
function r(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
const rr=(a,b)=>a+(b-a)*r()
let faces=[],parts=[[],[],[],[]]
for(let k=0;k<4;k++){
 let b=fs.readFileSync(prodFile('Detail_Ledge'+k+'.rvm')),n=b.readUInt32LE(0)
 faces.push(Array.from({length:n},(_,i)=>[0,1,2].map(j=>b.readFloatLE(8+36*i+4*j)*.01)))
}
module.exports=({art,herbs,flowers,rye,blocks})=>{
 const ledge=(k,s,angle,x,dy,h,z,inside)=>{
   let c=cos(angle),d=sin(angle),a=yaw(s),origin=place(s),closest=1e5
   let bank=1.-9.*(yaw(s+.5)-yaw(s-.5))
   for(let [u,v,w] of faces[k]){
      let ds=(u*x*c-v*dy*d)/bank,floor=place(s+ds),rise=floor[2]-origin[2]
      let q=z+h*w-rise
      if(q<-.26)continue
      let side=v*dy*c+u*x*d+(floor[0]-origin[0])*sin(a)-(floor[1]-origin[1])*cos(a)
      closest=min(closest,side)
   }
   parts[k].push(instance(s,inside-closest,z,angle,[x,dy,h]))
 }
 ledge(3,-9.38,.28,1.236,.947,1.45,-.34,8.019)
 ledge(0,-.54,-.088,1.067,.927,1.77,-.051,8.032)
 ledge(1,6.58,.218,.962,1.046,1.421,-.367,8.218)
 ledge(2,13.18,-.306,1.014,.988,1.647,-.536,8.253)
 ledge(3,20.44,.242,1.162,.883,1.426,-.215,8.174)
 ledge(0,29.94,-.273,1.212,.971,1.319,-.161,8.141)
 ledge(2,37.92,.193,1.061,1.298,1.341,-.279,8.028)
 ledge(1,43.139,-.093,.8,1.18,1.104,-.08,7.996)
 ledge(2,53.2,.192,1.281,1.536,1.44,-.483,8.349)
 ledge(3,64.2,.063,1.189,1.231,1.17,-.23,8.112)
 let count=0
 for(let s=76.;s<1584;s+=rr(8.,29.)){
   if(s>1360&&s<1508||s>125&&s<1460&&r()<.515)continue
   let k=(count++*7+Math.floor(s*.5))%4
   ledge(k,s,rr(-.286,.308),rr(.786,1.31),rr(.879,1.36),rr(.726,1.573),rr(-.62,-.187),rr(8.007,8.746))
 }
 parts.forEach((p,i)=>art('Ledge'+i,p,14900,true,'Limestone'))
 let shards=[]
 // Coarse debris just beyond the hard shoulder. Some flowering and drought
 // tolerant plants grow in pockets along the foot of the limestone.
 for(let s=-57;s<135;s+=rr(.49,1.183)){
    let side=rr(7.779,8.13)
    for(let i=0;i<rr(2.,6.);i++){
      let size=.028+.174*pow(r(),3.6),q=s+rr(-.499,.361)
      shards.push(instance(q,side+rr(-.072,.136),-.037*size,rr(-3.14,3.14),[size*1.22,size*rr(.456,1.28),size*rr(.554,1.05)]))
    }
    if(r()>.277)continue
    let z=r()<.221?rr(-.089,-.017):-.045
    let k=rr(.563,1.441)
    let q=rr(8.054,8.401)
    if(z>0)q+=.376
    herbs.push(instance(s,q,z,rr(-PI,PI),[k*1.216,k*1.273,k*3.119]))
    for(let i=0;i<7;i++){
      let size=rr(.557,1.071)
      let p=instance(s+rr(-.937,.623),q+rr(-.442,.045),-.019,rr(-3,3),[size,size,size*2.06])
      if(r()>.34)rye.push(p)
      else flowers.push(p)
    }
 }
 let pebble=new Mesh()
 pebble.grid(8,5,(u,v,i,j)=>{
   let t=u*TAU,k=v*Math.PI
   let n=[cos(t)*sin(k),sin(t)*sin(k),-cos(k)]
   let q=.431+.131*cos(4*t+.44*j)+.083*cos(3*t+3.18*j)
   return pebble.v([n[0]*q*1.456,n[1]*q,n[2]*q*.955+.198],n,[u,v])
 })
 art('Chips',shards,6820,false,'rock',pebble)
 // Thin sea-facing edge growth is bedded below the parapet, never in the lane.
 for(let s=-3;s<=145;s+=rr(1.27,3.6)){
    if(s<9.8||s>14.&&s<17.)continue
    if(r()<.373&&s<32.)continue
    let k=r()>.837?rr(2.23,4.06):rr(.77,2.22)
    let p=instance(s,-9.122,-.327,rr(-.104,.108)+(r()>.47?PI:0.),[1.175*k,.754*k,2.118*k])
    herbs.push(p)
 }
 // Anchor sparse high stalks so that only solid clusters break the sea horizon.
 for(let a of [flowers,rye])for(let i=a.length-1;i>=0;i--){
    let [s,l]=derive(a[i])
    if(l<0&&(s<69.||s>1552.))a.splice(i,1)
 }
}
