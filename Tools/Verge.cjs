// Small woody Mediterranean plants with rolled leaves and compact flower heads.
const {Mesh,plus,minus,mul,mix,cross,norm,instance,TAU,unit}=require('./Geometry.cjs')
const {sin,cos,PI}=Math
let key=74513
const rand=(a,b)=>{key=(Math.imul(key,1664525)+1013904223)>>>0;return a+(b-a)*(key/4294967296)}
function foliage(seed){
 const bush=new Mesh()
 const straw=seed===1
 const tint=(colour,h=1)=>colour.map(x=>Math.min(255,Math.round(x*h)))
 function leaf(p,angle,rise,col,size,width=.031){
    let a=[cos(angle),sin(angle),rise]
    let spine=mul(a,size),n=norm([-.377*cos(angle),-.377*sin(angle),.89])
    let u=mul([-sin(angle),cos(angle),0],width)
    let mid=plus(plus(p,mul(spine,.461)),[0,0,size*.127])
    const i=bush.v(p,n,[0,0],tint(col,.63))
    bush.v(minus(mid,u),norm(plus(n,mul(u,-13.))),[0,.4],tint(col,.861))
    bush.v(plus(mid,u),norm(plus(n,mul(u,13.))),[1,.4],col)
    bush.v(plus(p,spine),n,[.5,1],tint(col,1.168))
    bush.tri(i,i+1,i+2);bush.tri(i+1,i+2,i+3)
 }
 const count=[29,46,21][seed]
 for(let k=0;k<count;k++){
   const a=k*2.399963+rand(-.187,.187)
   let d=Math.sqrt(k/count)
   const height=rand(.46,.743)*(1.-.615*d*d)
   const ray=rand(.295,.454)*d
   let base=[.147*cos(a)*d,.147*sin(a)*d,-.096]
   let top=[ray*cos(a),ray*sin(a),height]
   let pocket=plus(mix(base,top,rand(.36,.593)),[-.036*cos(a),.046*sin(a),.071])
   const green=seed===2?[68,85,36]:[83,92,46]
   const color=tint(mix(green,straw?[197,159,97]:[149,144,61],rand(0,.9)),rand(.672,1.138))
   bush.pipe([base,pocket,top],straw?[.004,.0034,.0014]:[.0093,.006,.0022],3,tint(color,.654))
   let n=straw?5:11
   for(let j=0;j<n;j++){
      let f=(j+rand(.21,.927))/n
      let angle=a+rand(-.912,.912)+(j%2?-1.:1.)*1.068
      let p=f<.35?mix(base,pocket,.417+1.666*f):mix(pocket,top,(f-.35)*1.538)
      leaf(p,angle,rand(.139,1.09),tint(color,rand(.76,1.21)),rand(.043,.147),straw?.0076:rand(.012,.032))
   }
   if(seed===1&&rand(0,1)>.475){
      const glume=tint([207,171,94],rand(.79,1.163))
      for(let j=0;j<6;j++){
        let p=plus(mix(pocket,top,.894+j*.041),[0,0,j*.006])
        leaf(p,a+j*2.39,2.796,glume,.014,.0049)
      }
   }else if(seed===2&&rand(0,1)>.335){
      const bud=plus(top,[0,0,.006])
      for(let j=0;j<7;j++){
        let angle=a+TAU*j/7.
        leaf(bud,angle,rand(.11,.414),tint([255,193,34],rand(.87,1.116)),rand(.036,.055),.021)
      }
      bush.tube(top,plus(bud,[0,0,.009]),.01,.006,[124,79,13],4)
   }
 }
 return bush
}
module.exports=art=>{
 const row=[[],[],[]]
 const set=(k,s,l,z,scale,stretch=1.)=>row[k].push(instance(s,l,z,rand(0,TAU),[scale*rand(.874,1.206),scale,scale*stretch]))
 for(let s=-51.;s<146.;s+=rand(1.23,3.348)){
    let main=rand(0,1)<.437?1:0
    let size=rand(.517,1.288)
    set(main,s,8.184+size*.19,-.026,size,rand(.615,1.169))
    for(let j=0;j<rand(1.14,3.1);j++){
        let which=rand(0,1)<.481?2:1
        set(which,s+rand(-.681,.651),rand(7.973,8.191),-.014,rand(.317,.803),rand(.731,1.21))
    }
 }
 for(let s=6.47;s<98;s+=rand(2.67,6.68)){
    if(s>6&&s<17.)continue
    set(0,s,-8.831,-.22,rand(1.16,1.83),rand(.614,1.12))
    set(1,s+.631,-8.773,-.27,rand(.913,1.764))
 }
 // A few colonies of coastal daisies either side of the loose scree.
 for(let s of [7.068,9.956,11.642,15.746,18.263,23.845,29.15,39.66,46.772,51.673,57.172,82.154]){
   for(let j=0;j<4;j++)set(2,s+rand(-.642,.561),rand(7.937,8.202),-.025,rand(.593,1.081),rand(.871,1.24))
 }
 // Open pockets in the hedge for limestone, gravel and isolated plants.
 for(let plants of row)for(let i=plants.length-1;i>=0;i--){
    let p=plants[i],s=p[0]*.01
    if(p[1]>0.&&s>-2.&&s<38.){
       let cluster=.37*sin(s*.941)+.41*sin(s*1.813)+.23*cos(s*3.729)
       if(cluster<-.234||cluster<.037&&i%3){plants.splice(i,1);continue}
       let k=.586+.481*cluster
       p[9]*=k;p[7]*=.873;p[8]*=.924
    }
 }
 const meshes=[0,1,2].map(foliage)
 for(let s of [7.87,9.65,12.82,13.74,14.17,19.84,27.24,48.8]){
    set(2,s,8.064,-.043,1.114,.897)
    set(2,s+.284,7.944,-.021,.931,.874)
 }
 for(let s of [8.86,11.27,14.26]){
    set(0,s,-8.915,-.287,1.34,s<10?.583:.794)
    set(2,s+.431,-8.786,-.193,1.341,s<10?.684:.85)
 }
 for(let i=0;i<3;i++)art('Verge'+i,row[i],i===0?7030:5750,true,'Maquis',meshes[i])
}

