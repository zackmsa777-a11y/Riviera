// Riviera racing suit, tailored gauntlets and closed-face helmet.
// All design points in millimetres. Local wrist pose matches Controls.cpp.
const {fs,root,model,Mesh,declare,commit,mul,norm,cross,dot,minus,plus,clamp,mix,TAU}=require('./Geometry.cjs')
const {sin,cos,hypot,abs,sqrt,PI,round,floor,max,min}=Math
const black=[10,14,19],onyx=[16,19,28],coal=[24,28,35],gun=[38,45,56],ice=[218,230,237],grey=[117,131,144],blue=[8,74,168],royal=[17,45,99],aqua=[30,145,224],orange=[242,81,28]
const P=(...x)=>x
const db=root+'/Content/Data/Assembly.txt'
const rows=fs.readFileSync(db,'utf8').trim().split(/\r?\n/).filter(s=>s&&!s.startsWith('Pilot_'))
const column=model.groups.find(g=>g.name==='WheelColumn_Leather').pivot,base=[0,0,0,0,0,0,1]
let triangles=0,keys=[]
function save(m,group,mat,pivot=base){
 const name='Pilot_'+group+'_'+mat
 declare(name,mat,group,{pivot});m.save(name)
 rows.push([name,group,mat,...pivot].join('\t'))
 triangles+=m.idx.length/3;keys.push(name)
}
const signpow=(x,n)=>Math.sign(x)*Math.pow(abs(x),n)
function spline(points,t){
 let f=clamp(t)*(points.length-1),k=floor(f),w=f-k
 let b=points[k],a=points[max(0,k-1)],c=points[min(k+1,points.length-1)],d=points[min(k+2,points.length-1)]
 return b.map((v,i)=>v+.5*w*((c[i]-a[i])+w*(2*a[i]-5*v+4*c[i]-d[i]+w*(3*(v-c[i])+d[i]-a[i]))))
}
const mm=p=>mul(p,.001)
function skin(m,w,h,fn,out,color,uv=[1,1]){
 const eps=.00004
 m.grid(w,h,(u,v)=>{
  let p=fn(u,v),du=minus(fn(u+eps,v),fn(u-eps,v)),dv=minus(fn(u,v+eps),fn(u,v-eps))
  let n=norm(cross(du,dv)),t=out(u,v,p)
  if(dot(n,t)<0)n=mul(n,-1)
  if(dot(n,n)<.5)n=norm(t)
  return m.v(mm(p),n,[u*uv[0],v*uv[1]],typeof color==='function'?color(u,v,p):color)
 })
}
function egg(m,cen,rad,col,pose=p=>p,steps=16){
 let pt=(u,v)=>pose(plus(cen,[rad[0]*cos(TAU*u)*sin(PI*v),rad[1]*sin(TAU*u)*sin(PI*v),rad[2]*cos(PI*v)]))
 skin(m,steps,steps/2,pt,(u,v,p)=>minus(p,pose(cen)),col,[.18,.13])
}
function cord(m,c,r,col,sides=6){
 let a=c.map(mm);m.pipe(a,Array.isArray(r)?r.map(x=>x*.001):a.map(()=>r*.001),sides,col)
}
function seg(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n))}
const dashed=(m,n,fn,color,r=.33)=>{
 for(let i=0;i<n;i++)cord(m,[fn((i+.1)/n),fn((i+.64)/n)],r,color,4)
}
function label(m,fn,scale,color){
 // Stitched double chevron rally emblem.
 for(let j of [-.57,.59]){
  let outline=[[-1,-.8],[-.32,-.8],[.78,0],[-.32,.8],[-1,.8],[.117,0]]
  const p=outline.map(([x,y])=>fn((x+j)*scale,y*scale))
  let n=norm(cross(minus(p[1],p[0]),minus(p[2],p[0])))
  for(let k of [1,-1]){
    let v=p.map(z=>m.v(mm(z),mul(n,k),[0,0],color))
    for(let t of [[0,1,5],[1,2,5],[2,3,5],[3,4,5]])m.tri(...t.map(i=>v[i]))
  }
 }
}
function glove(side){
 let m=new Mesh()
 const a=.294
 const transform=([x,y,z])=>[x,side*((193+y)*cos(a)-z*sin(a)),(193+y)*sin(a)+z*cos(a)]
 // Each section is X, radial and vertical centre, and the two leather radii.
 let palm=[[-105,23,-32,31,37],[-91,21,-29,34,38],[-75,17,-25,32,39],[-61,15,-17,33,42],[-48,13,-6,36,46],[-35,15,-1,36,48],[-25,26,2,24,47],[-12,31,3,17,46],[-1,33,4,11,43],[7,34,5,1,40]]
 let section=(set,s,t,d=0)=>{
   let [x,y,z,w,h]=spline(set,s),c=cos(t),b=sin(t)
   return transform([x,y+(w+d)*signpow(c,.85),z+(h+d)*signpow(b,.89)])
 }
 const up=(set,s,t)=>minus(section(set,s,t),transform(spline(set,s).slice(0,3)))
 const patch=(set,i,j,lo,hi,col,d=0,x=20,y=8)=>{
   const sample=(u,v)=>[i+u*(j-i),lo+v*(hi-lo)]
   skin(m,x,y,(u,v)=>section(set,...sample(u,v),d),(u,v)=>up(set,...sample(u,v)),col,[.29*(j-i),.36*(hi-lo)/PI])
 }
 patch(palm,0,1,0,TAU,coal,0,29,30)
 // Back-of-hand padded reinforcement, two inlaid racing stripes, lock stitch.
 patch(palm,.12,.899,-.998,1.804,onyx,.83,22,13)
 patch(palm,.29,.817,1.56,2.02,gun,1.07,17,5)
 for(const [k,w,shade] of [[.823,.535,blue],[1.50,.094,ice],[.618,.117,aqua],[1.991,.044,blue]]){
   const at=(u,v)=>[.06+.817*u,k+v*w-.16*cos(u*PI)]
   skin(m,22,3,(u,v)=>section(palm,...at(u,v),1.42),(u,v)=>up(palm,...at(u,v)),shade,[.13,.034])
 }
 for(let t of [.112,1.85,2.32,-.74])dashed(m,21,s=>section(palm,.21+.55*s,t,1.64),t<1?gun:grey,.32)
 // Knuckles and individual curled fingertips around the 48 mm leather rim.
 for(let j=0;j<4;j++){
    let z=[36,13,-10,-30][j],r=[11.8,12.5,11.58,10.35][j]
    let path=[[-27,32,z-6],[-11,36,z-2],[4,35,z],[20,30,z+1],[30,20,z+2],[34,5,z+1],[32,-9,z],[24,-22,z-1],[14,-28,z-2],[8,-30,z-2],[5,-31,z-2]].map(([x,y,b])=>[x,y,b-j*1.25])
    let points=seg(25,t=>transform(spline(path,t)))
    cord(m,points,seg(25,t=>r*(1.155-.215*t)*sqrt(1-clamp((t-.847)/.153)**2)+.03),j==0?gun:coal,12)
    let shield=([x,y,k])=>transform([x,y-.17*x,k])
    egg(m,[-6,42,z-j*1.15],[15,6.35,.84*r],onyx,shield)
    for(let k of [.23,.371]){
     let at=spline(path,k),vec=norm(minus(spline(path,k+.005),spline(path,k-.005)))
     cord(m,seg(7,t=>transform(plus(at,mul([-vec[1]*sin(t*PI),vec[0]*sin(t*PI),cos(t*PI)],r*1.10)))),.42,black)
    }
 }
 // Curved thumb around the inside of the rim. Flatten the contact pad,
 // widen the joint, roll the nail over the tip and stitch along the gusset.
 let thumb=[[-71,13,-17,13,19],[-59,1,-7,19,22],[-48,-11,4,18.7,20.6],[-38,-20,11,16.1,17.7],
    [-31,-27,17.8,14,15.3],[-26,-31.5,20.5,15.4,14.1],[-19,-35,22.8,14.2,12.9],[-10,-34.8,26.1,13.1,12.2],
    [-3,-31.6,30.9,12.4,11.4],[2,-28.8,34.5,10.8,10.4],[5.5,-26.3,37.8,7.6,7.1],[6.9,-25.1,39.5,3.87,4.1],[7.3,-24.6,40,.13,.13]]
 const bulb=s=>spline(thumb,s).slice(0,3)
 function thumbSkin(s,angle,lift=0){
    const mid=spline(thumb,s)
    const axis=norm(minus(bulb(s+.002),bulb(s-.002)))
    const across=norm(cross(axis,[-.41,-.551,.84]))
    const top=norm(cross(across,axis))
    const flex=Math.exp(-((s-.471)**2)/.000098)
    const roll=angle-.273*cos(PI*s)-.031*sin(PI*s*3)
    const arc=mul(top,(mid[3]+lift-.95*flex)*signpow(cos(roll),.88))
    const side=mul(across,(mid[4]+lift-.42*flex)*signpow(sin(roll),.96))
    return transform(plus(mid.slice(0,3),plus(arc,side)))
 }
 function tip(s,t,i,j,a,b,r,mat,rows=20,steps=10){
    const vertex=(x,y)=>thumbSkin(s+(t-s)*x,i+(j-i)*y+a*sin(x*PI)+b*x,r)
    skin(m,rows,steps,vertex,(u,v,p)=>minus(p,transform(bulb(s+(t-s)*u))),mat,[.14*(t-s),.16*(j-i)/TAU])
 }
 tip(0,1,-PI,PI,0,0,0,coal,39,24)
 tip(.071,.676,-1.23,.761,-.122,-.159,.825,onyx)
 tip(.47,.911,-.992,.279,-.195,.052,1.,gun)
 tip(.51,.875,-.811,.153,-.166,.053,1.34,onyx)
 for(const [offset,width,dye] of [[.501,.64,blue],[-.949,.536,grey]]){
   const stitch=t=>thumbSkin(.139+t*.65,offset+.087*cos(t*PI),1.28)
   cord(m,seg(31,stitch),width,dye)
 }
 dashed(m,19,t=>thumbSkin(.17+t*.621,.391+.08*cos(t*PI),1.19),grey,.314)
 for(let i=0;i<3;i++)cord(m,seg(13,t=>thumbSkin(.379+i*.029+.021*sin(t*PI),-.891+1.16*t,1.069)),.571,gun)
 // Cuff, piping and non-slip strap.
 let cuff=[[-127,23,-35,35.5,40.5],[-124,23,-35,36.7,42.5],[-111,22,-33,37.5,44.5],[-92,21,-29,36,42],[-81,19,-26,35,41],[-78,18,-25,33,39]]
 patch(cuff,0,1,0,TAU,black,0,13,32)
 // Fold the cuff back into the sleeve. Interior stays closed all the way to lock.
 const seam=(u,v)=>{
   let a=u*TAU
   let inner=transform([-114,21+cos(a)*21.,-31+21.*sin(a)])
   let edge=section(cuff,0,a,.05)
   return plus(mix(edge,inner,v),[-2.73*sin(PI*v),0,0])
 }
 skin(m,32,7,seam,()=>[-1,0,0],onyx,[.54,.134])
 cord(m,seg(44,t=>section(cuff,.038,t*TAU,.51)),1.84,royal,7)
 cord(m,seg(44,t=>section(cuff,.02,t*TAU,.69)),.72,blue,6)
 egg(m,[-102,22,-34],[28,37,44],black,transform,24)
 patch(cuff,.14,.32,0,TAU,royal,.54,4,24)
 patch(cuff,.309,.355,0,TAU,ice,.68,2,24)
 patch(cuff,.61,.818,0,TAU,blue,.79,3,24)
 patch(cuff,.59,.632,0,TAU,aqua,.88,2,24)
 patch(cuff,.19,.706,.614,2.56,gun,1.34,8,12)
 for(let th of [1.074,2.242])dashed(m,9,q=>section(cuff,.226+q*.419,th,1.65),grey,.41)
 label(m,(x,y)=>section(cuff,.452+.012*x,1.635+.022*y,2.38),6.,ice)
 // Finger-side tactile trim.
 for(let i=0;i<3;i++){
   let arc=seg(7,q=>section(palm,.36+i*.046+q*.086,2.34-.38*q,1.53))
   cord(m,arc,.81,i===2?aqua:gun)
 }
 save(m,'Glove'+(side<0?'L':'R'),'Leather',column)
}
function arm(side,upper){
 let m=new Mesh(),r=upper?67:52.5
 function sleeve(t,a,lift=0){
   let x=upper?-136+1270*t:-121+1238*t
   let fold=(1.9*cos(t*54.+1.5*sin(a*2.6))+1.18*sin(t*33.-a*3.)+.63*cos(73.*t))*Math.pow(sin(t*PI),2)
   let width=r+(upper?-4:-11.)*t+fold+lift
   if(!upper)width-=4.4*clamp((t-.751)*5.)
   width*=.15+.85*sqrt(1.-clamp(max(1.-t*8.,1.-(1.-t)*9.))**2)
   let k=1.+.03*cos(4*a+sin(13*t))
   return [x,width*cos(a)*k,width*(1.029+.042*t)*sin(a)*k]
 }
 const strip=(t0,t1,a,b,lift,col,steps=18)=>{
    const sample=(s,t)=>[t0+(t1-t0)*t,a+(b-a)*s]
    skin(m,steps,42,(s,t)=>sleeve(...sample(s,t),lift),(s,t,p)=>[0,p[1],p[2]],col,[.45*(b-a)/TAU,.503])
 }
 strip(0,1,0,TAU,0,onyx,21)
 let mid=side>0?1.31:1.834
 strip(.107,.923,mid-.53,mid+.53,2.32,royal,7)
 strip(.115,.915,mid-.21,mid+.21,3.02,blue,6)
 for(let a of [mid-.564,mid+.564]){
  cord(m,seg(42,t=>sleeve(t*.697+.14,a,2.79)),1.21,grey)
 }
 if(!upper){
  for(let i of [-1,1])dashed(m,18,t=>sleeve(.41+t*.307,mid+i*.248,2.87),grey,1.)
  strip(.627,.696,0,TAU,1.94,blue,28)
  strip(.707,.725,0,TAU,1.83,grey,28)
  for(let i=0;i<5;i++)strip(.802+i*.012,.809+i*.012,0,TAU,1.12+i*.05,i%2?royal:gun,26)
 }
 save(m,(upper?'Bicep':'Sleeve')+(side<0?'L':'R'),'Leather')
}
function suit(){
 let m=new Mesh(),pivot=[1.5,-36.5,73,0,0,0,1]
 const torso=[[-391,5,88,148],[-343,0,104,160],[-253,6,101,151],[-144,3,108,175],[-45,3,113,206],[-1,4,99,203],[42,0,82,140],[49,0,72,111],[91,0,67,82],[124,0,65,64]]
 skin(m,32,30,(u,v)=>{
  let [z,x,w,h]=spline(torso,v)
  return [x+w*cos(TAU*u),h*signpow(sin(TAU*u),.798),z]
 },(u,v,p)=>[p[0],p[1],0],onyx)
 for(let side of [-1,1]){
   egg(m,[140,side*99,-355],[263,79,86],onyx)
   let belt=t=>spline([[-34,84,49],[59,117,36],[101,110,-62],[115,77,-135],[116,47,-212],[107,8,-285]],t)
   let strap=(u,v,offset=0)=>{
     let [x,y,z]=belt(v)
     return [x+4*cos(PI*(u-.5))+(v>.21?4.:1.)+offset,side*(y+52*(u-.5)),z+10*max(0.,1.-5.*v)]
   }
   skin(m,6,27,strap,(u,v)=>[1,0,1-v],royal)
   for(let a of [.092,.908])cord(m,seg(27,t=>strap(a,t,1)),.94,a>.5?grey:aqua)
   for(let k=0;k<4;k++)cord(m,seg(8,t=>strap(.21+t*.58,.426+k*.017,1.5)),1.51,k==0?blue:ice)
 }
 save(m,'Suit','Leather',pivot)
}
function helmet(){
 let m=new Mesh(),glass=new Mesh(),pivot=[5.3,-36.5,97.6,0,0,0,1]
 let profile=[[-139,18,76,67],[-130,24,121,90],[-122,22,139,106],[-87,13,147,110],[-39,5,143,116],[4,1,141,116],[41,-3,139,114],[76,-12,128,102],[112,-18,91,77],[131,-20,40,39],[135,-19,.1,.1]]
 function shell(u,v,lift=0){
   let [z,c,x,y]=spline(profile,v)
   return [c+(x+lift)*cos(u),(y+lift)*sin(u),z]
 }
 const radial=(s,t,p)=>[p[0],p[1],p[2]]
 skin(m,56,35,(s,t)=>shell(TAU*s,t),radial,ice)
 const band=(low,high,col,r=1.5,lo=-PI,hi=PI,mesh=m)=>{
    const run=(s,t)=>{
      let angle=lo+(hi-lo)*s,a=typeof low==='function'?low(angle):low,b=typeof high==='function'?high(angle):high
      return shell(angle,a+(b-a)*t,r)
    }
    skin(mesh,46,9,run,radial,col)
 }
 band(.02,.15,black)
 band(.162,x=>.21+.127*sin(x)**4,blue)
 band(x=>.202+.13*sin(x)**4,x=>.223+.13*sin(x)**4,aqua,2.11)
 band(x=>.597+.017*sin(3*x),x=>.74+.079*sin(2*x)**2,royal,1.4)
 band(x=>.665+.046*sin(2*x)**2,x=>.732+.079*sin(2*x)**2,blue,2.72)
 // Visor seal, bronze-blue shield and anti-glare tearoff.
 const edge=x=>.343+.102*abs(sin(x))**5
 band(x=>edge(x)-.031,.635,black,3.2,-1.58,1.58)
 band(edge,.608,[9,29,54],5.2,-1.454,1.454,glass)
 band(.58,.608,[4,14,32],6.3,-1.454,1.454,glass)
 band(.588,.596,aqua,7.42,-1.24,1.24,glass)
 band(.616,.658,ice,5.14,-1.4,1.4)
 band(.634,.652,blue,5.68,-1.38,1.38)
 for(let side of [-1,1]){
   for(let [sz,depth,col] of [[24,120,black],[18,126,gun],[12,129,grey],[7,131,black]])egg(glass,[12,side*depth,5],[sz,5,sz],col)
   for(let k=0;k<3;k++)cord(m,seg(9,t=>shell(side*(.211+t*.219),.257+k*.023,2.9)),2.36,black)
   for(let k=0;k<2;k++)cord(m,seg(9,t=>shell(side*(.156+k*.067),.714+.172*t,2.53)),2.67,black)
 }
 save(m,'Helmet','CabinMetal',pivot);save(glass,'Helmet','CabinChrome',pivot)
}
for(let side of [-1,1]){glove(side);arm(side,false);arm(side,true)}
suit();helmet()
commit()
fs.writeFileSync(db,rows.join('\n')+'\n')
console.log(keys.join(' '));console.log(triangles)

