// Surface finishing at panel boundaries. Work in metres on the actual
// body, so gaps stay attached under steering, corner loads and corner impacts.
const {Mesh,norm,dot,plus,minus,mul,mix,cross,clamp,TAU}=require('./Geometry.cjs')
const {hypot,PI,min,max,abs,sin,cos,pow,exp}=Math
const smoke=[56,59,64],nickel=[130,138,150],satin=[37,39,42],charcoal=[21,23,27]
function relax(m){
 const xyz=m.data.map(a=>a.slice(0,3))
 const normal=m.data.map(a=>a.slice(3,6))
 const near=m.data.map(()=>new Set()),buckets=new Map()
 for(let i=0;i<m.idx.length;i+=3){
   let [j,k,l]=m.idx.slice(i,i+3)
   near[j].add(k); near[j].add(l)
   near[k].add(j); near[k].add(l)
   near[l].add(j); near[l].add(k)
 }
 for(let [i,p] of xyz.entries()){
    let key=p.map(v=>Math.round(v*25000)).join(',')
    let group=buckets.get(key)
    if(!group)buckets.set(key,group=[])
    group.push(i)
 }
 for(let b of buckets.values())if(b.length>1){
    let next=Array.from(new Set(b.flatMap(j=>Array.from(near[j]))))
    for(let i of b)for(let j of next)near[i].add(j)
 }
 let iter=normal
 for(let t=0;t<5;t++){
    iter=iter.map((n,i)=>{
      let p=xyz[i]
      if(p[2]<.38||abs(p[1])>1.03)return n
      let total=0,acc=[0,0,0]
      for(let j of near[i]){
         let v=iter[j],q=dot(normal[i],normal[j])
         if(q<.946)continue
         let len=hypot(...minus(xyz[j],p))
         let w=clamp((q-.946)*31.5)*(.18+.82*exp(-len*19.7))
         total+=w
         for(let k=0;k<3;k++)acc[k]+=w*v[k]
      }
      if(!total)return n
      let target=norm(acc)
      return norm(mix(n,target,.51))
    })
 }
 for(let [i,a] of m.data.entries()){
    let weight=.811*clamp((a[2]-.376)*5.1)*clamp((1.041-abs(a[1]))*15.)
    a.splice(3,3,...norm(mix(normal[i],iter[i],weight)))
 }
}
// Ray-cast to the sculpted roof and outboard shoulders. These dimensions
// follow the open intake and the curved wing shut line, including the ridge.
function cast(mesh){
 let tris=[]
 for(let i=0;i<mesh.idx.length;i+=3){
   const [a,b,c]=mesh.idx.slice(i,i+3).map(j=>mesh.data[j])
   if(a[0]>.71||a[2]<.623)continue
   const s=b[0]-a[0],t=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1],d=s*v-u*t
   if(abs(d)>1.e-11)tris.push([a,s,t,u,v,b[2]-a[2],c[2]-a[2],d])
 }
 return (x,y,lift=.001)=>{
    let k=-9
    for(let [a,s,t,u,v,B,C,d] of tris){
       let dx=x-a[0],dy=y-a[1]
       let f=(dx*v-dy*u)/d,g=(dy*s-dx*t)/d
       if(f<-.00001||g<-.00001||f+g>1.00001)continue
       k=max(k,a[2]+B*f+C*g)
    }
    if(k<.672)throw Error('Discontinuous deck '+[x,y,k])
    return [x,y,k+lift]
 }
}
module.exports=({panels,front,liner,shell,metal,carbon,vent,led,soften,ring})=>{
 require('./Fairing.cjs')([panels,front])
 let skin=cast(panels)
 // Polished fine ridge on a carbon foot. The spine follows the centre
 // press line from the cowling across the roof to the air brake shut line.
 let zAt=Array.from({length:194},(_,i)=>{
    let s=i/193,x=.408-2.34*s
    // Interpolate across the narrow shut line at the roof joint.
    if(abs(x+.477)<.0035)return .5*(skin(x-.012,0,0)[2]+skin(x+.012,0,0)[2])
    return skin(x,0,0)[2]
 })
 function trim(section,m,col){
    m.grid(191,section.length-1,(u,v,i,j)=>{
       let t=(i+1)/193,x=.408-2.34*t
       let [y,h,ny,nz]=section[j]
       let scale=Math.min(1.,Math.sqrt(t*11.),Math.sqrt((1.-t)*6.))
       const slope=(zAt[i+2]-zAt[i])*193/(2.*2.34)
       const lift=.0031*(1.-scale)
       return m.v([x,y*scale,zAt[i+1]+scale*h-lift],norm([slope*nz,ny,nz]),[u*5,v*.18],col)
    })
 }
 trim([[-.016,-.023,-1,-.02],[-.014,-.004,-.93,.375],[-.012,.003,-.79,.72],[-.008,.008,-.66,.817],[.008,.008,.66,.817],[.012,.003,.79,.72],[.014,-.004,.93,.375],[.016,-.023,1,-.02]],liner,[17,20,24])
 trim([[-.009,.004,-.891,.463],[-.008,.011,-.76,.647],[-.005,.012,-.432,.91],[0,.013,0,1],[.005,.012,.432,.91],[.008,.011,.76,.647],[.009,.004,.891,.463]],metal,[154,164,178])
 for(let side of [-1,1]){
   const p=(x,y,h=.001)=>skin(-x,side*y,h)
   function seam(vertices){
     let path=vertices.flatMap(([x,y],i)=>{
       if(!i)return []
       const [x0,y0]=vertices[i-1]
       let n=max(3,Math.round(hypot(x-x0,y-y0)/.009))
       return Array.from({length:n},(_,j)=>p(x0+(x-x0)*j/n,y0+(y-y0)*j/n,.00012))
     })
     let [u,v]=vertices.at(-1)
     path.push(p(u,v,.00011))
     liner.pipe(path,path.map(()=>.0029),6,[6,7,8])
   }
   seam([[1.8,0],[1.797,.1],[1.784,.373],[1.754,.474],[1.719,.617],[1.701,.686],[1.707,.712],[1.73,.728],[1.807,.728],[1.904,.724],[1.984,.713],[2.036,.677]])
   seam([[1.865,.721],[1.855,.755],[1.882,.783],[1.944,.804],[1.991,.811]])
   // A pair of narrow gills lets hot air escape along the trailing edge.
   const frame=soften([[1.431,.065],[1.425,.352],[1.627,.369],[1.705,.338],[1.686,.105],[1.629,.058]],.204,5)
   let base=(f,h)=>q=>{
     const [x,y]=mix([1.557,.217],q,f)
     return p(x,y,h)
   }
   ring(carbon,frame,base(1.,.001),base(.979,.014),smoke,side<0)
   ring(carbon,frame,base(.979,.014),base(.934,.011),satin,side<0)
   ring(liner,frame,base(.934,.011),base(.001,.008),[9,12,17],side<0)
   // Separate vanes slope from the engine cover to the aft deck. Their
   // upper face is satin with a polished bevel on the trailing edge.
   for(let i=0;i<4;i++){
     const x=1.476+i*.058
     const spline=(u,v)=>{
       const y=.077+(.274-i*.002)*u+.003*sin(PI*v)
       const axis=x+.038*v-.005*cos(3.14*u)
       const edge=1.-sin(PI*u)
       return [-axis,side*y,.929-.0115*i-.0089*v+.0031*sin(PI*v)-.0027*edge-.0076*edge*edge]
     }
     shell.grid(28,5,(u,v)=>shell.v(spline(u,v),norm([-.74*cos(PI*v),side*.074,.713]),[u,v],[31,32,35]))
     liner.grid(28,2,(u,v)=>{
       let p=spline(u,1.)
       p[2]-=v*.027;p[0]+=.004*v
       return liner.v(p,[-1.,0.,-.1],[u,v],[8,11,14])
     })
     let lip=Array.from({length:29},(_,j)=>spline(j/28,.815))
     metal.pipe(lip,lip.map((q,j)=>.00229*(.861+.139*sin(PI*j/28))),6,[148,158,164])
     for(let t of [0,1])liner.grid(9,1,(u,v)=>{
        let p=spline(t,u);p[2]-=v*.04
        return liner.v(p,[0,side*(t?1.:-1.),0],[u,v],[10,12,14])
     })
   }

 }
}

