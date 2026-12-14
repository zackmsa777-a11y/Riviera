import * as T from 'three'
import {Batch,makeSheet,softened} from './coachwork.js'
const V=(...a)=>new T.Vector3(...a),{cos,sin,max,min,abs,sqrt,PI:pi}=Math,tau=2*pi
const axes=[-1,1]

function placement(origin,normal,horizontal){
 const n=normal.normalize(),v=n.clone().cross(horizontal).normalize(),u=v.clone().cross(n)
 return new T.Matrix4().makeBasis(u,v,n).setPosition(origin)
}

// Raised enamel letters. Points in this die are in millimetres.
function nameplate(batch){
 const shape=arr=>new T.Shape(arr.map(([x,y])=>new T.Vector2(x,y)))
 const B=shape([[0,0],[6.8,0],[8.3,.4],[9.3,1.3],[9.8,2.65],[9.8,4.28],[9.31,5.63],[8.38,6.39],[9.12,7.29],[9.44,8.49],[9.44,9.95],[8.97,11.17],[7.99,12],[6.66,12.35],[0,12.35]])
 for(let y of [2.31,7.52]){
  const h=shape([[2.96,y],[5.64,y],[6.45,y+.3],[6.73,y+.78],[6.73,y+1.78],[6.43,y+2.24],[5.81,y+2.43],[2.96,y+2.43]])
  B.holes.push(h)
 }
 const U=shape([[0,12.35],[3,12.35],[3,4.32],[3.35,3.21],[4.17,2.56],[5.18,2.49],[6.26,2.71],[6.97,3.42],[7.14,4.34],[7.14,12.35],[10.13,12.35],[10.13,4.12],[9.9,2.75],[9.23,1.38],[7.86,.43],[6.33,-.09],[3.68,-.09],[2.21,.44],[.91,1.46],[.17,2.85],[0,4.15]])
 const G=shape([[10.93,8.31],[7.81,8.31],[7.31,9.33],[6.22,9.93],[4.81,9.93],[3.57,9.16],[3.03,7.6],[3,4.8],[3.69,3.27],[4.95,2.51],[6.56,2.48],[7.92,3.14],[7.92,4.9],[5.67,4.9],[5.67,7.11],[10.91,7.11],[10.91,1.63],[9.06,.54],[6.67,-.13],[4.06,-.07],[2.03,.89],[.67,2.56],[0,4.6],[0,7.75],[.53,9.64],[1.82,11.4],[3.71,12.35],[6.08,12.57],[8.27,12.25],[9.79,11.36],[10.66,9.88]])
 const A=shape([[0,0],[3.92,12.35],[7.47,12.35],[11.52,0],[8.29,0],[7.47,2.52],[3.85,2.52],[3.15,0]])
 A.holes.push(shape([[4.36,4.82],[5.72,9.58],[7.06,4.82]]))
 const t=shape([[0,12.35],[9.9,12.35],[9.9,9.67],[6.42,9.67],[6.42,0],[3.43,0],[3.43,9.67],[0,9.67]])
 const I=shape([[0,0],[3.11,0],[3.11,12.35],[0,12.35]])
 let x=-36.60
 for(const [path,w] of [[B,9.8],[U,10.13],[G,10.93],[A,11.52],[t,9.9],[t,9.9],[I,3.11]]){
  let g=new T.ExtrudeGeometry(path,{depth:1.91,bevelEnabled:true,bevelSegments:1,bevelThickness:.11,bevelSize:.11,curveSegments:3})
  batch.push(g.translate(x,-8.33,0).scale(.001108,.00114,.001),(x,y,z)=>z>.00186?0xfffafa:0x63484b)
  x+=w+1.32
 }
}

