// Reprofile the production body around its wheel openings. Coordinate system
// +X forward, +Y right, +Z up. Keep the physical hubs and tire dimensions.
const {Mesh,plus,minus,mix,mul,norm,dot,cross,model,declare,commit,clamp,TAU}=require('./Geometry.cjs')
const {min,max,sin,cos,abs,sign,PI}=Math
const smooth=(a,b,d)=>{let u=clamp((d-a)/(b-a));return u*u*(3-2*u)}
const black=[9,11,14], charcoal=[23,26,32], graphite=[53,58,63], smoke=[77,85,96], chrome=[189,181,177],silver=[133,135,132]
module.exports=function({shell,metal,carbon,led,glass,vent,noseEmblem,soften,ring,slope}){
 const panels=new Mesh().load('Shell_paint'),liner=new Mesh().load('Shell_black')
 const deck=new Mesh().load('Shell_Deck'),badge=new Mesh().load('Shell_Badge')
 const license=new Mesh().load('Shell_license')
 const service=new Mesh().load('Outer_BlackSatin')
 const front=new Mesh().load('Shell_coach'),chromeSide=new Mesh().load('Outer_chrome')
 const mirror=new Mesh().load('Shell_doorMirror')
 const behind=new Mesh()
 for(let m of [panels,liner,carbon]){
  for(let v of m.data){
    const [x,y,z]=v
    if(x> -1.638||z>.472||abs(y)<.473)continue
    const haunch=smooth(.487,.811,abs(y))*smooth(1.641,1.797,-x)
    const rise=(m===carbon?.109:m===liner?.138:.168)*haunch*clamp((.46-z)/.316)
    v[2]+=rise
    v[0]+=.062*haunch*smooth(.487,.22,z)
    if(m===carbon)v[1]*=1.-.031*haunch
  }
 }
 for(let m of [front,panels,chromeSide,mirror,liner,shell,metal,glass,service])for(let v of m.data){
   let [x,y,z]=v
   if(abs(y)>.907&&z>.782&&z<.968&&x>.285&&x<.883){
     const amount=smooth(.902,.983,abs(y))
     v[2]+=(.016+(z-.877)*.215)*amount
     v[1]+=.025*sign(y)*amount
   }
 }
 // A scalloped lip, upper shelf and vertical separators under the EB badge.
 const diff=(u,v)=>{
    const a=abs(u)
    return [-2.214+.221*a*a+.005*v,u*.794,.216+.047*pow2(a)-.015*pow2(sin(PI*a))+.124*v]
 }
 function pow2(a){return a*a}
 // The exhaust surround occupies the middle third. Shape each end around a rear tire.
 for(let side of [-1,1]){
  const p=(a,v)=>diff(side*(.316+.684*a),v)
  carbon.grid(31,6,(u,v)=>{
    let a=p(u,v);a[0]+=.029*(.5+.5*cos(2*PI*v))
    let n=norm([ -1.,side*u*.348,.42-v*.7 ])
    return carbon.v(a,n,[u*1.9,v],graphite)
  })
  let locations=Array.from({length:32},(_,i)=>p(i/31,.019))
  carbon.pipe(locations,locations.map(()=>.009),8,[33,35,40])
 }
 // Dress the rear window surround and set the cast plenum assemblies down inside the recesses.
 for(let m of [deck,badge,shell,metal])for(let v of m.data){
    let [x,y,z]=v
    if(x<-.915&&x>-1.58&&z>.77&&abs(y)<.445){
       v[2]-=.026+.038*clamp((x+1.58)/.554)
       if(m===deck||m===badge)v[2]-=.015
       if(m===metal||m===shell){
         const r=m===metal?.654:.734
         for(let j=8;j<=10;j++)v[j]*=r
       }
    }
 }
 for(let v of glass.data){
   if(v[0]<-.945)v[2]-=.008
 }
 for(let s of [-1,1]){
   const outline=soften([[1.069,.055],[1.016,.122],[1.04,.347],[1.134,.398],[1.49,.405],[1.606,.368],[1.623,.085],[1.58,.044]],.266,8)
   const lid=(factor,h)=>p=>{
      let [a,b]=mix([1.316,.23],p,factor)
      return [-a,s*b,slope(a)+h-.049*(b-.079)]
   }
   ring(carbon,outline,lid(1.,-.154),lid(1.,.005),charcoal,s<0)
   ring(carbon,outline,lid(1.,.005),lid(.979,.011),graphite,s>0)
   ring(shell,outline,lid(.979,.011),lid(.97,-.014),charcoal,s>0)
   // Visible heat sinks, cast spine, twin rails and the shadows behind them.
   let base=(x,y,h)=>[-x,s*y,slope(x)+h-.021*(y-.16)]
   for(let i=0;i<8;i++){
     const x=1.078+.0422*i
     const v=[-.016,0,-.031]
     for(let band of [[.045,.129],[.319,.393]]){
       const a=base(x,band[0],-.055),b=base(x+.011,band[1],-.068)
       carbon.grid(5,2,(u,w)=>{
         const p=plus(mix(a,b,u),mul(v,w))
         p[2]+=.009*sin(PI*u)
         return carbon.v(p,norm([-.73,s*.073,.62]),[u,w],charcoal)
       })
       const path=Array.from({length:7},(_,j)=>plus(mix(a,b,j/6),[0,0,.009*sin(PI*j/6)]))
       metal.pipe(path,path.map(()=>.0024),6,[105,109,116])
     }
   }
   const arch=soften([[1.083,.164],[1.071,.242],[1.126,.295],[1.393,.296],[1.447,.26],[1.446,.184],[1.385,.15],[1.135,.143]],.178,7)
   const cast=(fac,h)=>pt=>{let a=mix([1.26,.223],pt,fac);return base(a[0],a[1],h)}
   ring(shell,arch,cast(1.15,-.121),cast(1.12,-.056),graphite,s<0)
   ring(metal,arch,cast(1.12,-.056),cast(1.,-.046),smoke,s<0)
   ring(metal,arch,cast(1.,-.046),cast(.096,-.042),[109,118,129],s<0)
   for(let y of [.182,.197,.255,.27]){
     metal.tube(base(1.144,y,-.044),base(1.403,y,-.044),.0035,.0035,[168,173,183],7)
   }
   // Cast W16 legend between the protective longitudinal ribs. Each
   // stroked figure sits proud of the cover.
   const lettering=[
     [[0,0],[.008,.026],[.016,.008],[.024,.026],[.032,0]],
     [[.041,.006],[.048,0],[.048,.026]],[[.04,.026],[.055,.026]],
     [[.082,.004],[.077,0],[.066,.002],[.063,.012],[.063,.021],[.068,.026],[.078,.026],[.083,.021],[.083,.016],[.078,.012],[.064,.012]]]
   for(let line of lettering){
     const xyz=line.map(([x,y])=>base(1.208+x,.238-y,-.038))
     metal.pipe(xyz,xyz.map(()=>.00169),6,[192,199,205])
   }
   for(let x of [1.145,1.358,1.411])for(let y of [.166,.285]){
     const p=base(x,y,-.045)
     shell.tube(p,plus(p,[0,0,.0039]),.0056,.0049,black,8)
     metal.tube(plus(p,[0,0,.0039]),plus(p,[0,0,.0057]),.0039,.0038,silver,6)
   }
   const far=[-1.51,.372*s,.879],near=[-1.51,.071*s,.891]
   carbon.tube(far,near,.011,.011,graphite,9)
   for(let dy of [.146,.301]){
     const p=[base(1.442,dy,-.047),base(1.465,dy,-.048),base(1.485,dy,-.059),base(1.496,dy,-.073)]
     metal.pipe(p,p.map(()=>.0068),8,smoke)
   }
   for(let y of [.061,.382])for(let x of [1.143,1.332,1.523]){
       const top=lid(.997,.011)([x,y])
       metal.tube(top,plus(top,[0,0,.003]),.0051,.0046,silver,6)
   }
 }
 // Matte insets behind the grilles give natural depth at oblique viewpoints.
 for(let side of [-1,1]){
    behind.grid(14,11,(u,v)=>{
       const y=.487+u*.397
       return behind.v([-2.026+.391*(y-.487),side*y,.391+.366*v],norm([-1.,.32*side,0]),[u,v],black)
    })
 }
 // Return the lower rim of each aperture to the fender after exposing the tire.
 for(let v of vent.data)if(v[0]<-1.84){
   let q=smooth(.475,.875,abs(v[1]))*smooth(.507,.349,v[2])
   v[2]+=.061*q;v[0]+=.017*q
 }
 for(let side of [-1,1]){
   const patch=(u,v)=>{
      let y=.432+.501*u
      let x=-2.226+.324*u-.065*u*u+.112*pow4(u)
      let bottom=.304-.012*sin(PI*u)+.047*pow4(u)
      let top=.376+.013*u+.055*pow4(u)
      let z=bottom+(top-bottom)*v
      return [x+.053*pow2(2*v-1),y*side,z]
   }
   function pow4(x){return pow2(x*x)}
   panels.grid(36,11,(u,v)=>{
      const N=norm(cross(minus(patch(u+.001,v),patch(u-.001,v)),minus(patch(u,v+.001),patch(u,v-.001))))
      return panels.v(patch(u,v),mul(N,-side),[u,v])
   })
   for(let z of [0.,1.])panels.grid(36,3,(u,v)=>{
      const p=patch(u,z)
      p[0]+=.168*v;p[2]+=z?.014*v:.01*v
      return panels.v(p,norm([-.16,side*.178,z?1.:-1.]),[u,v])
   })
   // A rolled carbon trough connects the tips to the lower sill. Its four
   // inboard fins are swept in plan to direct the air away from the wheels.
   function apron(u,v){
      const y=.204+.623*u
      const st=smooth(.14,.824,u)
      const z=.194+.06*st-.011*u*u-.011*sin(PI*u)
      const x=-2.252+.207*u*u+.084*pow4(u)
      return [x+.022*sin(PI*v)+.032*v,side*y,z+(.323-z)*v]
   }
   const ribs=[.196,.43,.697,.887]
   carbon.grid(46,7,(u,v)=>carbon.v(apron(u,v),norm([-1.,side*.81*u,v-.39]),[u,v],charcoal))
   const fold=(u,v)=>{
     let p=apron(u,1)
     p[2]+=.025*v+.009*sin(PI*v)+.014*pow4(u)
     p[0]-=.021*sin(PI*v)
     return p
   }
   carbon.grid(46,7,(u,v)=>carbon.v(fold(u,v),norm([-1.,side*.83*u,.41-v*.89]),[u,v],graphite))
   for(let k=0;k<2;k++){
     const g=Array.from({length:51},(_,n)=>fold(n/50,k?.83:.06))
     const arr=g.map((x,i)=>.0021*(.12+.88*sin(PI*i/50)))
     carbon.pipe(g,arr,6,smoke)
   }
   const vals=Array.from({length:44},(_,i)=>apron(i/43,0))
   carbon.pipe(vals,vals.map((x,i)=>.0048+.002*sin(i*PI/43)),9,charcoal)
   for(let t of ribs){
     const a=apron(t,0),b=apron(t,.93)
     const point=(u,v,w)=>{
        let p=mix(a,b,v)
        p[0]+=-.041+.037*sin(v*PI)+.317*u+.027*pow2(1.-v)
        p[1]+=side*(.045*u+.0023*w)
        p[2]-=.032*(1.-v)+.069*u*(1.-v)-.019*u*v
        return p
     }
     for(let w of [-1,1])carbon.grid(7,5,(u,v)=>carbon.v(point(u,v,w),norm([-.13,w*side,-.17]),[u,v],charcoal))
     const contour=Array.from({length:9},(_,i)=>point(0,i/8,0))
     carbon.pipe(contour,contour.map(()=>.0047),7,graphite)
   }
   // An inset side vane curves into each corner of the bumper.
   let swage=(u,v)=>{
      let y=.494+.372*u
      let x=-2.197+.179*u+.026*pow2(u)
      let z=.351-.017*sin(PI*u)+.029*pow4(u)
      return [x+.021*pow2(v-.5),side*y,z+.016*v]
   }
   carbon.grid(31,4,(u,v)=>carbon.v(swage(u,v),norm([-1.,u*.81*side,(.5-v)*2.]),[u,v],smoke))
   const glint=Array.from({length:34},(_,i)=>swage(i/33,.95))
   shell.pipe(glint,glint.map((x,i)=>.0038*(.66+.34*sin(i*PI/33))),6,[36,39,41])
 }
 // Thin trim and rivets on an actual radiused license recess.
 for(let v of license.data){ v[1]*=1.037;v[2]=.484+(v[2]-.484)*1.021;v[0]-=.0089}
 const tag=soften([[-.272,-.057],[-.273,.057],[.273,.057],[.272,-.057]],.122,5)
 const bezel=(f,x)=>p=>[x+.059*p[1],p[0]*f,.484+p[1]*f]
 ring(shell,tag,bezel(1.031,-2.182),bezel(1.02,-2.212),charcoal)
 ring(shell,tag,bezel(1.02,-2.212),bezel(.993,-2.214),graphite)
 ring(shell,tag,bezel(.993,-2.214),bezel(.991,-2.2),black)
 for(let s of [-1,1])for(let z of [.447,.522]){
  metal.tube([-2.211,.253*s,z],[-2.213,.253*s,z],.0043,.0035,smoke,6)
 }
 for(let id=0;id<behind.idx.length;id+=3){
   const f=behind.idx.slice(id,id+3).map(i=>{let a=behind.data[i];return shell.v(a.slice(0,3),a.slice(3,6),a.slice(6,8),a.slice(8))})
   shell.tri(...f)
 }
 require('./Detail.cjs')({panels,front,liner,shell,metal,carbon,vent,license,deck,badge,chromeSide,mirror,service,glass})
 require('./BodyFinish.cjs')({panels,front,liner,shell,metal,carbon,vent,led,soften,ring})
 Object.entries({Shell_paint:panels,Shell_black:liner,Shell_Deck:deck,Shell_Badge:badge,Shell_license:license,Shell_coach:front,Outer_chrome:chromeSide,Shell_doorMirror:mirror,Outer_BlackSatin:service}).forEach(([k,m])=>m.save(k))
}

