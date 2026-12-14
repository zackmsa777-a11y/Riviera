const {Mesh}=require('../../Tools/Geometry.cjs')
function components(m){
 let a=m.data.map((_,i)=>i),root=i=>a[i]===i?i:a[i]=root(a[i]),links=(i,j)=>{let p=root(i),q=root(j);if(p!==q)a[p]=q}
 for(let i=0;i<m.idx.length;i+=3){links(m.idx[i],m.idx[i+1]);links(m.idx[i],m.idx[i+2])}
 let lut=new Map
 for(let j=0;j<m.data.length;j++){
   const v=m.data[j],k=v.slice(0,3).map(x=>x.toFixed(4)).join(' ')
   if(lut.has(k))links(j,lut.get(k));else lut.set(k,j)
 }
 let by={}
 for(let j=0;j<m.data.length;j++){let r=root(j);(by[r]??=[]).push(j)}
 return Object.values(by).map(indices=>{
  let d=indices.map(i=>m.data[i]),mins=[],maxs=[]
  for(let k=0;k<3;k++){
   mins[k]=Math.min(...d.map(p=>p[k]))
   maxs[k]=Math.max(...d.map(p=>p[k]))
  }return {indices,mins,maxs}
 })
}
if(require.main===module){
for(let k of process.argv.slice(2)){
 let m=new Mesh().load(k)
 console.log(k)
 let cs=components(m)
 console.log(cs.filter(c=>c.mins[0]<-1.4&&c.maxs[1]>=-.03&&c.indices.length>7).map(c=>c.indices[0]+'#'+c.indices.length+' '+c.mins.map((x,i)=>Math.round(100*x)+'..'+Math.round(100*c.maxs[i])).join('/')).slice(0,30).join(' | '))
}
}
module.exports=components
