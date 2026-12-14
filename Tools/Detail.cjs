// Detail integration for the rear fairing and the front intake surround.
const {Mesh,mul,plus,cross,minus,norm,clamp,mix,TAU}=require('./Geometry.cjs')
const {abs,hypot,sign,min,max,sin,cos,PI}=Math
const ramp=(a,b,v)=>{let s=clamp((v-a)/(b-a));return s*s*(3-2*s)}
module.exports=({panels,front,liner,shell,metal,carbon,vent,license,deck,badge,chromeSide,mirror,service,glass})=>{
 // Reduce the apparent height of the overhang without moving the hubs, axles,
 // tire contact patches, or the suspension clearance at either wheel arch.
 for(let m of [shell,metal,carbon,liner,panels,vent]){
   for(let p of m.data){
     let [x,y,z]=p
     const rise=ramp(1.67,2.06,-x)*ramp(.469,.166,z)
     const side=ramp(.461,.91,abs(y))
     const pipe=1.-ramp(.209,.284,abs(y))
     p[2]+=rise*(.031+.073*side)+pipe*ramp(1.987,2.16,-x)*ramp(.428,.379,z)*(.024+.208*(z-.276))
     p[0]+=rise*(.017+side*.036)
     if(x<-1.84&&z<.384)p[1]*=1.-.048*rise*side
   }
 }
 // Split the intake blade at its two return edges. The outboard return
 // belongs to the adjacent painted fender, with the same optics and normals.
 const visible=[],lookup=new Map()
 function vertex(dst,p){
    const key=(dst===front?'f':'c')+p.slice(0,6).map(v=>Math.round(v*1.e6)).join(',')
    let i=lookup.get(key)
    if(i===undefined){i=dst.data.length;dst.data.push(p);lookup.set(key,i)}
    return i
 }
 function border(p){
   let y=abs(p[1]),z=p[2],rise=.244+.029*(y-.52)+.028*ramp(.768,.979,y)
   return y-.874+Math.max(0,abs(z-rise)-.005)*3.41+.21*Math.max(0,1.82-p[0])
 }
 function slice(points,sign,dst){
    let active=[]
    for(let i=0;i<3;i++){
       let p=points[i],q=points[(i+1)%3],a=sign*border(p),b=sign*border(q)
       if(a>=0)active.push(vertex(dst,p.slice()))
       if(a*b<0)active.push(vertex(dst,mix(p,q,a/(a-b))))
    }
    for(let j=2;j<active.length;j++){
       let out=[active[0],active[j-1],active[j]]
       if(new Set(out).size===3)(dst===front?front.idx:visible).push(...out)
    }
 }
 const before=front.data.length
 for(let k=0;k<chromeSide.idx.length;k+=3){
    let tri=chromeSide.idx.slice(k,k+3)
    let points=tri.map(i=>chromeSide.data[i])
    if(points.some(p=>p[0]<1.589||p[2]>.383||abs(p[1])<.42)){visible.push(...tri);continue}
    slice(points,1,front)
    slice(points,-1,chromeSide)
 }
 chromeSide.idx=visible
 for(let k=before;k<front.data.length;k++){
    let p=front.data[k],y=abs(p[1])
    const smooth=ramp(.863,.985,y)*ramp(.31,.717,abs(p[4]))
    let n=norm([.937*(p[0]-1.653),sign(p[1])*(y-.76)*.616,-.004+.42*(p[2]-.286)])
    p.splice(3,3,...norm(mix(p.slice(3,6),n,smooth*.431)))
    p.splice(8,3,255,255,255)
 }
 // Extend the two mirror stems along the side normal. The rear view is
 // computed from independent cameras rather than this visual surface.
 for(let m of [front,panels,chromeSide,mirror,liner,shell,metal,glass,service])for(let p of m.data){
   let [x,y,z]=p
   if(x<.34||x>.811||z<.774||z>.998||abs(y)<.918)continue
   let amount=ramp(.919,1.018,abs(y))
   p[1]+=sign(y)*amount*.072
   p[2]+=(z-.862)*.115*amount
 }
 // A sunken number board with satin fasteners and a thin shadow reveal.
 for(let m of [shell,metal,license]){
    for(let p of m.data){
       let [x,y,z]=p
       if(x>-2.138||abs(y)>.298||z<.409||z>.566)continue
       p[0]+=(m===license?.009:.012)*ramp(2.16,2.201,-x)
       if(m!==license)for(let j=8;j<11;j++)p[j]*=.427
    }
 }
 // Split ventilation holes above and below the brake bar. The lateral fins
 // taper into the original recessed, perforated metal mesh at both ends.
 for(let side of [-1,1]){
    let surface=(u,v,d=0)=>{
       let y=.448+.446*u
       let far=ramp(.789,.917,y)
       let x=-2.265+.326*y+.03*far+.034*(1.-cos(.26*PI*u))
       let mid=.65-.048*y*y
       let rise=.071-(.014*far+.012*(1-u))
       return [x+.033*(2*v-1)**2+d,side*y,mid+rise*(v-.47)]
    }
    for(let j=0;j<2;j++){
       let fn=(u,v)=>surface(u,v,j*.037)
       carbon.grid(42,7,(u,v)=>{
          const n=norm(cross(minus(fn(u+.0001,v),fn(u-.0001,v)),minus(fn(u,v+.0001),fn(u,v-.0001))))
          return carbon.v(fn(u,v),mul(n,side*(j?1.:-1.)),[u*1.35,v*.236],j?[7,9,12]:[31,34,38])
       })
    }
    for(let v of [0,1]){
      let path=Array.from({length:46},(_,i)=>surface(i/45,v,-.006))
      liner.pipe(path,path.map((q,i)=>.0044+.0043*sin(i*PI/45)),7,[16,19,24])
    }
 }
 // Deep intake lids. Keep the screws, gaskets and the casting in the same
 // coordinate frame as their lid when lowering them.
 for(let m of [metal,shell,deck,badge])for(let p of m.data){
   let [x,y,z]=p
   if(x<-1.532||x>-.983||abs(y)>.386||z<.741)continue
   const side=ramp(.367,.326,abs(y))
   p[2]-=.029*side*ramp(1.531,1.465,-x)
   if(m===metal&&abs(y)<.318)for(let j=8;j<11;j++)p[j]*=.878
 }
 const sides=Array.from({length:56},(_,i)=>i/55)
 for(let s of [-1,1])for(let i=0;i<2;i++){
   let pts=sides.map(t=>[-1.442-t*.149,s*(i?.371:.06),.877-.081*t])
   liner.pipe(pts,pts.map(()=>.0052),7,[15,16,17])
 }
}
