const fs=require('fs'),sharp=require('sharp')
process.chdir(__dirname)
;(async()=>{
const pack=async (filename,name,w,h,rect=null,normal=false)=>{
 let img=sharp('in/'+filename+'.png')
 if(rect)img=img.extract(rect)
 await img.resize(w,h,{fit:'fill'}).png().toFile('textures/'+name+'.png')
 if(normal){
 let buf=await sharp('textures/'+name+'.png').greyscale().raw().toBuffer(),out=Buffer.alloc(w*h*3)
 function t(i,j){return buf[Math.min(h-1,Math.max(0,j))*w+Math.min(w-1,Math.max(0,i))]/255}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let ix=3*(i+j*w),nx=0,ny=0
  for(let k of [1,2,4,8]){
   let scale=(name==='Stone'?2.46:1.68)/Math.pow(k,.91)
   nx+=scale*(t(i-k,j)-t(i+k,j))
   ny+=scale*(t(i,j-k)-t(i,j+k))
  }
  const s=127.5/Math.hypot(nx,ny,1)
  out[ix]=Math.round(127.5+nx*s);out[ix+1]=Math.round(127.5+ny*s);out[ix+2]=Math.round(127.5+s)
 }
 await sharp(out,{raw:{width:w,height:h,channels:3}}).png().toFile('textures/'+name+'_N.png')
 }
}
for(let k of [1,2]){
 let meta=await sharp('in/'+k+'.png').metadata(),w=meta.width/2,h=meta.height/2
 for(let i=0;i<4;i++)await pack(k,(k===1?['Asphalt','Stone','Verges','Brick'][i]:'Tree'+i),1024,1024,{left:i%2*w+4,top:Math.floor(i/2)*h+4,width:w-8,height:h-8},k===1)
}
for(let i=0;i<2;i++){
 const day=i?'Night':'Day'
 await pack(i?'night':'0',day+'Coast',2048,1024)
 await pack(i?'harborNight':'harbor',day+'City',2048,1024)
 await pack('islands',day+'Island',2048,1024,{left:0,top:i*512+2,width:1536,height:508})
}
for(const fn of fs.readdirSync('textures')){
 let img=sharp('textures/'+fn),{width,height}=await img.metadata()
 const pow=x=>Math.pow(2,Math.ceil(Math.log2(x)))
 if(width!=pow(width)||height!=pow(height))fs.writeFileSync('textures/'+fn,await img.resize(pow(width),pow(height),{fit:'fill'}).png().toBuffer())
}
console.log(fs.readdirSync('textures').length)
})()