export function hardware({car,mesh,bodyMaterial,metal,facets,carbon,logo}){
 const base=new Batch(),trim=new Batch(),mark=new Batch(),inserts=new Batch()
 const pose=placement(V(0,.462,-2.212),V(0,.31,-.951),V(-1,0,0))
 // A stepped oval, with the sixty red studs distributed by arc length.
 const levels=[
  [.0555,.0261,-.015,0x151923],[.0563,.0272,-.003,0x5a6167],
  [.0563,.0272,.0014,0xcdc4b4],[.0559,.0268,.0021,0xfffcf1],
  [.0517,.0226,.0021,0xe7e5df],[.0509,.022,.0013,0x928a83],
  [.0507,.0218,0,0x8a151a],[.0497,.0209,0,0xee0017],[0,0,0,0xc50010]]
 base.surface((x,y,z,i)=>levels[i%levels.length][3],88,levels.length-1,(u,v,i,j)=>{
  const [a,b,c]=levels[j]
  return [a*cos(u*tau),b*sin(u*tau),c]
 })
 const curve=new T.EllipseCurve(0,0,.05389,.02467)
 for(let i=0;i<60;i++){
  const p=curve.getPointAt(i/60)
  mark.rod(0xb7000f,[p.x,p.y,.00209],[p.x,p.y,.00226],.00104,8)
 }
 nameplate(mark)
 const lettering=new T.MeshStandardMaterial({color:0xffffff,roughness:.23,metalness:.32,vertexColors:true,side:T.DoubleSide})
 lettering.onBeforeCompile=o=>{
  o.fragmentShader=o.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=.39*diffuseColor.rgb;
   #include <opaque_fragment>`)
 }
 function fit(g,m,trans){
  if(trans)g.applyMatrix4(trans)
  return mesh(car,g,bodyMaterial(m),0,0,0,false)
 }
 fit(base.geom(),lettering,pose);fit(mark.geom(),lettering,pose)
 const eb=new T.MeshBasicMaterial({map:logo,color:0x090809,alphaTest:.53})
 fit(new T.PlaneGeometry(.015,.0127).translate(0,.0113,.0008),eb,pose)
 // Recessed carbon fuel and service covers. Each plane lies tangent to
 // its quarter panel, behind the glass and inside the polished C line.
 for(const side of axes){
  const frame=placement(V(side*.66,.895,.49),V(side,.722,.112),V(0,0,-side))
  const seat=new Batch(),disc=new Batch()
  const lip=[[.065,-.007,0x0a0a0d],[.065,.0035,0x16161a],[.064,.005,0x343943],
   [.0627,.005,0x10111a],[.062,.003,0x0a0d0f],[.059,.003,0x030505],
   [.0578,.0059,0x666875],[.057,.0068,0x888a92],[.056,.0068,0x151618]]
  seat.surface((x,y,z,i)=>lip[i%lip.length][2],76,lip.length-1,(u,v,i,j)=>{
   const [r,z]=lip[j]
   return [r*cos(u*tau),r*sin(u*tau),z]
  })
  disc.surface(0xffffff,76,4,(u,v)=>{
   return [.0561*v*cos(u*tau),.0561*v*sin(u*tau),.0081-.0015*v*v]
  })
  inserts.push(seat.geom().applyMatrix4(frame),(x,y,z,i)=>{
   const c=seat.c
   return new T.Color(c[3*i],c[3*i+1],c[3*i+2])
  })
  trim.push(disc.geom().applyMatrix4(frame))
 }
 fit(inserts.geom(),metal);fit(trim.geom(),carbon)
}


