
// Centimetres, X forward, Y to the right, Z up. Cross the handedness boundary once.
const {route,point,angle}=riv
const cm=(v)=>[-v.z*100,v.x*100,v.y*100]
const dir=(v)=>[-v.z,v.x,v.y]
const rot=(q)=>[q.z,-q.x,-q.y,q.w]
const size=(v)=>[v.z,v.x,v.y]
const TAU=2*Math.PI,cos=Math.cos,sin=Math.sin
function height(s){
 return 5*Math.sin(s*TAU/800-.44)+1.15*sin(s*TAU/400+.5)+.53*sin(s*TAU/200+2)+.16*cos(s*TAU/100)
}
function grade(s){return (height(s+.25)-height(s-.25))*2}
function bank(s){return -.31*(angle(s+1)-angle(s-1))*.5-.009*sin(s*TAU/400)}
function anchor(v){
 let best=1e10,k=0
 for(let i=0;i<1600;i+=20){let a=route[i],d=(a.x-v.x)**2+(a.z-v.z)**2;if(d<best){best=d;k=i}}
 let s=k
 for(let i=k-12;i<=k+12;i++){const a=route[(1600+i)%1600];let d=(a.x-v.x)**2+(a.z-v.z)**2;if(d<best){best=d;s=i}}
 let a=angle(s),o=route[(1600+s)%1600]
 let x=(v.x-o.x)*cos(a)+(v.z-o.z)*sin(a)
 s+=((v.x-o.x)*sin(a)-(v.z-o.z)*cos(a))/(1-x*(angle(s+.5)-angle(s-.5)))
 const q=new T.Quaternion().setFromEuler(new T.Euler(grade(s)*cos(a)+bank(s)*sin(a),0,bank(s)*cos(a)-grade(s)*sin(a)))
 return {s,q,z:height(s)+bank(s)*x}
}
const groups=[],textures={},save=(path,b)=>fs.writeFileSync(path,b),deferred=[]
function tex(name,map){
 if(!map||!map.image||!map.image.toBuffer)return null
 if(!textures[name]){
 let img=map.image
 textures[name]=[img.width,img.height]
 save('textures/'+name+'.png',img.toBuffer('image/png'))
 }
 return name
}
const pivots=new Map()
for(let w of wheels){
 let id=(w.position.z<0?0:2)+(w.position.x>0?1:0)
 w.name='Hub'+id
 w.userData.caliper.name='Brake'+id
 w.userData.caliper.position.copy(w.position)
}
pods.wing.name='Aero'
pods.wing_struts.name='Struts'
scene.updateMatrixWorld(true)
function section(name,mat,group,bucket=[]){
 let entry={name,mat,group,bucket}
 groups.push(entry)
 return entry
}
const untagged=new Map(),unique=new Map(),spec={}
function autoMat(m){
 const keys={'22':'BlackSatin',26:'Honeycomb',77:'CaliperPrint',78:'WheelCaps',79:'TyreF',80:'Disc',82:'TyreF',83:'Disc',85:'TyreR',86:'Disc',88:'TyreR',89:'Disc',91:'Badge',92:'Deck',94:'Billet',96:'Headrest',97:'Leather',98:'CabinMetal',99:'CabinChrome',100:'CabinLight',101:'RearView',102:'Centre',103:'ButtonA',104:'ButtonB',105:'Switches',106:'SpeedDial',107:'Needle',108:'DialGlass',109:'LCD'}
 const mat=names.get(m)||keys[m.id]||('Trim'+m.id)
 if(!spec[mat])spec[mat]={rough:m.roughness??.5,metal:m.metalness??0,alpha:m.opacity??1,t:tex(mat,m.map),basic:!!m.isMeshBasicMaterial}
 return mat
}
car.traverse(o=>{
 if(!o.isMesh||!o.visible)return
 let t=o,group='Shell',pivot=null,inside=false
 while(t&&t!==car){
  if(t.name){
   group=t.name
   if(group.startsWith('Hub')||group.startsWith('Brake')||['Aero','WheelColumn','Needle'].includes(group))pivot=t
   break
  }
  t=t.parent
 }
 if(o.layers.mask===4)group='Outer'
 let mat=autoMat(o.material)
 if(mat==='DialGlass')return
 let name=group+'_'+mat
 if(!unique.has(name))unique.set(name,section(name,mat,group))
 const sectionData=unique.get(name)
 let matrix=o.matrixWorld.clone()
 if(pivot){
  let v=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3()
  pivot.matrixWorld.decompose(v,q,scale)
  if(group==='Needle')q.setFromAxisAngle(new T.Vector3(1,0,0),-.29)
  let basis=new T.Matrix4().compose(v,q,new T.Vector3(1,1,1))
  matrix.premultiply(basis.invert())
  if(group==='Needle')matrix=new T.Matrix4().makeScale(.886,.886,.886).multiply(o.matrix)
  sectionData.pivot=[...cm(v),...rot(q)]
 }
 sectionData.bucket.push({g:o.geometry,m:o.material,matrix})
})
for(const b of scene.children){
 if(!b.isMesh||b===car)continue
 let m=b.material,mat=names.get(m)||('talus')
 let start=groups.filter(g=>g.group==='Road'&&g.mat===mat).length
 let name='Route_'+mat+'_'+String(start).padStart(2,'0')
 let a=section(name,mat,'Road',[{g:b.geometry,m,matrix:b.matrixWorld}]);a.elevate=true
}
for(const [id,b] of batches){
 let mat=names.get(b.m)||'Tree'+(b.m.map?.userData.no-5)
 const arr=[]
 for(let j=0;j<b.trans.length;j++){
  let v=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3()
  b.trans[j].decompose(v,q,s)
  let k=anchor(v)
  v.y+=k.z
  if(id.startsWith('cliff')||id==='ridge')v.y-=.08
  if(!['p0','p1','p2','p3','lampPole','treeBase','lit','pineTuft'].includes(id))q.premultiply(k.q)
  arr.push(...cm(v),...rot(q),...size(s),b.colors[j].r)
 }
 const a=section('Detail_'+id,mat,'Scenery',[{g:b.g,m:b.m,matrix:new T.Matrix4()}])
 a.cull=/^cliff|ridge|p[01]|pine|treeBase/.test(id)?34500:/^p[23]|rock|stud/.test(id)?12500:22000
 a.cast=!['stripe','lit','hoodLights','railAmber','amber'].includes(id)
 save('models/'+a.name+'.rix',Buffer.from(Float32Array.from(arr).buffer))
}
const eye=new T.MeshBasicMaterial({color:0xffffff})
const extra=(name,geom,mat=name)=>section(name,mat,'Special',[{g:geom,m:eye,matrix:new T.Matrix4()}])
extra('Atmosphere',new T.SphereGeometry(1,64,32))
extra('Vapour',new T.PlaneGeometry(1,1))
extra('Glow',new T.PlaneGeometry(1,1))
extra('Shade',new T.PlaneGeometry(1,1).rotateX(-Math.PI/2))
extra('Plume',new T.CylinderGeometry(.06,.68,1,19,16,true).rotateX(Math.PI/2).translate(0,0,.5))
extra('Shard',new T.TetrahedronGeometry(.5))
extra('Spark',new T.BoxGeometry(.02,.02,1))
tex('Fracture',fissures.value)
let totalTris=0,bodyTris=0
function serialize(a){
 const nv=a.bucket.reduce((n,b)=>n+b.g.attributes.position.count,0)
 const ni=a.bucket.reduce((n,b)=>n+(b.g.index?.count||b.g.attributes.position.count),0)
 let buf=Buffer.alloc(8+36*nv+4*ni)
 buf.writeInt32LE(nv,0);buf.writeInt32LE(ni,4)
 let base=0,w=8,k=8+nv*36
 for(const {g,m,matrix} of a.bucket){
  if(!g.attributes.normal)g.computeVertexNormals()
  const {position:p,normal:n,uv:t,color:c}=g.attributes,nm=new T.Matrix3().getNormalMatrix(matrix)
  const v=new T.Vector3(),u=new T.Vector3(),col=new T.Color()
  const reverse=matrix.determinant()<0
  if(a.group==='Road'&&!a.origin){let center=new T.Box3().setFromBufferAttribute(p).getCenter(new T.Vector3());a.origin=cm(center)}
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(matrix);u.fromBufferAttribute(n,j).applyMatrix3(nm).normalize()
   if(a.elevate){const anchorP=anchor(v); v.y+=anchorP.z; u.applyQuaternion(anchorP.q)}
   let point=cm(v)
   if(a.origin)point=point.map((x,i)=>x-a.origin[i])
   let uv=t?[t.getX(j),1-t.getY(j)]:[v.x*1.73+v.z*.379,v.y*1.87+v.z*.797]
   if(a.mat==='RearView')uv=[.5-v.x*4.2,.5-(v.y-1.07)*16.2]
   if(a.mat==='glass')uv=[.5+v.x*.68,1.08+v.z*.86]
   for(const f of [...point,...dir(u),...uv]){buf.writeFloatLE(Number.isFinite(f)?f:0,w);w+=4}
   if(c&&m.vertexColors)col.fromBufferAttribute(c,j);else col.setRGB(1,1,1)
   if(m.color&&!['stripe','tail','led','asphalt','rock','gravel','wall','concrete','zinc','talus','coach','paint','glass','weave','carbon','lens'].includes(a.mat))col.multiply(m.color)
   col.convertLinearToSRGB()
   for(const value of [col.r,col.g,col.b,1])buf[w++]=Math.max(0,Math.min(255,Math.round(value*255)))
  }
  for(let i=0;i<(g.index?.count||p.count);i++){
   let j=reverse?(i-i%3+2-i%3):i
   buf.writeInt32LE((g.index?g.index.getX(j):j)+base,k);k+=4
  }
  base+=p.count
 }
 const file='models/'+a.name+'.rvm'
 save(file,buf)
 a.tri=ni/3; totalTris+=a.tri
 if(!['Road','Special','Scenery'].includes(a.group))bodyTris+=a.tri
 delete a.bucket
}
for(const a of groups)serialize(a)
const carPartsU=groups.filter(a=>!['Road','Special','Scenery'].includes(a.group))
save('../../Content/Data/Assembly.txt',carPartsU.map(a=>[a.name,a.group,a.mat,...a.pivot||[0,0,0,0,0,0,1]].join('\t')).join('\n'))
save('model.json',JSON.stringify({groups,textures,spec,posts},null,1))
save('../../Content/Data/Terrain.bin',Buffer.from(Float32Array.from(Array.from({length:1601},(_,i)=>[...cm(route[i]),angle(i),height(i)*100,grade(i),bank(i)]).flat()).buffer))
console.log(groups.length+' meshes. Car '+carPartsU.length+' sections, '+bodyTris+' triangles. Unique '+totalTris+' tris.',Object.keys(spec).join(' '))
console.log('textures',JSON.stringify(textures))

