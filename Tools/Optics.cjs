// Ray study for the clear-coat shader. Render the current reflection vector,
// scene depth and local canopy solid angle, using the front probe on disk.
const {Mesh,fs,prodFile,root,t,plus,minus,mul,norm,dot,cross,mix,clamp}=require('./Geometry.cjs')
const {min,max,sin,cos,abs,hypot,sqrt,atan,exp,PI,floor,ceil}=Math
const size=256,detail=size*6*size*4
let atlas=Buffer.alloc(detail),fd=fs.openSync(root+'/Content/Data/Sole.light','r')
fs.readSync(fd,atlas);fs.closeSync(fd)
function sample(d){
 let [x,y,z]=d,u,v,id
 if(abs(x)>=max(abs(y),abs(z))){u=y/x;v=-z/abs(x);id=x>0?0:1}
 else if(abs(y)>=abs(z)){u=-x/y;v=-z/abs(y);id=y>0?2:3}
 else {u=y/abs(z);v=x/z;id=z>0?4:5}
 let X=floor((u*.48158+.5+id%3)*size),Y=floor((v*.48158+.5+floor(id/3))*size)
 let i=4*(X+3*size*Y)
 return [2,1,0].map(j=>(2**(atlas[i+j]/25.5)-1)/32).concat([(atlas[i+3]/255)**2])
}
const A=atan(t[5]),B=atan(t[6])
function transform([x,y,z]){
 let q=z*cos(B)+y*sin(B)
 return [x*cos(A)-q*sin(A),y*cos(B)-z*sin(B),x*sin(A)+q*cos(A)]
}
function prod(k){
 let f=fs.readFileSync(prodFile(k+'.rvm')),n=f.readUInt32LE(0),a=new Mesh()
 for(let i=0;i<n;i++){
    let off=8+i*36
    let p=Array.from({length:6},(_,j)=>f.readFloatLE(off+j*4)*(j<3?.01:1))
    a.data.push({axis:p.slice(0,3),xyz:plus(transform(p),[0,0,.011]),n:transform(p.slice(3,6))})
 }
 a.idx=Array.from(new Uint32Array(f.buffer,f.byteOffset+8+n*36,f.readUInt32LE(4)))
 return a
}
const cam=[-5.568,0,1.476-A*5.568],angle=A-atan(.10725)
const focal=960/Math.tan(67.422*PI/360)
const W=812,H=245,startY=445,img=Buffer.alloc(W*H*4*3),depth=new Float32Array(W*H).fill(999)
function render(k){
 let car=prod(k)
 for(let a of car.data){
   let d=minus(a.xyz,cam)
   let e=d[0]*cos(angle)+d[2]*sin(angle)
   a.screen=[W*.5+d[1]*focal/e,540-startY+(d[0]*sin(angle)-d[2]*cos(angle))*focal/e]
 }
 for(let i=0;i<car.idx.length;i+=3){
   let [a,b,c]=car.idx.slice(i,i+3).map(j=>car.data[j])
   let [x,y]=a.screen,[u,v]=minus(b.screen,a.screen),[s,q]=minus(c.screen,a.screen)
   let den=u*q-v*s
   if(abs(den)<1.e-8)continue
   let y0=max(0,floor(y+min(0,v,q))),y1=min(H-1,ceil(y+max(0,v,q)))
   let x0=max(0,floor(x+min(0,u,s))),x1=min(W-1,ceil(x+max(0,u,s)))
   for(let j=y0;j<=y1;j++)for(let h=x0;h<=x1;h++){
      let f=((h-x)*q-s*(j-y))/den,g=(u*(j-y)-v*(h-x))/den
      if(f<0||g<0||f+g>1.)continue
      let at=key=>plus(mul(a[key],1-f-g),plus(mul(b[key],f),mul(c[key],g)))
      let origin=at('xyz'),d=minus(origin,cam),index=h+j*W
      if(d[0]>depth[index])continue
      depth[index]=d[0]
      let n=norm(at('n')),p=at('axis'),eye=norm(d)
      let ray=minus(eye,mul(n,2*dot(eye,n)))
      let offset=minus(origin,[0,0,1.27]),dr=minus(offset,mul(ray,dot(offset,ray)))
      let inv=sample(ray)[3]
      let direction=plus(ray,mul(dr,min(.237,inv)*.872))
      let light=sample(direction)
      function write(y,row){
        for(let l=0;l<3;l++)img[(index+y*W*H)*3+l]=clamp(row[l],0,255)
      }
      let alpha=clamp((light[3]-.015)*36.)
      let road=(ray[2]<.075?.2:1.)
      let mask=alpha*road
      let lum=dot(light.slice(0,3),[.22,.63,.15])
      let sky=clamp(1.-mask)
      let path=direction[2]>0?(7.-1.27)/direction[2]:200
      write(0,light.slice(0,3).map(d=>d**.454*256))
      write(1,[255*mask,255*clamp(12.*lum)*alpha,sky*181])
      write(2,[direction[0]*path*11,(5.+direction[1]*path)*26,ray[2]*197])
      write(3,[255*n[2],123*n[1]+128,-137*n[0]+119])
   }
 }
}
render('Shell_paint')
fs.writeFileSync(root+'/Testing/Optical.ppm',Buffer.concat([Buffer.from('P6\n'+W+' '+(H*4)+'\n255\n'),img]))

