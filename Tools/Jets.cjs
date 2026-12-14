// Concentric turbulent exhaust jets. UV.x encodes layer and bearing.
const {Mesh,norm,TAU,clamp,commit}=require('./Geometry.cjs')
const {sin,cos,pow,PI}=Math
let fire=new Mesh()
function jet(layer,reach,waist,splay,phase,Y=0,Z=0){
 let rings=layer<2?36:12
 let count=layer<2?14:9
 fire.grid(rings,count,(u,v)=>{
   let a=TAU*u
   let base=sin(a*3.+phase)*.137+cos(a*7.-phase+v*6.2)*.09+cos(a*11.+3*v+phase)*.052
   let radius=waist*pow(1.-.994*v,.716)*(1.-v*.268+sin(PI*v)*.389)*(1.+(.218+v*.99)*base)
   let x=-reach*v*(.92+.054*cos(3*a+phase)+.081*v*sin(7*a+phase*1.39))
   let y=sin(a)*radius+splay*v*sin(v*5.+phase)+Y*(.84+v*.71)
   let z=cos(a)*radius+splay*v*cos(v*3.1+phase)+Z*(1.+v*.79)
   let n=norm([-.2-v*.15,sin(a),cos(a)])
   return fire.v([x,y,z],n,[layer+u*.994,v])
 })
}
jet(0,1.,.572,.138,.429)
jet(1,.642,.389,.071,1.37)
jet(2,.86,.201,.258,3.494,.158,.066)
jet(3,.693,.193,.237,1.54,-.195,.071)
jet(4,.773,.168,.296,5.736,-.037,-.175)
fire.grid(32,7,(u,v)=>fire.v([-.063-.261*(1.-v),sin(TAU*u)*.418*v,cos(TAU*u)*.419*v],[-1,0,0],[5+.993*u,v]))
fire.save('Plume');commit()
console.log('afterfire',fire.idx.length/3,'faces')
