// Lateral arm growth towards the water. The middle boughs carry more weight,
// the upper boughs split into shorter, tighter clusters under the wind.
const {Mesh,plus,minus,mul,mix,cross,norm,instance,TAU,clamp,unit}=require('./Geometry.cjs')
const {cos,sin,PI,max,abs}=Math
let seed=15427
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const span=(a,b)=>a+(b-a)*random()
const displace=(q,u,v)=>plus(q,[span(-u,u),span(-u,u),span(-v,v)])
const endOf=(p,az,len,h)=>plus(p,[cos(az)*len,sin(az)*len,h])
function grow(index){
 let bark=new Mesh(),needles=new Mesh()
 let bend=index==1?2.88:1.342
 let trunk=[]
 let phase=span(-PI,PI)
 let count=index==1?11:9
 for(let j=0;j<=16;j++){
    let t=j/16
    trunk.push([sin(t*6.)*.244+cos(t*15.)*.068+t*.423,-bend*t*t-.152*cos(t*8.+phase),t*8.895-.836])
 }
 const barkPaint=[191,168,136],tip=[143,128,90]
 const foot=trunk[1];
 bark.pipe([plus(foot,[-.217,.161,-4.24]),plus(foot,[.029,.035,-1.88]),trunk[0],foot],[.773,.641,.540,.484],13,barkPaint)
 for(let i=0;i<7;i++){let a=i*2.37;let top=trunk[2],elbow=endOf(foot,a,.369,-.386),bottom=endOf(foot,a,.68,-2.41); bark.pipe([top,elbow,bottom],[.152,.18,.104],5,tip)}
 bark.pipe(trunk,trunk.map((_,j)=>.305*(1.-j/17.)**.747+.043+(j<4?.052*(4-j):0.)),13,barkPaint)
 // Short scars where branches have broken off lower down.
 for(let j=4;j<10;j++){
    let p=trunk[j],q=endOf(p,j*2.626,.269+.15*random(),.126)
    bark.tube(p,q,.083,.039,tip,6)
 }
 function twig(p,dir,hue,len,lean,hand){
   let front=norm(unit(dir,lean)),axis=norm(cross(front,unit(dir+PI*.5,.7)))
   let across=norm(cross(front,axis))
   let spin=span(-1.54,1.54)
   across=plus(mul(across,cos(spin)),mul(axis,sin(spin)))
   let normal=norm(plus(mul(front,.56),[0,0,1.]))
   const size=len*span(.414,.604)
   let mid=mul(front,len)
   needles.grid(1,1,(u,v)=>{
      let a=plus(p,plus(mul(mid,v),mul(across,(u-.5)*size*hand)))
      return needles.v(a,normal,[.026+u*.196,.449-v*.412],[hue,hue*.91,hue*.674])
   })
 }
 function crown(p,a,t,h){
   const apex=endOf(p,a,.44*t,h*.649)
   bark.tube(p,apex,.023*t,.008*t,tip,4)
   for(let j=0;j<8;j++){
      let phi=j*2.406+span(-.33,.39)
      let ray=(j<5?.742:.534)*t
      let q=displace(endOf(apex,phi,ray,span(-.09,.49)*t+(j<5?0:.293)),.149,.078)
      bark.tube(apex,q,.013*t,.004*t,tip,3)
      let hue=span(142,244)
      for(let k=0;k<6;k++){
        let v=span(.225,1.061)
        let origin=mix(apex,q,v)
        twig(origin,phi+span(-1.77,1.77),hue,span(.477,.84)*t,span(-.32,1.51),k%2?-1:1)
      }
   }
 }
 // Old coastal pines form a high broad crown, with broad gaps beneath.
 if(index===3){
   bark=new Mesh();needles=new Mesh()
   const path=[[0,0,-1.34],[.13,.071,.74],[.055,-.09,1.29],[.037,-.396,2.51],[.074,-.716,2.94],[.32,-1.373,3.41],[.48,-1.856,4.244],[.174,-2.34,4.899],[.17,-2.73,5.31],[-.09,-3.84,6.37],[-.56,-4.64,7.16],[-.744,-5.73,7.633]]
   bark.pipe(path,[.467,.376,.343,.299,.274,.247,.205,.181,.151,.124,.096,.044],14,barkPaint)
   for(let j=2;j<10;j++){
      let a=span(-PI,PI)
      let p=path[j],q=endOf(p,a,span(.21,.38),span(.089,.31))
      bark.tube(p,q,.118-j*.006,.053,tip,7)
   }
   const limb=(root,knee,elbow,end,width,density,depth)=>{
      let p=path[root]
      let chain=[],sizes=[]
      for(let j=0;j<=15;j++){
        let v=j/15,b=sin(v*PI)
        let at=mix(mix(mix(p,knee,v),mix(knee,elbow,v),v),mix(mix(knee,elbow,v),mix(elbow,end,v),v),v)
        chain.push(displace(at,.17*b,.138*b));sizes.push(.014+width*.786*(1.-v)**1.23)
      }
      bark.pipe(chain,sizes,10,barkPaint)
      for(let j=0;j<density;j++){
        let i=Math.round(7+j*8/density),origin=chain[i]
        let angle=Math.atan2(end[1]-origin[1],end[0]-origin[0])+(j%2?1:-1)*span(.792,1.462)
        let n=span(.866,1.76)*depth
        let high=Math.max(6.07+span(-.52,.52),origin[2]+.037)
        let point=endOf(origin,angle,n,high-origin[2])
        let fork=displace(mix(origin,point,.491),.32,.165)
        bark.pipe([origin,fork,point],[.066,.046,.019],6,barkPaint)
        for(let t=-1;t<=1;t++){
           let a=angle+t*span(.61,1.05)
           let mid=t==0?point:mix(fork,point,.253)
           let bough=endOf(mid,a,span(.361,.819),span(.17,.667))
           bark.tube(mid,bough,.025,.011,tip,4)
           crown(bough,a,span(.282,.54),span(.445,.83))
        }
      }
      crown(end,-1.99,.651,.738)
      if(root===8){
       // Secondary asymmetric fans cover the old wood, with the denser
       // tips bending down under their own weight.
       for(let k=3;k<=15;k++){
          let q=chain[k],side=k%2?1:-1
          const phi=-.69+side*span(.971,1.781)
          const fork=endOf(q,phi,span(.342,.684),span(-.163,.138))
          bark.tube(q,fork,.033,.013,barkPaint,6)
          for(let j=0;j<3;j++){
             let a=phi+span(-1.43,1.42)
             let tip=endOf(fork,a,span(.157,.697),span(-.312,.198))
             bark.tube(fork,tip,.014,.003,barkPaint,4)
             crown(tip,a,span(.372,.681),span(.18,.473))
          }
       }
      }
   }
   limb(6,[-.095,-5.48,6.35],[-2.17,-6.61,5.01],[-3.78,-9.14,6.54],.161,8,.927)
   limb(7,[1.59,-4.27,5.94],[1.27,-7.86,6.565],[-.33,-9.969,6.415],.146,7,.784)
   limb(8,[3.5,-3.91,5.77],[4.846,-8.79,6.725],[7.43,-10.273,7.531],.151,10,.967)
   limb(10,[1.91,-5.48,7.778],[4.917,-8.74,7.41],[4.761,-10.925,7.397],.132,7,.893)
   limb(7,[-2.71,-2.57,5.831],[-4.62,-4.26,6.752],[-7.179,-7.33,6.64],.137,8,1.113)
   limb(7,[-4.31,-4.9,5.645],[-4.835,-7.361,5.121],[-8.091,-9.623,5.72],.139,6,.842)
   limb(11,[-1.469,-6.13,8.106],[-1.74,-7.604,8.684],[-2.228,-8.433,8.882],.058,4,.663)
   return {bark,needles}
 }
 for(let i=0;i<count;i++){
    let f=i/(count-1),a=2.395*i+phase,sz=span(.86,1.17)
    let p=trunk[8+Math.floor(f*7)],reach=(4.076-f*f*2.836)*sz
    let q=endOf(p,a,reach,(3.47-2.47*f)*span(.79,1.04)),bend=endOf(mix(p,q,.48),a+.581,.166,-.396)
    let spine=[]
    for(let j=0;j<=7;j++){
       let t=j/7,w=sin(PI*t)
       spine.push(displace(mix(mix(p,bend,t),mix(bend,q,t),t),.154*w,.089*w))
    }
    bark.pipe(spine,spine.map((_,i)=>(.137-.016*i)*sz*(1.-.42*f)),8,barkPaint)
    for(let j=0;j<4;j++){
       const stem=spine[3+j]
       const az=a+(j%2?-1:1)*span(.69,1.38)
       let tipPoint=displace(endOf(stem,az,span(.963,1.796)*(1.-.28*f),span(.74,1.55)),.151,.125)
       const fork=displace(mix(stem,tipPoint,.48),.228,.1)
       bark.pipe([stem,fork,tipPoint],[.069,.046,.023],5,barkPaint)
       for(let k=0;k<3;k++){
          let phi=az+span(-1.464,1.656),sprig=displace(endOf(tipPoint,phi,span(.222,.898),span(.027,.61)),.094,.115)
          bark.tube(tipPoint,sprig,.026,.011,tip,4)
          crown(sprig,phi,span(.734,1.142),span(.673,1.044))
       }
    }
    crown(q,a,1.,1.)
    crown(plus(q,[.31,-.224,.34]),a+.31,1.07,.89)
 }
 return {bark,needles}
}
module.exports=function(art){
 let groups=[[],[],[]]
 function tree(n,s,l,h,rot,width,height){
     groups[n-1].push(instance(s,l,h,rot,[width*span(.877,1.133),width,height]))
 }
 // Set the first crowns over the lane, above camera height. Their branch
 // silhouettes cast broken shadows and appear in the Chiron's roof.
 tree(1,6.486,11.764,1.314,-.436,1.037,.954)
 tree(2,17.31,13.892,-.543,.112,.736,.795)
 tree(1,21.47,11.429,.983,-1.177,.786,.684)
 tree(2,34.347,10.234,1.143,.002,1.19,1.106)
 tree(1,42.23,11.447,2.891,-.49,.953,.872)
 tree(2,89.74,-12.497,-3.74,2.784,.953,.857)
 tree(2,63.79,12.611,2.362,.63,1.062,1.07)
 tree(1,39.72,15.81,.56,-.24,.76,.932)
 tree(2,54.97,10.328,.748,-.71,1.08,.815)
 tree(1,71.7,10.017,1.487,.28,.949,1.094)
 tree(1,-2.61,10.816,.337,.484,1.572,1.008)
 tree(2,-16.23,10.39,.926,-.51,1.22,1.07)
 tree(1,-7.74,-11.315,-.706,3.844,1.458,1.046)
 // A low umbrella pine rooted below the parapet casts distinct twigs on the approach.
 random()
 groups[1].push(instance(6.212,-13.278,-1.924,2.95,[.487,.693,.759]))
 for(let s=95;s<1510;s+=span(25,52)){
   if(s>1375&&s<1503)continue
   let side=random()<.274?-1:1
   tree(random()<.5?1:2,s,side*span(10.089,12.76),side>0?span(.33,3.58):-1.1,(side<0?PI:0)+span(-.95,1.03),span(.737,1.19),span(.749,1.27))
 }
 // The roots sit outside the contact strip. Over-road limbs clear the chase camera.
 tree(2,54.373,-12.916,-4.619,3.414,.494,.439)
 tree(1,75.13,-13.541,-4.577,2.73,.761,.638)
 tree(2,99.58,-12.44,-2.754,3.06,.843,1.034)
 groups[2].push(instance(8.853,10.804,-.374,-.325,[.842,.816,1.042]))
 // Prevailing wind bends a second tree in from the seaward bank.
 groups[2].push(instance(.484,-10.574,-.764,3.276,[.743,.826,1.137]))
 groups.forEach((trees,i)=>{
   let {bark,needles}=grow(i+1)
   art('Trunk'+(i+1),trees,24500,true,'PineBark',bark)
   art('Crown'+(i+1),trees,24500,true,'Pine',needles)
   console.log('Pine',i+1,trees.length,'trunk',bark.idx.length/3,'foliage',needles.idx.length/3)
 })
}

