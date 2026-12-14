// Match the new crest to the asphalt, kerbs, shadows, signs and wheel profile.
// Run from the canonical, ungraded Corniche every time, including for A/B studies.
const path=require("node:path"),fs=require("node:fs");
const mode=process.argv[2];
const root=path.resolve(__dirname,'..');
const source=path.join(root,'Local','Baseline'),terrain=path.join(root,'Content','Data','Terrain.bin');
const pathOf=s=>path.join(source,'Mesa',s);
if(mode==='begin'){
 fs.copyFileSync(path.join(source,'Terrain.bin'),terrain);
 for(const file of fs.readdirSync(pathOf('')))fs.copyFileSync(pathOf(file),path.join(root,'Local','Art','models',file));
 process.exit(0);
}
if(mode!=='end')throw new Error('Mesa requires begin or end');
const {model,prodFile,derive,yaw,t}=require('./Geometry.cjs');
const {abs,max,min,exp,sin,cos,hypot}=Math;
const roadSpec=fs.readFileSync(path.join(root,'Source','Riviera','DriveModel.h'),'utf8');
const strength=Number(roadSpec.match(/CrestRise=([0-9.]+)/)[1]);
const radius=Number(roadSpec.match(/CrestRadius=([0-9.]+)/)[1]);
function profile(station){
 let s=station>800?station-1600:station;
 let q=max(0,min(1,(86-abs(s))/27));
 return strength*exp(-s*s/(radius*radius))*q*q*(3.-2.*q);
}
function pitch(s){return .5*(profile(s+1)-profile(s-1))}
function projected(x,y,z){
 const [s,l]=derive([x,y,z]);
 let height=profile(s),grade=pitch(s);
 return [height,grade,s,l];
}
function align(row,angle){
 // Extend the pre-existing slope of a dashed line or a top rail.
 const x=row[3],y=row[4],z=row[5],w=row[6],a=cos(angle*.5),b=sin(-angle*.5);
 row[3]=x*a-z*b;row[4]=w*b+y*a;row[5]=z*a+x*b;row[6]=w*a-y*b;
}
let changes=0,altered=0,near=0;
for(const g of model.groups){
 let k=g.name;
 const soil=k==='Detail_Talus';
 if(soil||(g.group==='Road'&&fs.existsSync(pathOf(k+'.rvm')))){
   let centre=soil?[0.,0.,t[4]]:g.origin;
   let file=prodFile(k+'.rvm'),b=fs.readFileSync(file);
   for(let i=0;i<b.readUInt32LE(0);i++){
     let n=8+36*i;
     let [x,y,z,nx,ny,nz]=Array.from({length:6},(_,j)=>b.readFloatLE(n+j*4));
     let [h,p,s,l]=projected(x+centre[0],y+centre[1],z+centre[2]);
     if(!h)continue;
     let a=yaw(s);
     p/=max(.6,1.-l*(yaw(s+.5)-yaw(s-.5)));
     let xx=nx-p*nz*cos(a),yy=ny-p*nz*sin(a),norm=hypot(xx,yy,nz)||1;
     b.writeFloatLE(z+h*100,n+8);b.writeFloatLE(xx/norm,n+12);b.writeFloatLE(yy/norm,n+16);b.writeFloatLE(nz/norm,n+20);
     changes++;
   }
   fs.writeFileSync(file,b);
 }else if(g.group==='Scenery'&&k!=='Detail_Sloop'&&fs.existsSync(prodFile(k+'.rix'))){
   let filename=prodFile(k+'.rix');
   let data=fs.readFileSync(filename),f=new Float32Array(data.buffer,data.byteOffset,data.length/4);
   let edited=false;
   for(let i=0;i<f.length;i+=11){
     let row=f.subarray(i,i+11);
     if(abs(row[0])>12700||abs(row[1])>8600)continue;
     let [h,p,s,l]=projected(row[0],row[1],row[2]);
     if(!h)continue;
     row[2]+=100*h;
     if(k==='Detail_stripe'||k==='Detail_rail'||k==='Detail_SeaWall'||k==='Detail_Sill')align(row,Math.atan(p));
     if(k.startsWith('Detail_Arch')&&s<70.)row[9]+=h>.04?.039+.026*(1.-h/strength):.032;
     altered++;
     edited=true;
   }
   if(edited)fs.writeFileSync(filename,data);
 }
}
for(let i=0;i<=1600;i++){
 t[i*7+4]+=100*profile(i);t[i*7+5]+=pitch(i);
 near=max(near,abs(t[i*7+5]));
}
fs.writeFileSync(terrain,Buffer.from(t.buffer,t.byteOffset,t.byteLength));
console.log('Crest',strength,'m, maximum slope',near,'deformed surface vertices',changes,'moved objects',altered);

