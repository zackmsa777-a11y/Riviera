// Compose the limestone headland from individual scans and fractured talus.
// Every wall transform is fitted to the actual ribbon to keep it out of the lane.
const {Mesh,place,derive,instance,prodFile,mix,clamp,yaw,mul,minus,plus,cross,norm,fs,TAU,dot}=require('./Geometry.cjs')
const {sin,cos,abs,PI,max,min,pow,sqrt,round}=Math
let rng=91888121
function r(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
const rand=(a,b)=>a+(b-a)*r()
function qmul([x,y,z,w],[i,j,k,g]){
 return [x*g+w*i+y*k-z*j,y*g+w*j+z*i-x*k,z*g+w*k+x*j-y*i,w*g-x*i-y*j-z*k]
}
function qRot(x,y,z){
 return qmul(qmul([0,0,sin(z/2),cos(z/2)],[0,sin(y/2),0,cos(y/2)]),[sin(x/2),0,0,cos(x/2)])
}
function qApply([x,y,z,w],p){
 let q=[x,y,z],a=cross(q,p)
 return plus(p,plus(mul(a,2*w),mul(cross(q,a),2)))
}
function root(s,l,h,v,rot=0,tilt=0,roll=0){
 return [...mul(place(s,l,h),100),...qRot(roll,tilt,yaw(s)+rot),...v,1]
}
const points={}
function solid(k){
 if(points[k])return points[k]
 let f=fs.readFileSync(prodFile('Detail_'+k+'.rvm')),n=f.readUInt32LE(0),a=[]
 for(let i=0;i<n;i+=2)a.push([0,1,2].map(j=>f.readFloatLE(8+36*i+4*j)*.01))
 return points[k]=a
}
function fit(k,s,z,scale,rot,tilt,roll,minimum){
 const q=qRot(roll,tilt,PI+rot)
 let margin=Infinity
 for(let p of solid(k)){
   let [x,y,h]=qApply(q,p.map((v,j)=>v*scale[j]))
   if(z+h<-.18)continue
   // The outer edge follows a different arc length in a hairpin.
   const ds=x/(1.-9.*(yaw(s+.5)-yaw(s-.5)))
   let delta=minus(place(s+ds),place(s))
   let gap=y-delta[1]*cos(yaw(s))+delta[0]*sin(yaw(s))
   margin=min(margin,gap)
 }
 return root(s,minimum-margin,z,scale,PI+rot,tilt,roll)
}
module.exports=function({art,herbs,flowers,rye,blocks,facets,tree,stands}){
 let bank={Slabs:[],Shale:[],Lime:[],Shingle:[]}
 const wall=(name,s,z,scale,angle,pitch,throwback,inner)=>bank[name].push(fit(name,s,z,scale,angle,pitch,throwback,inner))
 // Fit larger strata high up and behind the smaller spalls.
 for(let i=facets.length-1;i>=0;i--){
   let [s]=derive(facets[i])
   if(s<110||s>1516)facets.splice(i,1)
 }
 for(let s of [-75,-48,-19,12,52,86]){
    facets.push(fit('Scarp',s,-.55,[rand(.83,1.06),rand(.7,.94),rand(.73,1.06)],rand(-.07,.12),rand(-.13,.13),rand(.07,.26),rand(12.4,14.7)))
 }
 for(let s=-82;s<115;s+=rand(11,25)){
    let h=rand(.67,1.09)
    wall('Slabs',s,rand(-1.,.18),[rand(.76,1.22),rand(.54,.93),h],rand(-.33,.23),rand(-.21,.24),rand(-.037,.36),rand(8.68,10.72))
 }
 for(let s of [167,237,374,496,568,677,821,952,996,1039,1244,1321,1354,1504]){
    wall('Slabs',s,-.11,[rand(.69,1.28),rand(.51,.83),rand(.69,1.14)],rand(-.23,.18),rand(-.18,.18),rand(.04,.25),rand(9.21,10.87))
 }
 const near=(k,s,size,lean,tilt,z,gap,angle=0)=>wall(k,s,z,[size*rand(.776,1.31),size*rand(.86,1.01),size*rand(.94,1.43)],angle,tilt,lean,gap)
 near('Lime',-8.1,1.31,.12,-.28,-.16,8.73)
 near('Shale',-3.9,1.26,.23,.1,-.61,8.38,.24)
 near('Lime',1.01,1.55,.37,.164,-.23,8.39,.18)
 near('Shale',5.47,.948,.11,-.082,-.27,8.47,-.33)
 near('Lime',9.04,1.268,.225,-.17,-.143,8.67,.879)
 near('Shale',13.66,1.282,.56,.182,-.147,8.464,.68)
 near('Lime',18.824,1.167,.295,-.249,-.179,8.651,-.421)
 near('Shale',22.7,.886,.01,-.16,-.37,8.88,-.23)
 near('Lime',27.47,1.15,.281,.433,.02,8.41,-.29)
 for(let s=-86;s<119;s+=rand(2.74,6.89)){
    if(s>-10&&s<29)continue
    near(r()<.6?'Lime':'Shale',s,rand(.65,1.76),rand(-.117,.34),rand(-.33,.28),rand(-.43,.46),rand(8.36,9.76),rand(-.46,.46))
 }
 // Break up the base into overlapping gravel fans and growing pockets.
 for(let j=blocks.length-1;j>=0;j--){
   let [s,l,h]=derive(blocks[j])
   if((s<100||s>1516)&&l>0)blocks.splice(j,1)
 }
 for(let s=-89;s<102;s+=rand(2.2,6.34)){
   let scale=rand(.71,1.32)
   bank.Shingle.push(root(s,8.69+rand(-.165,.284),-.071,[scale,.554,scale*.876],rand(-.28,.38),rand(-.026,.041),rand(.092,.163)))
   const n=rand(2,9),height=rand(.33,1.68)
   for(let i=0;i<n;i++){
     let size=(.11+height*pow(r(),2.4))*rand(.63,1.41)
     let at=s+rand(-1.91,1.66)
     blocks.push(root(at,rand(8.04,8.87)+size*.676,rand(-.24,-.127)*size,[size*1.08,size*.82,size*rand(.556,1.61)],rand(-PI,PI),rand(-.28,.32),rand(-.23,.49)))
   }
   if(r()<.32)continue
   for(let i=0;i<rand(1.5,4.55);i++){
      let a=s+rand(-1.72,1.645),k=rand(.595,1.724),g=rand(7.64,8.33)
      herbs.push(root(a,g,-.025,[k*1.6,k*1.53,k*3.61],rand(-PI,PI)))
      for(let j=0;j<9;j++)rye.push(root(a+rand(-1.27,1.62),g+rand(-.07,.33),.009,[k,k*1.3,k*rand(1.42,2.72)],rand(-PI,PI)))
      if(r()>.52)for(let j=0;j<4;j++)flowers.push(root(a+rand(-.598,.719),g+rand(-.26,.237),.026,[k,k,k*rand(1.7,3.54)],rand(-PI,PI)))
   }
 }
 const base=place(0,0,0)
 let fill=new Mesh()
 fill.grid(12,448,(u,v,i,j)=>{
    const s=222*v-97,d=.17*sin(s*.728)+.117*cos(s*1.349)+.077*sin(s*2.221)
    const l=7.59+.13*d+4.94*u+u*d
    let h=-.036+u*.19+u*u*3.468+d*pow(u,.86)+rand(-.26,.28)*u+.119*sin(s*1.078)*u
    let p=minus(place(s,l,h),base),n=norm([sin(yaw(s))*u*1.74,-cos(yaw(s))*u*1.74,1.])
    return fill.v(p,n,[s*.269,u*1.769])
 })
 art('Talus',[instance(0.,0.,0.)],30500,true,'Talus',fill)
 for(let [id,rows] of Object.entries(bank))art(id,rows,id==='Shingle'?7070:id==='Slabs'?21200:14500,id!=='Shingle')
}

