// Small offline mesh authoring toolkit. Metric coordinates are converted to UE centimetres at write time.
const fs = require('fs'), path = require('path')
const root=path.resolve(__dirname,'..'),art=path.join(root,'Local','Art'),seed=path.join(root,'Local','Baseline')
const get=(f)=>fs.readFileSync(f),put=(f,a)=>fs.writeFileSync(f,a),json=(f)=>JSON.parse(get(f))
const model=json(path.join(art,'model.json')),src=json(path.join(seed,'model.json'))
const seedFile=k=>path.join(seed,'models',k),prodFile=k=>path.join(art,'models',k)
const {max,min,sin,cos,hypot,abs,sqrt,round,PI}=Math,TAU=2*PI
const plus=(a,b)=>a.map((x,i)=>x+b[i]),minus=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,k)=>a.map(x=>x*k)
const norm=a=>mul(a,1/max(1e-9,hypot(...a))),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const mix=(a,b,t)=>plus(mul(a,1-t),mul(b,t)),clamp=(x,a=0,b=1)=>max(a,min(x,b))
const unit=(a,z=0)=>[cos(a),sin(a),z]
let state=369217
function rnd(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
const between=(min,max)=>min+rnd()*(max-min)
const terrainFile=get(path.join(root,'Content','Data','Terrain.bin'))
const t=new Float32Array(terrainFile.buffer,terrainFile.byteOffset,1601*7)
const wrap=s=>s-1600*Math.floor(s/1600)
function height(s){s=wrap(s);let i=Math.floor(s)*7;return (t[i+4]+(t[i+11]-t[i+4])*(s%1))*.01}
function yaw(s){return s*PI/800-.17*sin(s*PI/100)+.263*(1-cos(s*PI/200))+.076*(1-cos(s*PI/50))}
function place(s,l=0,h=0){
 s=wrap(s);const a=yaw(s),i=Math.floor(s)*7,w=s%1
 const at=j=>t[i+j]+(t[i+j+7]-t[i+j])*w
 return [at(0)*.01-sin(a)*l,at(1)*.01+cos(a)*l,at(4)*.01+l*at(6)+h]
}
function derive([x,y,z]){
 let best=Infinity,s=0
 for(let i=0;i<1600;i+=20){
  const v=t[i*7]-x,w=t[i*7+1]-y,d=v*v+w*w
  if(d<best){best=d;s=i}
 }
 for(let k=0;k<4;k++){
  let [X,Y]=place(s),a=yaw(s),f=x*.01-X,g=y*.01-Y
  s+=(f*cos(a)+g*sin(a))/(1.-(-f*sin(a)+g*cos(a))*(yaw(s+.5)-yaw(s-.5)))
 }
 let [X,Y]=place(s),a=yaw(s),l=-(x*.01-X)*sin(a)+(y*.01-Y)*cos(a)
 s=wrap(s)
 return [s,l,z*.01-place(s,l)[2]]
}
function instances(id){
 let b=get(seedFile('Detail_'+id+'.rix')),a=new Float32Array(b.buffer,b.byteOffset,b.length/4)
 return Array.from({length:b.length/44},(_,i)=>Array.from(a.slice(i*11,i*11+11)))
}
function instance(s,l,h,rotation=0,scale=[1,1,1],lum=1){
 let a=(rotation+yaw(s))*.5
 return [...mul(place(s,l,h),100),0,0,sin(a),cos(a),...scale,lum]
}
function saveInstances(id,rows){
 for(let r of rows)if(r.length!=11||r.some(n=>!isFinite(n)))throw Error('Invalid instance '+id)
 put(prodFile('Detail_'+id+'.rix'),Buffer.from(Float32Array.from(rows.flat()).buffer))
}
function declare(name,mat,group,data={}){
 let item=model.groups.find(g=>g.name===name)
 if(!item){item={name};model.groups.push(item)}
 Object.assign(item,{mat,group},data)
}
function commit(){put(path.join(art,'model.json'),JSON.stringify(model,null,1))}
const white=[255,255,255,255]
class Mesh{
 constructor(){this.data=[];this.idx=[]}
 // Position, normal, UV, sRGB vertex colour.
 v(p,n,uv=[0,0],color=white){
   const v=this.data.length
   this.data.push([...p,...norm(n),...uv,...color.slice(0,3),color[3]??255])
   return v
 }
 tri(a,b,c){
   let [p,q,r]=[a,b,c].map(i=>this.data[i].slice(0,3))
   const n=this.data[a].slice(3,6)
   if(dot(cross(minus(q,p),minus(r,p)),n)>0)this.idx.push(a,c,b)
   else this.idx.push(a,b,c)
 }
 grid(w,h,fn){
   let start=this.data.length
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
     let id=fn(i/w,j/h,i,j)
     if(id!==start+j*(w+1)+i)throw Error('Invalid grid')
     if(i&&j){this.tri(id-w-2,id-w-1,id);this.tri(id-w-2,id,id-1)}
   }
 }
 pipe(points,radii,sides,col=white){
  let b=minus(points[1],points[0])
  let up=abs(norm(b)[2])>.86?[1,0,0]:[0,0,1],p,q
  this.grid(sides,points.length-1,(u,v,i,j)=>{
    if(!i){
      let tangent=norm(minus(points[min(points.length-1,j+1)],points[max(0,j-1)]))
      p=norm(cross(up,tangent));q=norm(cross(tangent,p));up=q
    }
    const n=plus(mul(p,cos(u*TAU)),mul(q,sin(u*TAU)))
    return this.v(plus(points[j],mul(n,radii[j])),n,[u,v],col)
  })
 }
 tube(start,end,r0,r1=r0,col=white,sides=9){this.pipe([start,end],[r0,r1],sides,col)}
 box(center,sz,col=white){
   for(let i=0;i<3;i++)for(let sign of [-1,1]){
     let j=(i+1)%3,k=(i+2)%3
     this.grid(1,1,(u,v)=>{
       let p=center.slice(),n=[0,0,0];p[i]+=sz[i]*.5*sign;p[j]+=(u-.5)*sz[j];p[k]+=(v-.5)*sz[k];n[i]=sign
       return this.v(p,n,[u,v],col)
     })
   }
 }
 load(k){
  const b=get(seedFile(k+'.rvm')),n=b.readUInt32LE(0),ni=b.readUInt32LE(4)
  let v=8
  for(let j=0;j<n;j++,v+=36){
   let q=Array.from({length:8},(_,l)=>b.readFloatLE(v+l*4));for(let l=0;l<3;l++)q[l]*=.01
   this.data.push([...q,...b.slice(v+32,v+36)])
  }
  this.idx=Array.from(new Uint32Array(b.buffer,b.byteOffset+v,ni))
  return this
 }
 omit(test){
   let out=[]
   for(let i=0;i<this.idx.length;i+=3){
    let j=this.idx.slice(i,i+3)
    const p=j.map(k=>this.data[k])
    let center=p[0].slice(0,3).map((_,h)=>(p[0][h]+p[1][h]+p[2][h])/3.)
    if(!test(center,p))out.push(...j)
   }
   this.idx=out
 }
 save(k){
  const b=Buffer.alloc(8+this.data.length*36+this.idx.length*4)
  b.writeInt32LE(this.data.length,0);b.writeInt32LE(this.idx.length,4)
  let off=8
  for(let d of this.data){
    if(d.length!==12||d.some(v=>!isFinite(v)))throw Error('Non-finite vertex in '+k+' '+d)
    for(let i=0;i<8;i++,off+=4)b.writeFloatLE(d[i]*(i<3?100:1),off)
    for(let i=8;i<12;i++)b[off++]=clamp(round(d[i]),0,255)
  }
  for(let i of this.idx){b.writeInt32LE(i,off);off+=4}
  put(prodFile(k+'.rvm'),b)
  const item=model.groups.find(m=>m.name===k)
  if(item)item.tri=this.idx.length/3
 }
}
module.exports={fs,root,art,seed,get,put,model,src,seedFile,prodFile,TAU,plus,minus,mul,norm,dot,cross,mix,clamp,unit,rnd,between,t,wrap,height,yaw,place,derive,instances,instance,saveInstances,declare,commit,Mesh}