// A pair of exposed alloy plenum covers. The cast shoulders taper towards
// the rear, following the rake of the engine opening. All fasteners are
// grouped into the same draw as the cover on which they sit.
export function upperDeck({car,mesh,metal,facets,logo}){
 const cast=new Batch(),satin=new Batch()
 const top=z=>1.043-.239*(z-1.044)
 const lean=V(0,1,.239).normalize(),flat=V(1,0,0)
 const face=(x,z,rise)=>V(x,top(z)+rise,z)
 function align(x,z,rise){return placement(face(x,z,rise),lean.clone(),flat)}
 const dark=0x14161e
 const maps=makeSheet(1024,512,c=>{
  c.font='650 139px Segoe UI,Arial';c.textAlign='center';c.textBaseline='middle'
  for(let k=0;k<2;k++){
   const str=k?'1500':'W16',x=k*512+256
   c.fillStyle='#e2e0db';c.fillText(str,x+5,132,420)
   c.fillStyle='#2e3036';c.fillText(str,x,126,420)
   c.save();c.translate(x-125,234)
   c.drawImage(logo.image,4,5,250,220)
   c.globalCompositeOperation='source-atop'
   // The mark is engraved into the bright face of the strap.
   c.fillStyle='#31353b';c.fillRect(0,0,256,227)
   c.restore()
  }
 })
 const etched=new T.MeshBasicMaterial({map:maps,alphaTest:.39})
 const text=makeSheet(512,110,c=>{
  c.font='bold 84px Arial';c.fillStyle='white';c.textAlign='center';c.fillText('B U G A T T I',256,86,485)
 })
 const print=new T.MeshStandardMaterial({color:0xebd9c6,roughness:.29,metalness:.24,map:text,alphaTest:.45,side:T.DoubleSide})
 for(let s of axes){
  const x=s*.233
  const cut=softened([[-.088,.96],[.083,.96],[.121,1.209],[.107,1.391],[.079,1.462],[.055,1.484],[-.053,1.484],[-.08,1.466],[-.11,1.408],[-.117,1.251]],.215,7)
  // Carbon floor and guide vanes set down into the opening.
  // The tray rolls under the two ends of the opening. The black shoulder
  // supports the outer guide fins all the way to the cut in the body.
  cast.box(0x090a0f,s*.222,.887,1.243,.38,.085,.608,.036,.191)
  const folds=[[.397,.007],[.401,.004],[.402,-.001],[.411,-.02]]
  cast.surface(0x131821,34,3,(u,v,i,j)=>{
   let z=1.016+.482*u,[a,d]=folds[j]
   return [a*s,top(z)-.049+d-.017*pow8(u),z]
  })
  cast.box(0x0c0e14,s*.377,.908,1.248,.073,.057,.485,.019,.226)
  cast.box(0x11141a,s*.224,.879,1.47,.359,.046,.108,.018,.269)
  for(let j=0;j<6;j++){
   let q=.35+.0113*j
   const h=.041+.0022*j
   cast.rod(0x171920,[s*q,top(1)-h,1],[s*q,top(1.461)-h,1.461],.0054,7)
  }
  const steps=[[1.02,-.108,0x0b0d11],[1.01,-.044,0x141518],[1,-.023,0x2b3037],[.984,-.012,0x4d5059],[.93,-.007,0x636771],[.7,-.004,0x74747a],[.4,-.003,0x525662],[0,-.003,0x464850]]
  cast.surface((x,y,z,i)=>steps[i%steps.length][2],cut.length-1,steps.length-1,(u,v,i,j)=>{
   const [w,h]=steps[j],a=cut[i][0]*w
   const z=1.21+(cut[i][1]-1.21)*w
   return [x+a,top(z)+h-.002*(a/.092)**2,z]
  })
  for(const k of axes){
   for(const z of [1.112,1.29]){
    const a=x+k*(z>1.22?.079:.072)
    let q=(lift)=>face(a,z,lift).toArray()
    cast.rod(0x25272b,q(-.019),q(-.0034),.0114,20,.0124)
    cast.rod(0x090a0d,q(-.004),q(-.0028),.0091,20)
    satin.rod(0xaaa79e,q(-.003),q(-.0005),.0069,18)
    cast.rod(0x393b40,q(-.0006),q(.0001),.0037,6)
   }
  }
  // Satin strip, tapered edges and a dark tolerance seam.
  for(const black of [true,false]){
   const contour=[[-1,-.018],[-1,-.004],[-.956,.003],[-.84,.0044],[0,.0049],[.84,.0044],[.956,.003],[1,-.004],[1,-.018]]
   const batch=black?cast:satin
   batch.surface(black?0x101219:0xc9c4c2,42,contour.length-1,(u,v,i,j)=>{
    let [w,h]=contour[j],z=.964+u*(black?.484:.477)
    const taper=1.-.232*T.MathUtils.smoothstep(z,1.281,1.448)-.154*pow8(u)
    h-=.006*pow8(u)**4+(black?.0022:0)
    if(i===42)h-=.021
    return [x+w*taper*(black?.047:.041),top(z)+h,z]
   })
  }
  function pow8(x){const y=x*x*x*x;return y*y}
  const stamp=new T.PlaneGeometry(.074,.078,1,3)
  const uv=stamp.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+(s<0?0:.5))
  stamp.applyMatrix4(align(x,1.371,.0054))
  mesh(car,stamp,etched,0,0,0,false)
  // Inboard intake covers with a bright edge and a recessed name strip.
  const q=s*.074
  cast.box(0x181922,q,.949,1.179,.087,.119,.357,.018,.234)
  cast.box(0x1b1d23,q,.965,1.182,.045,.095,.314,.012,.234)
  cast.box(0x15171c,s*.082,1.005,1.19,.033,.018,.183,.005,.234)
  for(let k=0;k<4;k++){
   const a=s*(.044+k*.0071)
   cast.rod(0x08090e,[a,top(1.058)-.009,1.058],[a,top(1.347)-.009,1.347],.0037,6)
  }
  satin.rod(0xa3a6a4,[s*.104,top(1.048)-.009,1.048],[s*.104,top(1.314)-.009,1.314],.0023,8)
  const tag=new T.PlaneGeometry(.132,.023).rotateZ(s*pi/2).applyMatrix4(align(s*.082,1.19,.0064))
  mesh(car,tag,print,0,0,0,false)
  // Rear ducts and their flush rubber gaskets.
  cast.box(dark,q,.89,1.423,.074,.074,.173,.02,.25)
  for(let j=0;j<3;j++)cast.box(0x0c0e12,s*(.04+j*.009),.924,1.418,.004,.016,.127,.002,.25)
 }
 mesh(car,cast.geom(),metal,0,0,0,false)
 mesh(car,satin.geom(),facets,0,0,0,false)
}

