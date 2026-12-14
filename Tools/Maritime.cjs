// One offshore sloop and a distant sister boat, with tapered battens and standing rigging.
// The mesh is in metres. Vertex colour separates the mast and the panels of cloth.
const {Mesh,instance,plus,mul,derive,fs,prodFile}=require('./Geometry.cjs')
const {min,max,exp,sin,cos,PI,abs}=Math
module.exports=function(art){
 const hull=new Mesh()
 const port=[31,47,67],snow=[224,214,184],piping=[115,106,94]
 // Flared waterline, swept ends and a white gunwale.
 const section=[[0.,-.14],[.56,.01],[.96,.68],[1.,1.01],[1.,1.254],[.976,1.396],[0.,1.396]]
 for(let dir of [-1,1])for(let k=0;k<section.length-1;k++){
   const paint=k<3?port:k<5?snow:[163,143,106]
   hull.grid(24,1,(u,v,i,j)=>{
     let [y,z]=section[k+j],t=u*2.-1.,halfBeam=3.18*max(.027,1.-t*t*.902)*(1.-.32*t)
     return hull.v([t*(11.95+.413*z),dir*y*halfBeam,z+.227*t+.371*t*t],[0,dir,k==5?1:0],[u,v],paint)
   })
 }
 hull.box([-1.88,0,1.53],[8.615,3.81,1.086],snow)
 hull.box([-2.946,0,2.253],[5.493,2.958,.923],[38,54,64])
 hull.box([-2.889,0,2.789],[5.91,3.611,.271],snow)
 const top=[.088,0,32.8]
 hull.tube([1.26,0,1.451],top,.246,.154,piping,10)
 hull.tube([1.066,0,4.54],[-10.611,-1.16,5.348],.197,.153,[113,98,69],9)
 for(let end of [[-12.,0,1.71],[12.1,0,1.81],[2.,-2.983,1.05],[2.,2.983,1.05]])hull.tube(end,top,.064,.05,[87,90,98],5)
 for(let z of [13.41,19.816,26.44])hull.tube([1.-.021*z,-1.73,z],[1.-.021*z,1.73,z],.108,.107,snow)
 for(let dir of [-1,1]){
    // Separate cambered mainsail and jib leave a crisp sliver of sky between them.
    hull.grid(12,38,(u,v,i,j)=>{
        let main=dir<0,f=main?1.:.884
        let width=(main?11.682:9.812)*(1.-v)*(1.+(main?.47:.12)*v)+.053
        let p0=main?.79-.903*v:1.813-.971*v
        let px=p0+u*width*dir,pz=(main?4.801:3.97)+v*(main?26.783:25.4)+u*(1.-v)*(main?.979:-1.416)
        let py=(main?-1.22:.077)*u*(1.-v)-sin(u*2.92)*width*.194
        let tone=f*(1.-.316*u)*(1.+.076*cos(v*39.))*(j%6?.96:.817)
        let color=j===2||j===3?[50,83,115]:i===0||i===12?piping:snow.map(x=>min(255,tone*x+27))
        return hull.v([px,py,pz],[dir*(u-.44)*.7,1,.087],[u,v],color)
    })
 }
 hull.box(top,[.366,.354,.453],[255,138,20])
 // Narrow pieces of white water either side of the hull.
 for(let d of [-1,1])for(let i=0;i<98;i++){
    const x=6.-i*.536,y=(2.11+(6.-x)*.081+.927*sin(41*i))*d
    const a=exp((x-6.)*.023)
    const t=.636+.257*sin(3.19*i)+.081*cos(12.34*i)
    hull.box([x,y,.12+.117*cos(7.3*i)],[a*3.15*t,a*t*1.58,a*.178*t],[181*a,199*a,214*a])
 }
 const vessel=(bearing,range,size,heading)=>{
    let b=bearing*PI/180,q=heading*PI/360
    return [range*100*cos(b),range*100*sin(b),range<1200?-594:-1150,0,0,sin(q),cos(q),size,size,size,1]
 }
 art('Sloop',[vessel(-62.36,1089,1.014,211),vessel(-76.44,1622,.747,12)],302000,false,'Regatta',hull)
 // Rolled metal tube and cast, capped stanchions share the centreline of the barrier contact strip.
 const pole=new Mesh(),tube=new Mesh(),posts=[],bars=[]
 const file=fs.readFileSync(prodFile('Detail_rail.rix')),f=new Float32Array(file.buffer,file.byteOffset,file.length/4)
 for(let i=0;i<f.length;i+=11){
   const row=Array.from(f.slice(i,i+11))
   if(row[7]>.59&&row[9]<.108)bars.push(row)
   else posts.push(row)
 }
 const shade=[113,109,113],steel=[127,123,121],edge=[154,146,141]
 const cross=[[-.5,.338],[-.484,.431],[-.421,.485],[-.321,.50],[.32,.50],[.432,.481],[.491,.416],[.50,.314],[.5,-.323],[.487,-.421],[.416,-.489],[.307,-.5],[-.324,-.5],[-.434,-.481],[-.493,-.409],[-.50,-.329],[-.5,.338]]
 tube.grid(cross.length-1,1,(s,t,i,j)=>{
    const [y,z]=cross[i],a=cross[(i+cross.length-2)%(cross.length-1)],b=cross[(i+1)%(cross.length-1)]
    return tube.v([t-.5,y,z],[0,a[1]-b[1],b[0]-a[0]],[s,t],shade)
 })
 pole.grid(cross.length-1,1,(s,t,i,j)=>{
    const [x,y]=cross[i],a=cross[(i+cross.length-2)%(cross.length-1)],b=cross[(i+1)%(cross.length-1)]
    return pole.v([x,y,t-.5],[a[1]-b[1],b[0]-a[0],0],[s,t],steel)
 })
 pole.box([0,0,-.458],[1.495,1.489,.074],shade)
 pole.box([0,0,-.411],[1.18,1.181,.043],edge)
 pole.box([0,0,.474],[1.167,1.181,.069],shade)
 pole.box([0,0,.526],[1.241,1.236,.036],edge)
 pole.box([0,.533,.35],[.476,.12,.031],shade)
 art('rail',bars,22000,true,'metal',tube)
 art('Stanchion',posts,22000,true,'metal',pole)
 console.log('Sections',bars.length,posts.length)
}
