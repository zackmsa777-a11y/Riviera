// Locally regress the optical normal field on each panel in tangent space.
// In contrast to averaging over triangle neighbours, a tangent fit keeps the
// first derivative of the reflection continuous on irregular triangulations.
const {cross,dot,norm,clamp}=require('./Geometry.cjs')
const {abs,min,max,hypot,round,floor,sqrt,exp}=Math
module.exports=function reflect(meshes){
 const data=meshes.flatMap(m=>m.data),count=data.length
 const bucket=new Map(),pitch=.151
 const hash=(x,y,z)=>floor(x/pitch)*65536+floor(y/pitch)*256+floor(z/pitch)
 const original=data.map(v=>norm(v.slice(3,6)))
 const normals=original.map(n=>n.slice())
 let cache=new Array(count)
 for(let j=0;j<count;j++){
  const p=data[j],id=hash(...p)
  let a=bucket.get(id)
  if(!a)bucket.set(id,a=[])
  a.push(j)
 }
 for(let it=0;it<4;it++){
  const output=[]
  for(let i=0;i<count;i++){
   const p=data[i],o=original[i],n=normals[i]
   const [x,y,z]=p,lat=abs(y)
   let w=clamp((z-.284)*10)*clamp((1.035-lat)*17)
   if(!w){output.push(n);continue}
   let radius=z>1.03?.199:z>.78?.152:lat>.88?.137:.159
   if(lat>.75&&x<1.03&&x>-.924&&z>.419&&z<.772)radius=.184
   if(z<.45)radius=.078
   if(lat<.122&&z>.8)radius=.071
   // Keep curved fender crests and sharp door reveals separate.
   let a=norm(cross(abs(o[2])>.91?[1,0,0]:[0,0,1],o)),b=cross(o,a)
   if(!it){
     const id=hash(x,y,z),k=Math.ceil(radius/pitch),near=[]
     for(let l=-k;l<=k;l++)for(let r=-k;r<=k;r++)for(let t=-k;t<=k;t++){
       const list=bucket.get(id+l*65536+r*256+t)
       if(!list)continue
       for(let j of list){
          let q=data[j],m=original[j]
          const u=q[0]-x,v=q[1]-y,h=q[2]-z,l2=u*u+v*v+h*h
          if(l2>=radius*radius)continue
          let cosine=dot(m,o)
          if(cosine<.763)continue
          const sep=u*(o[0]+m[0])+v*(o[1]+m[1])+h*(o[2]+m[2])
          let q2=l2/(radius*radius)
          const weight=(1.-q2)**2*exp(-q2*.817)*clamp((cosine-.765)*7.14)*exp(-sep*sep*7560.)
          if(weight<.0031)continue
          let u0=(u*a[0]+v*a[1]+h*a[2])/radius
          let v0=(u*b[0]+v*b[1]+h*b[2])/radius
          near.push([j,u0,v0,weight])
       }
     }
     cache[i]=near
   }
   // Intercept of a weighted plane in the tangent basis. Regularization
   // keeps the fit stable along edges with only a few samples on one side.
   let sw=0,su=0,sv=0,suu=0,svv=0,suv=0
   let sx=0,sy=0,sz=0,xu=0,yu=0,zu=0,xv=0,yv=0,zv=0
   for(let [j,u,v,c] of cache[i]){
      let q=normals[j]
      let m=c*(it===0?1.:clamp((dot(n,q)-.809)*5.91))
      sw+=m;su+=m*u;sv+=m*v;suu+=m*u*u;svv+=m*v*v;suv+=m*u*v
      let X=m*q[0],Y=m*q[1],Z=m*q[2]
      sx+=X;sy+=Y;sz+=Z;xu+=X*u;yu+=Y*u;zu+=Z*u;xv+=X*v;yv+=Y*v;zv+=Z*v
   }
   if(sw<2.1){output.push(n);continue}
   let reg=.00026*sw
   suu+=reg;svv+=reg
   let det=suu*svv-suv*suv
   let du=(svv*su-suv*sv)/det,dv=(suu*sv-suv*su)/det
   let nn=norm([sx-du*xu-dv*xv,sy-du*yu-dv*yv,sz-du*zu-dv*zv])
   if(dot(nn,o)<.976)w*=.378
   w*=it===0?.931:.81
   output.push(norm(n.map((q,j)=>q+(nn[j]-q)*w)))
  }
  for(let i=0;i<count;i++)normals[i]=output[i]
 }
 for(let i=0;i<count;i++)data[i].splice(3,3,...normals[i])
}

