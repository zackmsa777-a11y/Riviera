const {Mesh,mul,norm,minus,plus,cross,dot,fs,prodFile}=require('./Geometry.cjs')
function prod(k){
 let f=fs.readFileSync(prodFile(k+'.rvm')),n=f.readUInt32LE(0),a=new Mesh()
 for(let i=0;i<n;i++){let off=8+i*36;a.data.push([...Array.from({length:8},(_,j)=>f.readFloatLE(off+j*4)*(j<3?.01:1)),...f.slice(off+32,off+36)])}
 a.idx=Array.from(new Uint32Array(f.buffer,f.byteOffset+8+n*36,f.readUInt32LE(4)))
 return a
}
const view=[-5.568,0,1.476],ss=1/Math.hypot(1,.10725),pitch=ss*.10725,focal=680/Math.tan(67.422*Math.PI/360)
let skin=prod('Shell_paint'),rays=[]
for(let j=0;j<skin.idx.length;j+=3){
 let [a,b,c]=skin.idx.slice(j,j+3).map(i=>skin.data[i])
 if(a[2]<.69||a[1]<-.84)continue
 let dir=minus(a.slice(0,3),view),e=minus(b,a).slice(0,3),f=minus(c,a).slice(0,3)
 rays.push({dir,e,f,a,b,c,normal:cross(e,f)})
}
function bounce(X,Y){
 const dy=(Y-382.5)/focal
 const d=norm([ss-pitch*dy,(X-680.)/focal,-pitch-ss*dy])
 let closest=1e9,v
 for(let {dir,e,f,a,b,c,normal:n} of rays){
    let q=dot(n,d)
    if(Math.abs(q)<1.e-13)continue
    let depth=dot(n,dir)/q
    if(depth>closest)continue
    let s=dot(cross(f,dir),d)/q,t=dot(cross(dir,e),d)/q
    if(s<0||t<0||s+t>1)continue
    let normal=norm([3,4,5].map(k=>a[k]+s*(b[k]-a[k])+t*(c[k]-a[k])))
    let rd=minus(d,mul(normal,2*dot(normal,d)))
    let origin=plus(view,mul(d,depth))
    let k=(7.-origin[2])/rd[2]
    let target=plus(origin,mul(rd,k))
    closest=depth;v=k>0&&k<60?target.slice(0,2).map(a=>a.toFixed(1)).join('/'):'-'
 }
 return v??''
}
let px=[491,530,562,594,652,690,725,764,798,832,867,910]
console.log('X',...px)
for(let py of [336,349,361,376,394,412,429,448,466,478])console.log(py,...px.map(px=>bounce(px,py).padStart(10)))
