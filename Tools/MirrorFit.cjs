// Refit mirror and stem along the sight lines of the seated driver. The
// assembly used to clear the headliner but pass through the raked glass.
const {Mesh,commit,mix}=require('./Geometry.cjs')
const eye=[.105,-.365,.982]
for(const name of ['Mirror_CabinMetal','Mirror_CabinChrome','Mirror_RearView']){
 const mesh=new Mesh().load(name)
 for(let p of mesh.data){
    const q=mix(eye,p.slice(0,3),.575)
    q[1]+=(p[1]+.048)*.052
    if(name==='Mirror_CabinMetal'&&p[2]>1.112)q[2]+=.026*(p[2]-1.112)/.03
    p.splice(0,3,...q)
 }
 mesh.save(name)
}
commit()
