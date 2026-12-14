import {hardware,upperDeck} from './details.js'
import {cockpit} from './cabin.js'
import {exhaustEvents,makePlumes} from './afterfire.js'
import {bodyDetails,fitWheels,lampModules,intakePanels,rearLight,lensZ,lensY} from './coachwork.js'
import {Lensflare,LensflareElement} from 'three/examples/jsm/objects/Lensflare.js'
import * as T from "three"
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const V=(...p)=>new T.Vector3(...p),pi=Math.PI,tau=pi*2,{sin,cos,abs,max,min,pow,sqrt}=Math,clamp=T.MathUtils.clamp
let seed=834,rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'}),scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.054,290)
document.body.prepend(renderer.domElement)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
const hud=document.querySelector('#hud'),help=document.querySelector('#help'),ctx=hud.getContext('2d')
let renderScale=1,frameCount=0,frameSpan=0,stableWindows=0
function sizeSurface(){
 const ratio=min(window.devicePixelRatio||1,sqrt(2073600/(W*H)))*renderScale
 renderer.setDrawingBufferSize(W,H,ratio)
 renderer.domElement.style.width=W+'px'
 renderer.domElement.style.height=H+'px'
}
function monitorPerformance(delta){
 if(document.hidden||paused||delta<=0||delta>180)return
 frameCount++;frameSpan+=delta
 if(frameSpan<2200)return
 const rate=frameCount*1000/frameSpan
 stableWindows=rate>=55?stableWindows+1:0
 let next=renderScale
 if(rate<46)next=max(.625,renderScale-.125)
 if(stableWindows>=5){next=min(1,renderScale+.125);stableWindows=0}
 if(next!==renderScale){renderScale=next;sizeSurface()}
 frameCount=frameSpan=0
}

let W,H
function resize(){W=hud.width=innerWidth;H=hud.height=innerHeight;sizeSurface();camera.aspect=W/H;camera.fov=max(52,2*Math.atan(.83/camera.aspect)*180/pi);camera.updateProjectionMatrix()}
onresize=resize;resize()
const loader=new T.TextureLoader(),maps=assets.map((src,i)=>{let m=loader.load(src,texture=>{renderer.initTexture(texture);reflectNow=true});m.colorSpace=T.SRGBColorSpace;m.anisotropy=i<5?8:2;if(i<5)m.wrapS=m.wrapT=T.MirroredRepeatWrapping;return m})
const std=(color,roughness=.55,metalness=0,o={})=>new T.MeshStandardMaterial({color,roughness,metalness,...o}),basic=(color,o={})=>new T.MeshBasicMaterial({color,...o})
function mesh(parent,g,m,x=0,y=0,z=0,shadow=true){let a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=a.receiveShadow=shadow;parent.add(a);return a}
function box(p,m,x,y,z,w,h,d,r=0){return mesh(p,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,x,y,z)}
function tube(p,m,points,r=.01,closed=false){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a)),closed),points.length*5,r,8,closed),m)}
function grid(n,k,fn){let pos=[],uv=[],ix=[];for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){let [x,y,z,u=i/n,v=j/k]=fn(i/n,j/k,i,j);pos.push(x,y,z);uv.push(u,v);let a=i*(k+1)+j;if(i*j)ix.push(a-k-2,a-1,a,a-k-2,a,a-k-1)}
let g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g}
const dusk={value:0},clockSky={value:0},bay={value:maps[10]},isle={value:maps[12]}
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{dusk,clockSky,bay,isle,east:{value:maps[0]},waves:{value:maps[1]}},
vertexShader:`
varying vec3 ray;
void main(){
 ray=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`,
fragmentShader:`
uniform sampler2D east,bay,isle,waves;
uniform float dusk,clockSky;
varying vec3 ray;
void main(){
 vec3 rd=normalize(ray);
 float u=mod(atan(rd.x,-rd.z)/1.83+.445+3.433435,3.433435);
 float y=.233+rd.y/max(.001,length(rd.xz))*1.544;
 float skyY=clamp(y,.04,.995);
 float b=clamp((u-.91)/1.432,0.,1.);
 float c=clamp((u-2.10)/1.37,0.,1.);
 float edge=mix(.177,.235,dusk);
 float seaY=.233-abs(min(0.,y-.233));
 float w=.5*sin(u*283.65+y*1270.+clockSky)+.4*sin(u*376.98+y*833.-clockSky*1.1);
 float shore=1.-smoothstep(.16,.223,y);
 vec2 ripple=vec2(w*.0015,w*.0021)*shore;
 float aU=clamp(u,0.,1.);
 float v1=min(.998,skyY);
 float v2=.23+(skyY-.23)*mix(1.595,1.12,smoothstep(.98,1.48,u))+.061*smoothstep(1.2,2.22,u);
 float cape=smoothstep(2.135,2.273,u);
 float v3=clamp(edge+(skyY-.233)/mix(.18,1.,mix(cape,1.,smoothstep(.33,.53,y))),.005,.997);
 vec3 A=textureLod(east,vec2(aU,v1)+ripple,0.).rgb;
 vec3 B=texture2D(bay,vec2(b,min(v2,.998))+ripple).rgb;
 B=mix(B,mix(vec3(.061,.201,.544),vec3(.001,.006,.021),dusk),smoothstep(.78,.995,v2));B*=mix(vec3(.78,.84,.91),vec3(1.),smoothstep(.96,1.29,u));
 vec3 C=texture2D(isle,vec2(c,v3)+ripple).rgb;
 float jag=.0023*sin(y*166.)+.0011*sin(y*361.)+.00051*sin(y*913.);
 float mt=smoothstep(.19,.236,y)*(1.-smoothstep(.544,.599,y));
 float cut=u+(y-.394)*.158+jag;
 float ab=mix(smoothstep(.916,.995,u),smoothstep(.956,.968,cut),mt);
 float shoreMask=1.-smoothstep(.23,.252,y);
 float line=.233+(.141-.401*c)*cape+jag;
 float rockMask=(1.-smoothstep(line-.005,line+.004,y))*smoothstep(2.135,2.157,u);
 float upper=smoothstep(2.05,2.33,u);
 float bc=mix(max(rockMask,upper),smoothstep(2.13,2.28,u),shoreMask);
 if(u<2.32&&y>line+.005){
   vec2 skyCoord=vec2(max(.294,c),clamp(y+edge-.233,.03,.995));
   vec3 haze=texture2D(isle,skyCoord).rgb;
   float slope=smoothstep(.233,.41,y);
   bc=mix(smoothstep(2.208,2.337,u),smoothstep(2.03,2.34,u),slope);
   C=mix(haze,C,smoothstep(2.263,2.315,u));
 }

vec3 col=mix(mix(A,B,ab),C,bc);
 if(u>3.33)col=mix(col,textureLod(east,vec2(.0001,v1)+ripple,0.).rgb,smoothstep(3.334,3.430,u));
 float under=1.-smoothstep(.48,.96,skyY);
 col=mix(mix(vec3(.046,.196,.53),vec3(.001,.006,.021),dusk),col,under);
 if(y<.206){
  vec2 world=cameraPosition.xz+rd.xz*(13.+cameraPosition.y)/max(-rd.y,.007);
  vec2 flow=world*vec2(.025,.156);
  vec2 time=vec2(.021,.042)*clockSky;
  float n1=texture2D(waves,flow+time).r;
  float n2=texture2D(waves,flow.yx*vec2(.52,.47)-time).r;
  float n3=texture2D(waves,flow*vec2(.44,.37)+time*.39).r;
  float r=clamp(n1*1.46+n2*1.26+n3*.69,.01,1.4);
  vec3 base=mix(vec3(.009,.098,.224),vec3(.0017,.011,.029),dusk);
  float sparkle=smoothstep(.7,.99,r)*.25;
  float reflection=exp(-min(abs(u-.123),abs(u-3.556435))*18.)*(.27+1.3*r+sparkle*3.);
  float glint=smoothstep(.53,.95,sin(82.*flow.y+12.*flow.x+clockSky+23.*r)*.45+.48);
  float foam=smoothstep(.55,.96,r)*glint;
  vec3 sea=base*(.62+r)+vec3(.042,.109,.195)*sparkle*(1.-.8*dusk)+mix(vec3(1.,.617,.26),vec3(.24,.30,.36),dusk)*reflection;
  sea+=mix(vec3(.13,.214,.275),vec3(.015,.022,.041),dusk)*(.069*glint+foam*.44);
  col=mix(col,sea,1.-smoothstep(.048,.205,y));
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}
`})
const sky=mesh(scene,new T.SphereGeometry(223,48,28),skyMat,0,0,0,false);sky.renderOrder=-100

scene.background=new T.Color(0x4788dc)
scene.fog=new T.FogExp2(0xffe6cd,.004)
const sun=new T.DirectionalLight(0xffdbac,2.7),hemi=new T.HemisphereLight(0xdceaff,0x89745e,1.45)
scene.add(sun,sun.target,hemi);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.3,far:120});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00013;sun.shadow.normalBias=.013
const car=new T.Group();scene.add(car)
// The cockpit has a fitted interior window surround of its own.
camera.layers.enable(2);sun.shadow.camera.layers.enable(2)
const makeCube=()=>new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const rt=makeCube(),rtBack=makeCube(),probe=new T.CubeCamera(.15,269,rt)
const reflection={value:rt.texture}
const paint=std(0x0748d7,.155,.64,{envMap:rt.texture,envMapIntensity:1.35}),carbon=std(0x101322,.22,.43,{envMap:rt.texture}),glass=std(0x0a1423,.08,.62,{envMap:rt.texture}),black=std(0x090909,.75),chrome=std(0xc1c4ca,.2,.74,{envMap:rt.texture}),tail=basic(0xff0820),led=basic(0xffe8de)

// Automotive materials. Two reflective layers keep a tinted metallic base
// underneath the neutral clear coat. The cube is refreshed as the car moves.
const coach=std(0x0056df,.185,.53),weave=std(0x11151f,.24,.45)
const panelL={value:V()},panelR={value:V()},hasScars={value:0}
const marksL={value:V()},marksR={value:V()}
const charge={value:0},grade={value:1},lightDir={value:V(-41,22,-39).normalize()}
const paints=[[0x0054e6,0x011966],[0x008de9,0x061331],[0xeaf2fb,0x071d70],[0x002ea8,0x002ea8]]
let colorIndex=0
function spray(i){
 colorIndex=i%paints.length
 coach.color.set(paints[colorIndex][0]);paint.color.set(paints[colorIndex][1])
}
spray(0)
paint.metalness=.49;paint.roughness=.19
const exhaust=exhaustEvents(),heatPulse={value:new T.Vector4()}
const enamel=std(0xffffff,.315,.33,{vertexColors:true}),titanium=std(0xffffff,.19,.61,{vertexColors:true})
const shiny=[[enamel,.022],[titanium,.283],[paint,.082],[coach,.076],[carbon,.054],[weave,.075],[chrome,.68],[glass,.139]]
for(let [m,k] of shiny){
 m.envMap=null
 let bodyCoat=m===paint||m===coach,carbonPart=m===weave||m===carbon
 m.customProgramCacheKey=()=>String(k)
 m.onBeforeCompile=o=>{
  Object.assign(o.uniforms,{rivieraSky:reflection,grade,lightDir})
  o.vertexShader='varying vec3 localV;\n'+o.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalV=position;')
  o.fragmentShader='uniform samplerCube rivieraSky; uniform float grade; uniform vec3 lightDir; varying vec3 localV;\n'+o.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(vViewPosition);
   vec3 reflectedDir=normalize((vec4(reflect(-eye, normal),0.)*viewMatrix).xyz);
   vec3 specColor=textureCube(rivieraSky,reflectedDir,${bodyCoat?'-.48':'.2'}).rgb;
   float nv=clamp(dot(eye,normal),0.,1.);
   float fresnel=pow(1.-nv,4.);
   float lightness=dot(specColor,vec3(.23,.61,.16));
   specColor*=1.+.84*smoothstep(.32,.9,lightness);
   float sparkle=pow(max(0.,dot(reflectedDir,lightDir)),455.);
   ${bodyCoat?`
   // A smoother clear-coat highlight over a broader coloured flake lobe.
   float mid=pow(1.-nv,1.35);
   outgoingLight*=.9+.59*mid;
   float flakes=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));
   outgoingLight+=diffuseColor.rgb*(lightness*(.26+.48*mid)+.019*flakes);
   vec3 reflection=specColor*(${k}+fresnel*.73+mid*.064);
   outgoingLight+=reflection+vec3(1.,.87,.64)*sparkle*grade*(.35+1.7*lightness);
   outgoingLight+=vec3(.12,.31,.55)*smoothstep(.64,1.1,localV.y)*mid*.053;
   `:`
   outgoingLight+=specColor*(${k}+fresnel*.53)+sparkle*specColor*grade*1.15;
   `}
   ${carbonPart?`
   vec2 twill=vec2(localV.x+localV.z*.32,localV.z+localV.y*.96)*353.;
   float fade=1.-smoothstep(1.3,4.,max(fwidth(twill.x),fwidth(twill.y)));
   float weave=sin(twill.x+twill.y)*sin(twill.x-twill.y);
   outgoingLight*=.82+fade*weave*.39;
   `:''}
   #include <opaque_fragment>`)
 }
}
// Fine fractures spread from the edge of the windscreen nearest a very
// heavy frontal impact. This texture is built once and never read back.
function makeFractures(){
 const sheet=document.createElement('canvas');sheet.width=sheet.height=768
 const ctx=sheet.getContext('2d')
 let state=46117
 function sample(){state=(Math.imul(state,1103515245)+12345)>>>0;return state/4294967296}
 ctx.translate(384,384);ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='white'
 function split(x,y,a,extent,width,depth){
  const n=Math.ceil(5+extent/15)
  let turn=0
  for(let i=0;i<n;i++){
   const oldX=x,oldY=y,step=extent/n*(.61+.78*sample())
   turn=turn*.7+(sample()-.5)*.46
   x+=cos(a+turn)*step;y+=sin(a+turn)*step
   ctx.lineWidth=width*(1-.64*i/n);ctx.globalAlpha=.5+.5*sample()
   ctx.beginPath();ctx.moveTo(oldX,oldY);ctx.lineTo(x,y);ctx.stroke()
   if(depth&&sample()<.155)split(x,y,a+(sample()<.5?-1:1)*(.38+.59*sample()),extent*(.08+.36*sample()),.63*width,depth-1)
  }
 }
 for(let i=0;i<19;i++)split(0,0,(i+sample()*.63)*tau/19,71+sample()**2*292,1.85+sample()*.85,2)
 for(let i=0;i<41;i++){
  let r=6+sample()**2*73,start=sample()*tau
  split(r*cos(start),r*sin(start),start+pi*.56,6+sample()*.42*r,1.23,0)
 }
 const map=new T.CanvasTexture(sheet);map.anisotropy=4;return map
}
const fissures={value:makeFractures()}
const cabinEye={value:0}
const glassCoat=glass.onBeforeCompile
glass.customProgramCacheKey=()=>'laminatedGlass'
glass.onBeforeCompile=o=>{
 glassCoat(o)
 Object.assign(o.uniforms,{fissures,panelL,panelR,cabinEye})
 o.fragmentShader='uniform float cabinEye; uniform sampler2D fissures; uniform vec3 panelL,panelR;\n'+o.fragmentShader.replace('#include <opaque_fragment>',`
  if(!gl_FrontFacing){
   if(cabinEye<.5)discard;
   outgoingLight=vec3(.021,.041,.067);
   diffuseColor.a=.023;
  }
  float hit=max(panelL.x,panelR.x);
  if(hit>.625&&localV.z<-.389&&abs(localV.x)<.684){
   float pane=panelR.x>=panelL.x?1.:-1.;
   vec2 uv=vec2(localV.x*pane-.462,localV.z+.993);
   vec2 uv2=vec2(-localV.z-.941,localV.x*pane+.53);
   float first=texture2D(fissures,.5+uv*.88).a*smoothstep(.625,.82,hit);
   float second=texture2D(fissures,.5+uv2*1.29).a*smoothstep(.72,.94,min(panelR.x,panelL.x));
   float crack=max(first,second);
   outgoingLight+=crack*vec3(.44,.58,.68)*(.16+.91*grade);
   diffuseColor.a+=crack*.24;
  }
  #include <opaque_fragment>`)
}
const brakeRotor=std(0x747881,.4,.51)
brakeRotor.onBeforeCompile=o=>{
 Object.assign(o.uniforms,{charge})
 o.vertexShader='varying vec3 disk;\n'+o.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndisk=position;')
 o.fragmentShader='varying vec3 disk; uniform float charge;\n'+o.fragmentShader.replace('#include <opaque_fragment>',`
 vec2 p=disk.yz;
 float r=length(p);
 if(r>.083){
  float a=atan(p.x,p.y)/6.2831853;
  float row=floor((r-.083)*45.);
  vec2 cell=vec2(fract(29.*a-row*.138)-.5,fract((r-.083)*45.)-.5);
  float hole=length(cell*vec2(1.45,1.));
  float ring=sin(1583.*r)+sin(417.*r);
  outgoingLight*=.73+.064*ring;
  outgoingLight+=vec3(.96,.09,.008)*charge*smoothstep(.09,.19,r);
  outgoingLight*=.12+.88*smoothstep(.073,.195,hole);
 }
 #include <opaque_fragment>`)
}
// Front, door and rear damage zones per side. The shell, lamp halos and
// projected shadow share one deformation field in car coordinates.
// Distances to the ridges of the buckled sheet. Damage changes their
// amplitude, not their position, so repeated hits deepen the same folds.
const folds=`
vec3 metalFold(vec3 p){
 float z=abs(p.z),x=abs(p.x);
 float nose=smoothstep(1.29,1.68,z);
 float h=p.y-.421-.028*sign(p.x);
 float diagonals=h-.173*(x-.55)-.086*abs(p.x+.14)+.043*abs(x-.63);
 float kick=h+.131*(x-.51)+.07*(z-2.)-.135;
 float bonnet=z-1.667+.171*p.x-.164*abs(p.x-.21);
 float door=h+.058-.071*abs(p.z-.18)+.095*abs(p.z+.21);
 float swage=mix(door,diagonals,nose);
 float relief=mix(door+.16*p.z-.132,kick,nose);
 return vec3(swage,relief,bonnet);
}
`
const buckle=folds+`
uniform vec3 panelL,panelR;
uniform float hasScars;
vec3 displacement(vec3 v, out float bruise){
 bruise=0.;
 if(hasScars<.001) return vec3(0.);
 vec3 pressure=mix(panelL,panelR,smoothstep(-.59,.59,v.x));
 float atFront=1.-smoothstep(-1.41,-.51,v.z),atRear=smoothstep(.5,1.39,v.z);
 float side=smoothstep(.63,1.,abs(v.x));
 float z=abs(v.z),corner=smoothstep(1.36,2.24,z);
 float strength=dot(pressure,vec3(atFront,1.-atFront-atRear,atRear))*(1.-smoothstep(.73,1.008,v.y));
 float k=strength*max(corner,side);
 // Small impacts buckle the trim. At high energy the crash structure
 // compresses too, lifting the bonnet along an asymmetric fold.
 float asym=(pressure.x+pressure.z)*.6;
 float plane=v.y*16.+v.z*5.+v.x*6.5;
 float f=.57*sin(plane+asym*4.)+.43*sin(v.y*32.+v.x*13.-v.z*9.+asym*3.);
 vec3 distanceToFold=abs(metalFold(v));
 vec2 buckle=max(vec2(0.),1.-distanceToFold.xy*vec2(8.9,13.6));
 float channel=buckle.x-.64*buckle.y;
 float crease=abs(f)*.6+abs(sin(v.x*16.-v.z*8.+v.y*17.+asym))*.4;
 float fender=1.-smoothstep(.34,.57,abs(abs(v.z)-1.35));
 float door=1.-fender*.83;
 float compression=strength*strength;
 float ridge=max(0.,1.-distanceToFold.z*4.64);
 ridge=ridge*(.93+.07*ridge);
 float hood=ridge*smoothstep(.47,.71,v.y)*(1.-smoothstep(.49,.81,abs(v.x)));
 float tucked=corner*compression;
 vec3 shift;
 float crimp=smoothstep(.125,.64,k);
 float rim=smoothstep(.14,.33,abs(v.x));
 float stay=1.-.51*(1.-rim)*corner;
 float flange=max(0.,1.-abs(v.y-.196+.094*abs(v.x))*12.);
 shift.x=-sign(v.x)*k*door*(.059+.057*crease+.044*f+.064*channel*crimp)*side;
 shift.y=k*stay*(.039*f+.034*crease+.011-.043*channel*crimp)*(.35+.65*corner)
          +min(.785,compression)*hood*(v.z<0.?.218:.068)+tucked*(.042-.04*v.y)
          -k*flange*.041*rim*crimp;
 shift.z=-sign(v.z)*(corner*k*(.057+stay*(.055*crease+.043*f+.105*crimp*channel))
          +tucked*(v.z<0.?.429:.32)*(1.-.31*side));
 // The wheel tubs move with the crushed body. Their frame resists
 // the last part of the stroke so the radiator stays ahead of the tire.
 float brace=smoothstep(.382,.718,abs(v.x))*(1.-smoothstep(.53,.776,v.y));
 shift.z*=1.-.468*brace*smoothstep(1.726,1.866,z)*smoothstep(.422,.947,strength);
 bruise=max(k,compression*hood);
 return shift;
}
`
const bendHeader=buckle+'varying vec4 panel;\n'
const bendVertex=`
#include <begin_vertex>
float bruise;
transformed+=displacement(position,bruise);
panel=vec4(position,bruise);
`
function attachHalo(lamp){
 const socket={value:lamp.position}
 lamp.material.onBeforeCompile=o=>{
  Object.assign(o.uniforms,{panelL,panelR,hasScars,socket})
  o.vertexShader=buckle+'uniform vec3 socket;\n'+o.vertexShader.replace('vec4 mvPosition = modelViewMatrix[ 3 ];',`
    vec4 mvPosition = modelViewMatrix[ 3 ];
    float bruise;
    vec3 shift=displacement(socket,bruise);
    mat3 basis=mat3(normalize(modelViewMatrix[0].xyz),normalize(modelViewMatrix[1].xyz),normalize(modelViewMatrix[2].xyz));
    mvPosition.xyz+=basis*shift;
  `)
 }
 return lamp
}
const bends=new Map()
const grainMap={value:(()=>{
 const grain=new Uint8Array(256*256)
 let grainSeed=1427
 for(let i=0;i<grain.length;i++){
  grainSeed=(Math.imul(grainSeed,1664525)+1013904223)>>>0
  grain[i]=grainSeed>>>24
 }
 const tex=new T.DataTexture(grain,256,256,T.RedFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
 return tex
})()}
const crushShadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
function alter(o){
 Object.assign(o.uniforms,{panelL,panelR,hasScars})
 o.vertexShader=bendHeader+o.vertexShader.replace('#include <begin_vertex>',bendVertex)
}
crushShadow.onBeforeCompile=alter
function bodyMaterial(original,scuff=false){
 if(bends.has(original))return bends.get(original)
 const emitter=original===led||original===tail
 const m=original.clone();m.color=original.color;m.side=T.DoubleSide
 m.customProgramCacheKey=()=>original.customProgramCacheKey()+'-panel-'+scuff+'-'+emitter
 m.onBeforeCompile=o=>{
  original.onBeforeCompile(o)
  alter(o)
  Object.assign(o.uniforms,{marksL,marksR,grainMap,heatPulse,fractureMap:fissures})
  o.fragmentShader=(scuff?folds:'')+'uniform sampler2D fractureMap; uniform vec4 heatPulse; uniform sampler2D grainMap; varying vec4 panel; uniform vec3 panelL,panelR,marksL,marksR;\n'+o.fragmentShader.replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    vec3 folded=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
    normal=normalize(mix(normal,folded,smoothstep(.1,.87,panel.w)*.88));
   `).replace('#include <opaque_fragment>',`
    if(panel.z>1.79&&(heatPulse.x+heatPulse.y)>.008){
     vec3 d=vec3(abs(panel.x)-.122,panel.y-.27,panel.z-2.304);
     float core=exp(-dot(d,d)*164.);
     float flash=pow((panel.x<0.?heatPulse.x:heatPulse.y),1.36);
     outgoingLight+=flash*(vec3(.051,.015,.002)*exp(-dot(d,d)*8.)+vec3(.094,.136,.413)*core);
    }
    float damage=panel.w;
    if(damage>.012){
     vec3 v=panel.xyz;
     float u=atan(v.x,-v.z*.52)*1.34;
     float path=dot(v.x<0.?panelL:panelR,vec3(1.21,.21,1.86));
     float line=v.y+sin(u*4.5+path)*.004+sin(u*13.+path*3.)*.0013;
     float score=sin(line*386.+u*3.)*.45+.31*sin(line*721.+u*8.1)+.24*sin(line*197.-u*12.9);
     float rough=abs(sin(u*82.+line*53.)*.45+sin(u*33.-v.y*65.)*.55);
     float band=1.-smoothstep(.006,.096+damage*.115,abs(line-.445-.048*sin(u*3.7+path*4.)));
     
     float fleck=fract(52.982*fract(dot(floor(vec2(53.*u,317.*line)),vec2(.0671,.00583))));
     float edge=sin(8.2*u+line*28.)*.26+.21*cos(u*27.+15.*line);
     float scrape=band*smoothstep(.012,.66,damage+edge*.49)*(.4+.6*fleck);
     outgoingLight*=1.-damage*.37;
     ${scuff?`
      // Steel scours the clear coat. Stone leaves coarser chips and dust.
      // A square hit crushes paint without the long tangential scuff.
      vec3 mark=mix(marksL,marksR,smoothstep(-.22,.22,v.x));
      float front=1.-smoothstep(-1.42,-.51,v.z),rear=smoothstep(.5,1.39,v.z);
      float contact=dot(mark,vec3(front,1.-front-rear,rear));
      float drag=smoothstep(.035,.78,abs(contact));
      float mineral=1.-smoothstep(-.04,.035,contact);
      vec2 patchUV=vec2(u,line+.032*v.z);
      float clump=texture2D(grainMap,patchUV*vec2(.047,.069)).r;
      float pits=texture2D(grainMap,patchUV*vec2(.24,.48)).r*.46
                +texture2D(grainMap,patchUV*1.04).r*.31+.23*clump;
      float abrasion=.38+.62*drag;
      float bare=smoothstep(.622,.846,pits+damage*.102)*scrape*(1.-drag*.62);
      float chip=smoothstep(.6,.89,score+rough*.16+damage*.12)*scrape*drag*(.35+clump);
      float streak=smoothstep(.31,.81,score*.54+rough*.47+edge*.26)*scrape*drag;
      float patina=scrape*(.033+.49*clump)*mineral*abrasion;
      float ambient=.11+.74*grade+.23*min(1.,dot(outgoingLight,vec3(.71)));
      outgoingLight=mix(outgoingLight,vec3(.12,.101,.078)*ambient,patina);
      outgoingLight=mix(outgoingLight,vec3(.015,.014,.013)*ambient,min(.94,streak*.78+bare*.92));
      outgoingLight=mix(outgoingLight,vec3(.53,.49,.43)*(.18+.82*pits)*ambient,max(chip*(.83-.32*mineral),bare*fleck*.71));
      outgoingLight*=1.-smoothstep(.71,.91,-score)*scrape*drag*.86;
      // Scattered primer and fine edge shadows follow the fold profile.
      vec3 crease=metalFold(v);
      float peak=abs(crease.x)<abs(crease.y)?crease.x:crease.y;
      float lid=smoothstep(.49,.67,v.y)*(1.-smoothstep(.55,.78,abs(v.x)))*step(1.31,abs(v.z));
      peak=mix(peak,crease.z,lid);
      float w=peak+.0039*(pits-.46)+.0015*sin(127.*u);
      float bandWidth=clamp(fwidth(peak),.001,.014);
      float fold=smoothstep(.156,.662,damage);
      float gap=1.-smoothstep(.001,.0025+bandWidth,abs(w));
      float rim=1.-smoothstep(.001,.002+bandWidth,abs(w-.005));
      float bite=smoothstep(.257,.61,pits+.115*score);
      outgoingLight*=1.-fold*(.64*gap+.22*exp(-57.*abs(w)))*(.59+.38*bite);
      outgoingLight+=fold*rim*max(.01,bite)*vec3(.167,.159,.143)*ambient;
      outgoingLight=mix(outgoingLight,vec3(.23,.206,.188)*ambient,fold*.59*step(.745,pits+.095*fleck)*exp(-abs(w)*32.));
     `:`
      outgoingLight*=1.-smoothstep(.33,.91,damage)*.82;
      ${emitter?`
       vec3 pressure=mix(panelL,panelR,smoothstep(-.21,.21,v.x));
       float circuit=v.z<0.?pressure.x:pressure.z;
       float cell=floor(abs(v.x)*13.5);
       float threshold=.54-.22*abs(v.x)+.12*fract(cell*.71);
       outgoingLight*=1.-.994*smoothstep(threshold,threshold+.073,circuit);
       // The lens can remain visibly cracked when a projector goes out.
       vec2 localGlass=vec2(abs(v.x)-(v.z<0.?.708:.62),v.y-(v.z<0.?.575:.64));
       vec2 uvGlass=localGlass*(v.z<0.?1.71:1.173)+.5;
       vec2 flipped=vec2(.41-.87*localGlass.y,.866-1.27*localGlass.x);
       float split=max(texture2D(fractureMap,uvGlass).a,texture2D(fractureMap,flipped).a*.57);
       float crushed=smoothstep(.371,.721,circuit);
       float light=.36+.64*float(v.z<0.);
       outgoingLight+=crushed*light*vec3(.31,.381,.42)*(split+.038);
      `:''}
     `}
    }
    #include <opaque_fragment>`)
 }
 bends.set(original,m);return m
}

function glow(parent,x,y,z,w,h,color,opacity){let c=document.createElement('canvas');c.width=c.height=96;let a=c.getContext('2d'),grad=a.createRadialGradient(48,48,0,48,48,48);grad.addColorStop(0,'white');grad.addColorStop(.3,'#ffffff60');grad.addColorStop(1,'#ffffff00');a.fillStyle=grad;a.fillRect(0,0,96,96);let s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}));s.scale.set(w,h,1);s.position.set(x,y,z);parent.add(s);return s}
const wheels=[],pods={},glows=[]
const lens=std(0x374655,.08,.3,{transparent:true,opacity:.21,depthWrite:false})
// Side mirrors use the same complete reflection cube as the central
// mirror. From the seat, bias the horizontal field out along the flank.
const doorMirror=new T.ShaderMaterial({
 uniforms:{panorama:reflection,inside:cabinEye,grade},
 vertexShader:`
 varying vec3 ray,localRay;
 varying vec2 edge;
 void main(){
  float hand=sign(position.x);
  edge=vec2((position.x-hand*1.011)/.097,(position.y-.871)/.053);
  vec4 p=modelMatrix*vec4(position,1.);
  vec3 normalW=normalize(mat3(modelMatrix)*normal);
  ray=reflect(normalize(p.xyz-cameraPosition),normalW);
  localRay=mat3(modelMatrix)*vec3(hand*.253+.42*edge.x,edge.y*.211-.049,1.);
  gl_Position=projectionMatrix*viewMatrix*p;
 }`,
 fragmentShader:`
 uniform samplerCube panorama;
 uniform float inside,grade;
 varying vec3 ray,localRay;
 varying vec2 edge;
 void main(){
  vec3 dir=normalize(mix(ray,localRay,inside));
  vec3 col=textureCube(panorama,dir,-.25).rgb*vec3(.69,.79,.88);
  float vignette=1.-.21*smoothstep(.49,1.15,dot(edge,edge));
  gl_FragColor=vec4((col+vec3(.007,.009,.012)*(.31+.69*grade))*vignette,1.);
  #include <colorspace_fragment>
 }`
})
const palette={
 paint_primary:coach,paint_secondary:paint,chrome_trim:chrome,glass_window:glass,
 diffuser:carbon,trim_black:std(0x171820,.39,.19),arch_black:black,vent_black:black,
 mirror_glass:doorMirror,headlight_housing:black,headlight_cover:lens,headlight_trim:chrome,
 badge_chrome:chrome,
 underbody:black
}
const raw=Uint8Array.from(atob(carData),c=>c.charCodeAt(0)).buffer
let offset=0
for(let {count,faces,pos,name,mat} of carParts){
 let node=pods[name]
 if(!node){
  node=pods[name]=new T.Group();node.position.set(-pos[0],pos[1],-pos[2]);car.add(node)
  if(name.startsWith('wheel'))wheels.push(node)
 }
 // The four axle records store pivot positions for the procedural wheels.
 if(!count)continue
 let g=new T.BufferGeometry(),v=new Int16Array(raw,offset,count*3)
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(v,x=>x/12000),3));offset+=count*6
 g.setAttribute('normal',new T.BufferAttribute(new Int16Array(raw,offset,count*3),3,true));offset+=count*6
 let ix=count<65536?new Uint16Array(raw,offset,3*faces):new Uint32Array(raw,offset,3*faces)
 g.setIndex(new T.BufferAttribute(ix,1));offset+=Math.ceil(ix.byteLength/4)*4
 g.rotateY(pi)
 if(mat==='underbody'){
  let a=g.attributes.position
  for(let j=0;j<a.count;j++)if(a.getZ(j)<-1.78)a.setZ(j,-1.79+.36*(a.getZ(j)+1.78))
  for(let i=0;i<a.count;i++)if(a.getZ(i)>1.78){
   a.setZ(i,1.77+.46*(a.getZ(i)-1.78))
   a.setX(i,a.getX(i)*.93)
  }
 }
 
 let m=palette[mat]||carbon,deform=name==="body"&&!["glass_window","mirror_glass"].includes(mat)
 if(name==='wing')m=weave
 if(deform)m=bodyMaterial(m,mat.startsWith("paint")||mat==="diffuser")
 let obj=mesh(node,g,m)
 if(deform)obj.customDepthMaterial=crushShadow
 if(mat==='trim_black'||mat==='chrome_trim')obj.layers.set(2)

 if(['headlight_cover','badge_chrome','chrome_trim'].includes(mat))obj.castShadow=false
}
for(let m of [...Object.values(palette),enamel,titanium])m.side=T.DoubleSide
const reverse={value:0}
intakePanels({car,mesh,bodyMaterial,shadow:crushShadow,carbon,grade})
lampModules({car,mesh,bodyMaterial,shadow:crushShadow,led,metal:enamel,facets:titanium,dusk})
rearLight({car,mesh,bodyMaterial,metal:enamel,tail,reverse})
for(let i=-10;i<=10;i++){
 const x=i*.077
 glows.push(glow(car,x,lensY(x),lensZ(x)+.018,.224,.058,0xff0719,.52))
}
const fronts=[-1,1].map(k=>glow(car,k*.677,.568,-1.957,.48,.143,0xd1ebff,.54))

// Bake fitted trim into the same coordinate system as the body shell.
function fitted(obj){
 obj.updateMatrix();obj.geometry.applyMatrix4(obj.matrix)
 obj.position.set(0,0,0);obj.rotation.set(0,0,0);obj.scale.setScalar(1)
 obj.material=bodyMaterial(obj.material)
}
bodyDetails({car,mesh,metal:enamel,facets:titanium,shadow:crushShadow,bodyMaterial,black,glass,grainMap,grade,energy:heatPulse})
glass.transparent=true;glass.opacity=.71;glass.side=T.DoubleSide;glass.forceSinglePass=true;glass.depthWrite=false
for(let part of pods.body.children){
 if((part.material===chrome||part.material===bends.get(chrome))&&part.geometry.attributes.position.count>3000){
  let attr=part.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
   let z=attr.getZ(i)
   if(z>2.14&&attr.getY(i)<.61&&abs(attr.getX(i))<.09)attr.setZ(i,z-.28)
  }
 }
}
let plate=document.createElement('canvas');plate.width=768;plate.height=160
let pctx=plate.getContext('2d');pctx.fillStyle='#121315';pctx.fillRect(0,0,768,160)
pctx.fillStyle='#e7e3dc';pctx.font='bold italic 98px Segoe Script, Georgia';pctx.textAlign='center';pctx.fillText('Chiron',384,115)
for(let x of [31,737]){pctx.fillStyle='#666';pctx.beginPath();pctx.arc(x,80,6,0,tau);pctx.fill()}
let tagMap=new T.CanvasTexture(plate);tagMap.colorSpace=T.SRGBColorSpace
let license=mesh(car,new T.PlaneGeometry(.54,.114,14,4),basic(0xffffff,{map:tagMap}),0,.487,2.191,false)
license.rotation.x=-.112
fitted(license)

const roadHalf=7.75, widening=roadHalf-4.65
const L=1600,route=[V()],wrap=s=>(s%L+L)%L
function angle(s){return s*tau/L-.17*sin(s*tau/200)+.263*(1-cos(s*tau/400))+.076*(1-cos(s*tau/100))}
for(let i=0;i<L;i++){let a=angle(i+.5);route.push(route[i].clone().add(V(sin(a),0,-cos(a))))}
function point(s,x=0,h=0){s=wrap(s);let i=Math.floor(s),a=angle(s);return route[i].clone().lerp(route[i+1],s-i).add(V(cos(a)*x,h,sin(a)*x))}
// Roadside features preserve their original setback from the asphalt.
function roadside(s,x,h){return point(s,x+Math.sign(x)*widening,h)}
function texture(i,color,bump){return std(color,.92,0,{map:maps[i],bumpMap:maps[i],bumpScale:bump,side:T.DoubleSide})}
let gravel=texture(3,0xab9272,.15),rock=texture(2,0xfff4da,.26),asphalt=texture(1,0xb8bfcb,.072),wall=texture(4,0xb8a799,.12),metal=std(0x58545a,.42,.46),stripe=std(0xeee8e1,.55,0,{side:T.DoubleSide}),lit=basic(0xfff2cf)
function ribbon(a,b,lo,hi,m,xScale,yScale,n=1){for(let q=0;q<L;q+=100){mesh(scene,grid(100,n,(u,v,i)=>[...point(q+i,a+(b-a)*v,lo+(hi-lo)*v).toArray(),v*xScale,(q+i)/yScale]),m,0,0,0,false).receiveShadow=true}}

asphalt.roughness=.58
asphalt.onBeforeCompile=o=>o.fragmentShader=o.fragmentShader.replace('#include <map_fragment>',`
#include <map_fragment>
vec2 uvR=vMapUv;

float xR=abs(uvR.x-1.25)*6.2;
float roadS=uvR.y*6.25;
float inRoof=smoothstep(1389.,1397.,roadS)*(1.-smoothstep(1476.,1488.,roadS));

float gritR=texture2D(map,uvR*3.73).r;
diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,uvR*2.26).rgb*.497,.56);
float wearR=texture2D(map,uvR*.26).r;
float tracksR=abs(abs(xR-3.69)-.86);
float tireR=1.-smoothstep(.06,.64,tracksR+.32*wearR);
diffuseColor.rgb*= (.68+gritR*1.34+wearR*.73)*(1.-tireR*.27);

diffuseColor.rgb+=vec3(.084,.061,.039)*smoothstep(7.1,7.75,xR)*gritR;
float groove=sin(uvR.x*2050.);
diffuseColor.rgb*=1.-inRoof*(.23+smoothstep(7.,7.77,xR)*.36);
diffuseColor.rgb*=1.-inRoof*.126*groove*(1.-smoothstep(1.6,3.25,fwidth(uvR.x)*2050.));
`)
stripe.map=maps[1];stripe.color.setRGB(2.5,2.43,2.21);stripe.roughness=.89
ribbon(-roadHalf,roadHalf,0,0,asphalt,roadHalf/3.1,6.25,15)
ribbon(-5.524-widening,28+widening,-.044,-.044,gravel,8.24,5,17)
ribbon(-5.52-widening,-8.99-widening,-.046,-13.38,texture(2,0xa19379,.16),3.43,4.29,3)
ribbon(-5.16-widening,-5.16-widening,-.08,.346,wall,.36,1.48)
ribbon(-5.53-widening,-5.16-widening,.346,.346,wall,.31,1.48)
ribbon(-5.53-widening,-5.53-widening,-12,.344,wall,7,1.48)
for(let s of [-1,1])ribbon(s*(4.205+widening),s*(4.354+widening),.014,.014,stripe,1,1)
let dummy=new T.Object3D(),batches=new Map()
function inst(id,g,m,pos,w,h,d,a=0,b=0,c=0,tint=1){let batch=batches.get(id);if(!batch){batch={g:g(),m,trans:[],colors:[]};batches.set(id,batch)}
dummy.position.copy(pos);dummy.rotation.set(b,a,c,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();batch.trans.push(dummy.matrix.clone());batch.colors.push(new T.Color().setScalar(tint))}
const cube=()=>new T.BoxGeometry(),plane=()=>new T.PlaneGeometry()
let vegetation=maps.slice(5,9).map(map=>std(0xffffff,.96,0,{map,alphaTest:.45,side:T.DoubleSide}))
function plant(i,s,x,y,h,w=h){let p=roadside(s,x,y+h/2),rot=angle(s)
 if(i<2)inst('treeBase',()=>new T.CylinderGeometry(.107,.184,1,7),bark,roadside(s,x,h*.2),1,h*.51,1,-rot)
for(let j=0;j<2;j++)inst('p'+i,plane,vegetation[i],p,w*(j?-1:1),h,1,-rot+.15+j*1.47+.36*sin(s),0,0,.56+rnd()*.61)}
function stone(variant=0){let g=new T.DodecahedronGeometry(1,variant?2:0),v=g.attributes.position,t=g.attributes.uv;for(let i=0;i<v.count;i++){let x=v.getX(i),y=v.getY(i),z=v.getZ(i),f=1+.103*sin(x*17+z*31+y*8)
 if(variant){
  f=1+.065*sin(x*5.3+z*5.4+y*3+variant)+.056*cos(z*5.9-y*4+variant*4)+.024*sin(x*12+z*9+y*11)
  x+=.069*sin(z*4.3+y*3+variant);y+=.069*sin(variant*2+z*3.1+x*3.55);if(y>.59)y=.59+(y-.59)*.73
 }
 v.setXYZ(i,f*x,f*y,f*z);t.setXY(i,z*.646+x*.29,y*.77+x*.17)}
 // Share the positions at adjacent facets. The triplanar shader gets
 // the face normal from screen-space derivatives and blends it with
 // a smooth radial normal. Preserve the exact silhouette of the cliffs.
 g.deleteAttribute("normal")
 const indexed=mergeVertices(g,.00001)
 const normal=indexed.attributes.position.clone()
 for(let i=0;i<normal.count;i++){
  const p=V().fromBufferAttribute(normal,i).normalize()
  normal.setXYZ(i,p.x,p.y,p.z)
 }
 indexed.setAttribute('normal',normal)
 return indexed
}
const guide=std(0xffc43b),whitePost=std(0xe6e4d9),signBlack=std(0x161c22)
for(let m of [metal,whitePost,guide,signBlack,wall,...vegetation]){
 m.onBeforeCompile=o=>o.fragmentShader=o.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=outgoingLight/(1.+.78*max(0.,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))-.40));\n#include <opaque_fragment>')
}
// Approximate curved canopy normals for intersecting leaf clusters so
// directional light wraps around the crown instead of splitting each card.
for(let [i,m] of vegetation.entries()){
 m.alphaTest=.32
 m.alphaToCoverage=true
 m.customProgramCacheKey=()=>i<2?'umbrella':'bush'
 m.onBeforeCompile=o=>{
  o.vertexShader='varying vec3 radial;\n'+o.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   radial=mat3(instanceMatrix)*vec3(position.x,0.,0.);
   radial=radial/max(.01,length(instanceMatrix[0].xyz));
  `)
  o.fragmentShader='varying vec3 radial;\n'+o.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   vec3 canopyDir=normalize(vec3(radial.x*1.28,.69+.73*vMapUv.y,radial.z*1.28));
   normal=normalize(mat3(viewMatrix)*canopyDir);
  `).replace('#include <opaque_fragment>',`
   float leafShade=smoothstep(.21,.84,vMapUv.y);
   outgoingLight=totalDiffuse*(.61+.52*leafShade)+min(totalSpecular,vec3(.011,.010,.006))*.25;
   outgoingLight=outgoingLight/(1.+.93*max(0.,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))-.38));
   #include <opaque_fragment>
  `)
 }
}
const tuft=()=>{
 let g=new T.PlaneGeometry(1,1,4,3),pos=g.attributes.position,uv=g.attributes.uv
 for(let j=0;j<pos.count;j++){
  let x=pos.getX(j),y=pos.getY(j)
  pos.setZ(j,.32-x*x*.92-y*y*.52)
  uv.setY(j,.38+uv.getY(j)*.62)
 }
 g.computeVertexNormals()
 return g
}

const bark=std(0x473325,.91);rock.bumpMap=null;rock.side=T.FrontSide
rock.onBeforeCompile=o=>{
 o.vertexShader='varying vec3 cliffPos;\n'+o.vertexShader.replace('#include <project_vertex>',`
 #include <project_vertex>
 cliffPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
 `)
 o.fragmentShader='varying vec3 cliffPos;\n'+o.fragmentShader.replace('#include <map_fragment>',`
 vec3 facet=normalize(cross(dFdx(cliffPos),dFdy(cliffPos)));
 vec3 n=abs(facet);
 n=pow(n,vec3(3.));
 n/=max(.001,n.x+n.y+n.z);
 vec3 p=cliffPos*.224;
 p+=.11*sin(p.yzx*3.4+p.zxy*1.7)+.032*sin(p.zxy*8.8);
 mat2 tilt=mat2(.861,.509,-.509,.861);
 p.xy=tilt*p.xy;
 p.yz=tilt*p.yz;
 vec3 cliff=texture2D(map,p.yz).rgb*n.x+texture2D(map,p.xz).rgb*n.y+texture2D(map,p.xy).rgb*n.z;
 vec3 broad=texture2D(map,vec2(p.x+p.z,p.y)*.39).rgb;
 diffuseColor.rgb*=(cliff*.74+.26*texture2D(map,p.xz+p.yy*.58).rgb)*(.58+.83*broad)*mix(.53,1.,smoothstep(.0,2.2,cliffPos.y));
 `).replace('#include <normal_fragment_begin>',`
 #include <normal_fragment_begin>
 normal=normalize(mix(mat3(viewMatrix)*facet,normal,.48));
 `).replace('#include <opaque_fragment>', 'outgoingLight=outgoingLight/(1.+.84*max(0.,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))-.55));\n#include <opaque_fragment>')
}
// Corrugated metal along the rock face follows the same spline as the
// collision surface. The ocean side retains its low masonry parapet.
let zinc=std(0xadb0b3,.38,.34,{side:T.DoubleSide})
zinc.map=maps[1]
zinc.onBeforeCompile=o=>o.fragmentShader=o.fragmentShader.replace('#include <map_fragment>',`
  float zincGrain=texture2D(map,vMapUv).r;
  diffuseColor.rgb*=.73+.29*zincGrain;
  float trim=abs(fract(vMapUv.y*.5)-.5);
  diffuseColor.rgb*=mix(.52,1.,smoothstep(.0,.006,trim));
`).replace('#include <opaque_fragment>',`
  outgoingLight+=vec3(.082,.102,.135)*max(0.,normal.y)*min(1.,length(outgoingLight));
  outgoingLight=outgoingLight/(1.+.84*max(0.,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))-.47));
  #include <opaque_fragment>
`)
let section=[[8.26,.39],[8.207,.412],[8.154,.455],[8.153,.49],[8.206,.55],[8.212,.577],[8.156,.646],[8.154,.687],[8.212,.741],[8.281,.752]]
for(let q=0;q<L;q+=100){
 let strip=grid(100,section.length-1,(u,v,i,j)=>{
  let [x,h]=section[j]
  return [...point(q+i,x,h).toArray(),v*.31,(q+i)/2]
 })
 mesh(scene,strip,zinc).receiveShadow=true
}
for(let i=0;i<L;i+=4){
 let a=-angle(i)
 inst('brace',cube,metal,point(i,8.315,.324),.135,.82,.132,a)
 for(let y of [.469,.66])inst('stud',cube,metal,point(i,8.144,y),.032,.031,.033,a)
 if(i%16===4){
  inst('railMarker',cube,signBlack,point(i,8.14,.56),.05,.113,.172,a)
  inst('railAmber',cube,guide,point(i,8.108,.56),.033,.077,.089,a)
 }
}


let posts=[]
for(let i=0;i<L;i++){
let a=-angle(i),p=(x,y)=>roadside(i,x,y)
if(i%6===3)inst('stripe',cube,stripe,p(0,.006),.142,.012,2.88,a)
if(i%2===0){
inst('rail',cube,metal,p(-5.294,.673),.095,.694,.099,a)
for(let h of [.665,.995])inst('rail',cube,metal,roadside(i+1,-5.294,h),.058,.06,2.22,-angle(i+1))
}
if(i%23===5){
 inst('post',cube,whitePost,p(5.39,.55),.119,1.047,.123,a)
 inst('reflector',cube,signBlack,p(5.39,.951),.126,.166,.128,a)
 inst('amber',cube,guide,p(5.39,.952),.061,.076,.145,a)
}
if(i%400===37||i%400===50||i%400===63||i%400===76){
 inst('bendPole',cube,metal,p(-5.19,1.12),.055,1.39,.059,a)
 inst('bendFace',cube,signBlack,p(-5.19,1.704),.582,.737,.077,a+.21)
 inst('bendArrow',()=>{let shape=new T.Shape();shape.moveTo(-.158,.239);for(let [x,y] of [[.012,.239],[.216,0],[.012,-.239],[-.158,-.239],[.046,0]])shape.lineTo(x,y);shape.closePath();return new T.ShapeGeometry(shape)},guide,roadside(i-.06,-5.205,1.706),1,1,1,a+.21)
}
if(i%28===6&&(i<1390||i>1490)){
posts.push(i)
inst('lampPole',()=>new T.CylinderGeometry(.39,.56,1,10),metal,p(-5.21,2.45),.076,4.913,.076,a)
inst('lampFoot',cube,metal,p(-5.21,.754),.144,.821,.144,a)
for(let j=0;j<5;j++){
let f=j/5
inst('rail',cube,metal,p(-5.185+.712*f*f,4.246+.553*f),.044,.145+.25*f,.048,a,0,-Math.atan(2.56*f))
}
inst('rail',cube,metal,p(-4.473,4.802),1.577,.077,.084,a,0,.22)
inst('rail',cube,metal,p(-3.668,4.98),.812,.098,.315,a)
inst('lit',cube,lit,p(-3.668,4.921),.701,.021,.271,a)
}
let height=(i>1380&&i<1500?9.2:4.7)+2.42*sin(i*.076)+1.53*sin(i*.223)+.75*sin(i*.039)
for(let j=0;j<2;j++){
let h=max(1,height*(.33+.468*rnd())),w=1.25+rnd()*2.3
let variant=1+(i*13+j*3+Math.floor(i/7))%5
inst('cliff'+variant,()=>stone(variant),rock,p(6.33+w+rnd()*1.39,h*.237),w,h,1.96+2.43*rnd(),a-.41+rnd()*.75,rnd()*.5,-.18-rnd()*.343,.53+.57*rnd())
}
if(i%4===0){
inst('ridge',()=>stone(6),rock,p(15.4,2.38),6.35,4.7+height,6,a,rnd(),-.233,.72)
if((i<1392||i>1488)&&i%16!==4)plant(2,i,7.65,-.13,1.73+rnd()*2.34)
plant(2,i,-5.855,-.893,1.19+rnd()*1.02)
}
if((i<1392||i>1488)&&i%9===2)plant(rnd()<.53?0:1,i,8.25+rnd(),-.37,7.65+rnd()*5,7.5+rnd()*3.55)
if((i<1392||i>1488)&&i%9===0)plant(0,i,13,2.4,12.9,11)

if(sin(i*.277)+rnd()>-.12)plant(rnd()<.24?2:3,i+.73*rnd(),5.135+rnd()*1.19,-.07,.24+rnd()*.61)
if(i%3===0&&rnd()>.37)plant(2,i,5.84+rnd(),-.08,.48+1.16*rnd())
for(let k=0;k<3;k++)inst('rock',stone,rock,p(4.85+rnd()*.93,.01),.055+rnd()*.17,.025+rnd()*.113,.071+rnd()*.21,a,rnd(),rnd(),.75)

}
// Open avalanche gallery on the southern approach, 96 metres long.
const concrete=std(0xb3a697,.86,.03,{map:maps[4]})
concrete.onBeforeCompile=o=>{
 o.vertexShader='varying vec3 stonePos;\n'+o.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 stonePos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`)
 o.fragmentShader='varying vec3 stonePos;\n'+o.fragmentShader.replace('#include <map_fragment>',`
  vec3 q=stonePos;
  vec2 plank=vec2(q.x*.27+q.z*.37,q.y*.45+q.z*.079);
  float granules=texture2D(map,plank*2.37).r;
  float streaks=texture2D(map,vec2((q.z+q.x*.17)*.38,q.y*.047)).r;
  vec2 sheet=abs(fract(plank*1.07)-.5);
  float form=1.-.23*(1.-smoothstep(.001,.009,min(sheet.x,sheet.y)));
  diffuseColor.rgb*=form*(.58+.35*granules+.31*streaks)*(.62+.38*smoothstep(.01,1.3,q.y));
  `).replace('#include <opaque_fragment>',`
   outgoingLight=outgoingLight/(1.+.6*max(0.,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))-.46));
   #include <opaque_fragment>`)
}
const ochre=std(0xb67931,.72),lightBox=basic(0xfff2d8)
const fascia=std(0x625749,.84)
for(let i=1392;i<=1488;i+=8){
 let a=-angle(i)
 const pier=(id,m,x,y,w,h,d,tilt=0)=>inst(id,cube,m,point(i,x,y),w,h,d,a,0,tilt)
 pier('granite',concrete,-8.93,2.95,1.02,6.23,1.12)
 pier('granite',concrete,-8.92,1.11,1.13,.21,1.27)
 pier('granite',concrete,-8.92,5.37,1.28,.52,1.34)
 pier('granite',concrete,-8.09,5.46,2.19,.68,1.08,.76)
 pier('granite',concrete,7.89,5.27,2.76,.65,1.12,-.79)
 pier('granite',concrete,0,5.991,19.25,.53,.81)
 pier('granite',concrete,8.69,2.76,.61,6.11,1.07)
 pier('warn',ochre,8.36,1.19,.046,.147,1.074)
 pier('stud',metal,8.34,1.57,.071,.24,.168)
 pier('railAmber',guide,8.295,1.57,.04,.131,.116)
 if(i<1488){
  let q=i+4,place=(id,m,x,y,w,h,d)=>inst(id,cube,m,point(q,x,y),w,h,d,-angle(q))
  place('granite',concrete,.28,6.58,19.8,.87,8.36)
  place('granite',concrete,-9.22,5.91,.76,1.23,8.29)
  place('parapet',fascia,-9.64,6.96,.19,.245,8.41)
  place('granite',concrete,8.94,3.04,.75,6.44,8.48)
  place('warn',ochre,8.53,1.19,.03,.147,8.34)
  place('parapet',fascia,8.52,.4,.054,.76,8.43)
  for(let k of [-1,1]){
   place('rail',metal,k*4.57,5.705,.085,.096,8.3)
   place('rail',metal,k*4.57,5.645,.455,.124,3.48)
   place('hoodLights',lightBox,k*4.57,5.568,.251,.067,3.22)
  }
  if(i%16===0)posts.push(q)
 }
}
posts.sort((a,b)=>a-b)
for(let i=0;i<L;i+=4){
 let h=2.69+1.67*sin(i*.27)+.81*cos(i*.19)
 let v=1+(i/4)%5
 inst('cliff'+v,()=>stone(v),rock,roadside(i,-7.42-.59*sin(i*.56),-h-1.48),2.6,h+1.09,3.03,-angle(i)+.37*sin(i*.441),.2,-.22,.75)
}
// Plant a sparse windbreak along the sea wall, allowing views between it.
for(let [i,h] of [[54,8.2],[62,9.45],[76,7.13],[81,6.4],[178,8.11],[188,7.4],[193,6.7],[207,9],[216,7.6],[332,10.8],[343,8.41],[358,8.7],[375,6.8],[550,7.9],[619,8.4],[630,7.43],[716,9],[735,8.2],[819,6.7],[935,9.4],[1048,8.47],[1082,7.44],[1249,7.46],[1270,8.32],[1365,7.6],[1374,8.95],[1527,7.75],[1539,9.4]]){
 let x=-6.57-rnd()*1.83
 inst('cliff2',()=>stone(2),rock,roadside(i,x,-3.91),1.9,4.9,4.2,-angle(i),0,0,.76)
 plant(i%2,i,x,-.67,h,h*.94)
 for(let j=0;j<5;j++){
  let a=j*2.4+i,b=.71+.074*sin(i*1.54+j*2)
  let q=roadside(i+cos(a)*h*.184,x+sin(a)*h*.187,-.68+h*b)
  inst('pineTuft',tuft,vegetation[0],q,h*.56,h*.31,h*.25,a,.12*cos(a),.19*sin(i+j),.92+.12*sin(i*5+j))
 }
 plant(2,i+.68,x+.91,-.79,h*.37);plant(2,i-1.4,x+.59,-1.14,h*.41)
}

for(let {g,m,trans,colors} of batches.values()){
for(let i=0;i<trans.length;i+=Math.max(16,Math.ceil(trans.length/20))){
let n=min(trans.length-i,Math.max(16,Math.ceil(trans.length/20))),mesh=new T.InstancedMesh(g,m,n)
for(let j=0;j<n;j++){mesh.setMatrixAt(j,trans[i+j]);mesh.setColorAt(j,colors[i+j])}
mesh.castShadow=m!==lit&&m!==stripe;mesh.receiveShadow=!vegetation.includes(m);scene.add(mesh)
}}
let reflectionPool=mesh(car,new T.PlaneGeometry(2.72,2.38),basic(0xff0011,{map:glows[0].material.map,blending:T.AdditiveBlending,transparent:true,opacity:.0,depthWrite:false}),0,.031,2.431,false)
reflectionPool.rotation.x=-pi/2
let shadows=document.createElement('canvas');shadows.width=shadows.height=256
let sh=shadows.getContext('2d');sh.filter='blur(10px)';sh.fillRect(37,22,182,214)
let shade=mesh(car,new T.PlaneGeometry(2.85,5.54),basic(0,{map:new T.CanvasTexture(shadows),transparent:true,opacity:.88,depthWrite:false}),0,.022,0,false);shade.rotation.x=-pi/2
const lampBloom=Array.from({length:10},()=>glow(scene,0,0,0,2.14,1.32,0xffbb77,.55))
let bulbs=Array.from({length:6},()=>{let l=new T.PointLight(0xffae57,0,19,1.54);scene.add(l);return l})
// Project a low-beam pattern. A shallow central lobe throws light down the
// road, with softer shoulders and a vertical cutoff above the lane.
const pixels=new Uint8Array(192*192*4)
for(let j=0;j<192;j++)for(let i=0;i<192;i++){
 let x=(i-95.5)/96,y=(j-95.5)/96
 const falloff=max(0,1-x*x)*clamp((.152-y+.036*x)*10,0,1)
 const core=.77*Math.exp(-((y-.022)**2/.0065+x*x/.125))
 const spread=.265*Math.exp(-((y+.059)**2/.024+x*x/.55))
 const near=.057*Math.exp(-((y+.19)**2/.065+x*x/.573))
 const v=Math.round(255*clamp((.006+core+spread+near)*falloff,0,1)),index=(j*192+i)*4
 pixels[index]=pixels[index+1]=pixels[index+2]=v;pixels[index+3]=255
}
let beamCookie=new T.DataTexture(pixels,192,192)
beamCookie.minFilter=beamCookie.magFilter=T.LinearFilter;beamCookie.needsUpdate=true
const beams=[-1,1].map(side=>{
 let l=new T.SpotLight(0xe9f5ff,0,106,.538,.65,.38)
 l.map=beamCookie;l.position.set(.642*side,.736,-1.996)
 l.target.position.set(1.21*side,-.166,-24)
 car.add(l,l.target);return l
})

const canopy=q=>clamp(min((q-1389)/12,(1490-q)/12),0,1)
let night=false,reflectNow=true
function lighting(){
dusk.value=night?1:0;grade.value=night?.024:1;sun.intensity=night?.38:3.27;sun.color.set(night?0x8fb6ff:0xffdfb0)
hemi.intensity=night?.389:1.72;hemi.color.set(night?0x6f91ed:0xd2e5ff)
skyMat.uniforms.east.value=maps[night?9:0];bay.value=maps[night?11:10];isle.value=maps[night?13:12];scene.background.set(night?0x040d21:0x4989d9)
scene.fog.color.set(night?0x071023:0xffe7dd);scene.fog.density=night?.009:.0047
for(let b of beams)b.intensity=night?166:0;for(let g of lampBloom)g.visible=night
for(let b of bulbs)b.intensity=night?49:0
}
lighting()
let suspension=0,bank=0,speed=0,s=0,x=0,heading=0,steer=0,side=0,mode=0,look=0,drag=false,paused=false,keys={},rpm=890,gear=0,lap=0,elapsed=0,sound=true,ac,gain,osc
let motor,slipSound=0,hitSound=0,load=0,boost=0
function engine(){
 if(ac){if(ac.state==='suspended')ac.resume();return}
 ac=new AudioContext({latencyHint:'interactive'})
 let cabinFilter=ac.createBiquadFilter();cabinFilter.type='lowpass';cabinFilter.Q.value=.28;cabinFilter.frequency.value=18300
 let mix=ac.createDynamicsCompressor()
 mix.threshold.value=-13;mix.knee.value=9;mix.ratio.value=4;mix.attack.value=.005;mix.release.value=.17
 gain=ac.createGain();gain.gain.value=0; // Short early reflections and two diffuse tails inside the rock gallery.
 const tunnelSend=ac.createGain();tunnelSend.gain.value=0
 const limiter=ac.createDynamicsCompressor()
 limiter.threshold.value=-10;limiter.knee.value=8;limiter.ratio.value=5;limiter.attack.value=.0027;limiter.release.value=.16
 mix.connect(limiter);mix.connect(tunnelSend);limiter.connect(cabinFilter);cabinFilter.connect(gain);gain.connect(ac.destination)
 for(let [offset,pan,decay,cutoff,amount] of [[.027,-.76,.24,5300,.31],[.046,.69,.26,4300,.32],[.092,-.48,.46,3350,.21],[.121,.49,.41,2800,.17]]){
  let delay=ac.createDelay(.23),f=ac.createBiquadFilter(),echo=ac.createGain(),out=ac.createGain(),st=ac.createStereoPanner()
  delay.delayTime.value=offset;f.type='lowpass';f.frequency.value=cutoff;f.Q.value=.38
  echo.gain.value=decay;st.pan.value=pan;out.gain.value=amount
  tunnelSend.connect(delay);delay.connect(f);f.connect(echo);echo.connect(delay);f.connect(out);out.connect(st);st.connect(limiter)
 }

 // Pan the engine toward the exhaust. Wind, skids, chassis noise and
 // impacts keep their own positions. Filter the engine through the body.
 const manifold=ac.createGain(),muffle=ac.createBiquadFilter(),spatial=ac.createStereoPanner()
 manifold.connect(muffle);muffle.connect(spatial);spatial.connect(mix)
 muffle.type='lowpass';muffle.frequency.value=17600;muffle.Q.value=.46
 // A quieter, filtered return from the rock face. Scale its delay with
 // distance to that side of the road and fade it out inside the gallery.
 const cliffEcho=ac.createDelay(.14),returnTone=ac.createBiquadFilter()
 const cliffPan=ac.createStereoPanner(),scatter=ac.createGain()
 cliffEcho.delayTime.value=.062;returnTone.type='bandpass';returnTone.frequency.value=723;returnTone.Q.value=.45
 scatter.gain.value=0
 muffle.connect(cliffEcho);cliffEcho.connect(returnTone);returnTone.connect(cliffPan);cliffPan.connect(scatter);scatter.connect(mix)

 // Each combustion bank repeats over two revolutions. Vary cylinder amplitudes and timing slightly.
 function bank(offset){
  let re=new Float32Array(129),im=new Float32Array(129)
  for(let n=2;n<129;n++){
   let level=(1-Math.exp(-n/4))*Math.exp(-n/32)
   for(let k=0;k<8;k++){
    let t=(k*2+offset+.053*sin(k*7.1+offset))/16
    let amplitude=level*(1+.23*cos(k*4.2)+.12*sin(k*3.77+offset))
    re[n]+=amplitude*cos(tau*n*t);im[n]+=amplitude*sin(tau*n*t)
   }
   if(n===4||n===6||n===10)im[n]+=2.4
  }
  return ac.createPeriodicWave(re,im)
 }
 const buffer=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate)
 let data=buffer.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 function voice(type,filter,hz,q,pan=0,bus=mix){
  let src,vol=ac.createGain(),eq=ac.createBiquadFilter(),stereo=ac.createStereoPanner()
  if(type==='noise'){src=ac.createBufferSource();src.buffer=buffer;src.loop=true}
  else {src=ac.createOscillator();if(typeof type==='string')src.type=type;else src.setPeriodicWave(type)}
  eq.type=filter;eq.frequency.value=hz;eq.Q.value=q;vol.gain.value=0;stereo.pan.value=pan
  src.connect(eq);eq.connect(vol);vol.connect(stereo);stereo.connect(bus);if(type==='noise')src.start(0,Math.random()*2);else src.start()
  return (level,pitch,cut,time=.034)=>{
   let t=ac.currentTime
   vol.gain.setTargetAtTime(level,t,time)
   if(src.frequency)src.frequency.setTargetAtTime(pitch,t,.018)
   else src.playbackRate.setTargetAtTime(pitch,t,.045)
   eq.frequency.setTargetAtTime(cut,t,.038)
  }
 }
 let l=voice(bank(0),'lowpass',1300,1,-.45,manifold),r=voice(bank(1),'lowpass',1300,1,.45,manifold)
 let bass=voice('triangle','lowpass',180,.4),grit=voice('noise','bandpass',140,.92),wind=voice('noise','lowpass',220,.5),road=voice('noise','bandpass',490,.57)
 let turbo=voice('sine','lowpass',4000,.3,.22),vent=voice('noise','bandpass',3200,1.2,-.38)
 let squeal=voice('noise','bandpass',1220,7),rub=voice('noise','bandpass',590,2),resonance=voice('sine','bandpass',1000,2),knock=voice('noise','lowpass',240,.6)
  function loop(id,pan,frequency,kind){
  let pcm=new Int16Array(Uint8Array.from(atob(sampleData[id]),c=>c.charCodeAt(0)).buffer)
  let buf=ac.createBuffer(1,pcm.length,22050)
  buf.copyToChannel(Float32Array.from(pcm,v=>v/32768),0)
  let src=ac.createBufferSource(),eq=ac.createBiquadFilter(),vol=ac.createGain(),st=ac.createStereoPanner()
  src.loop=true;src.buffer=buf;st.pan.value=pan;eq.type=kind;eq.frequency.value=frequency;eq.Q.value=.52;vol.gain.value=0
  src.connect(eq);eq.connect(st);st.connect(vol);vol.connect(id<3?manifold:mix);src.start()
  return (v,rate)=>{vol.gain.setTargetAtTime(v,ac.currentTime,.032);src.playbackRate.setTargetAtTime(rate,ac.currentTime,.023)}
 }
 let low=loop(0,0,450,'lowpass'),mainL=loop(1,-.38,155,'highpass'),mainR=loop(2,.38,153,'highpass'),skid=loop(3,-.21,540,'highpass'),slideR=loop(4,.18,380,'highpass')
 let body=voice('noise','bandpass',98,.76),bang=voice('noise','bandpass',570,1.25)

 // Pressure and inlet tones shift with load, with different resonances
 // on the two sides of the engine. Keep the idle a little uneven.
 const intake=voice(bank(.43),'bandpass',880,2.2,.09)
 const exhaustBass=voice(bank(.94),'bandpass',175,1.84,-.075,manifold)
 const liftHiss=voice('noise','bandpass',3510,2.8,.43)
 const wasteGate=voice('noise','bandpass',1150,1.63,-.31)
 const hissing=voice('noise','bandpass',3360,1.12)
 let ps=0,popTime=-1
 let impactPrev=0,roadTexture=voice("noise","bandpass",470,.8,-.35),gravelBed=voice("noise","highpass",790,.77,.39),scrape=voice("noise","bandpass",1485,.76),exhaustNote=voice("noise","bandpass",172,1.37,.2)
 let grindLeft=voice('noise','bandpass',700,2,-.69),grindRight=voice('noise','bandpass',1760,1,.67)
 const knockL=voice('noise','bandpass',145,1.14,-.66),knockR=voice('noise','bandpass',145,1.14,.66)
 let ring=voice('triangle','bandpass',1440,4.3,.53)
 let whineL=voice('sine','lowpass',3000,.52,-.31),whineR=voice('triangle','lowpass',2800,.55,.34)
 
 let transients=mix
 function transient(kind,hz,level,duration,pan,offset=0,bend=.51,filter=1.7){
  let node=kind==='noise'?ac.createBufferSource():ac.createOscillator()
  let f=ac.createBiquadFilter(),v=ac.createGain(),st=ac.createStereoPanner()
  const t=ac.currentTime+offset,rate=.92+Math.random()*.17
  st.pan.value=clamp(pan,-1,1);f.type=kind==='noise'?'bandpass':'lowpass'
  f.frequency.setValueAtTime(hz*rate*filter,t);f.frequency.exponentialRampToValueAtTime(max(30,hz*rate*filter*bend),t+duration)
  f.Q.value=kind==='noise'?1.22:.54
  if(kind==='noise'){node.buffer=buffer;node.playbackRate.value=rate}
  else {node.type=kind;node.frequency.setValueAtTime(hz*rate,t);node.frequency.exponentialRampToValueAtTime(hz*bend*rate,t+duration)}
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(max(.001,level),t+.002);v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  node.connect(f);f.connect(v);v.connect(st);st.connect(transients)
  if(kind==='noise')node.start(t,Math.random()*1.65);else node.start(t)
  node.stop(t+duration+.015)
 }
 exhaust.fire=(k,shift,pulses,limiting)=>{
  popTime=ac.currentTime
  transients=manifold
  const power=k*(.88+Math.random()*.24)
  const warm=clamp(exhaust.heat*1.15,.28,1)
  const side=Math.sign(sin(elapsed*11.9))
  const bite=limiting?.62:shift?.78:.93
  const base=(limiting?192:shift?119:148)*(.75+rpm/32000)
  const length=(limiting?.64:shift?.82:1.06)*(.81+.34*warm)
  transient('noise',1250+478*warm,.99*bite*power,.102*length,side*.14,0,.29,1.4)
  transient('noise',3390,.407*bite*power,.08*length,-side*.17,.003,.44,1.28)
  // The rev limiter chatters, a shift produces a deeper short thump,
  // and closing a hot throttle leaves a longer string of crackles.
  transient('sine',base,.54*power,.21*length,.03,0,.42)
  transient('noise',base*1.81,3.77*power,.286*length,-.12,0,.53,1.25)
  if(shift){
   transient('noise',780,.8*power,.132,.17,.017,.54,1.06)
   transient('triangle',91,.147*power,.207,-.1,.032,.56)
  }
  for(let j=0;j<pulses.length;j++){
   let d=pulses[j].delay,p=pulses[j].pan
   const amp=power*pulses[j].level*(.962+.52*warm)*(shift?.85:1)
   transient('noise',980+Math.random()*690,1.55*amp,.187,p,d,.262,.91)
   transient('noise',2500+Math.random()*910,.73*amp,.086,p*.79,d+.004,.45,1.3)
   transient('triangle',197,.274*amp,.151,p,d,.42,1.41)
   // A fast, quieter return from the nearest wall or the gallery roof.
   transient('noise',850,.265*amp,.149,Math.sign(x||1)*.57,d+.026+abs(x)*.003,.41,1.18)
  }
  transients=mix
 }
 function crash(amp){
  let side=impactSide||Math.sign(x),steel=side>0,p=side*.49,rate=.82+.26*Math.random()
  const k=amp*(.66+.53*amp)
  // Initial low kick, crumpled metal, then fragments and barrier resonance.
  transient('noise',310,3.45*k,.239*rate,p*.54,0,.45,.93)
  transient('sine',106,.67*k,.221,0,0,.44)
  transient('noise',2250,1.02*k,.171,p,.007,.31,1.04)
  transient('noise',745,1.07*k,.29,p,.039,.43,1.15)
  transient('triangle',steel?710:344,.125*k,.19,p,.043,.71)
  transient('noise',steel?1540:475,.74*k,.14,p,.074,.32)
  transient('sine',71,.26*k,.233,p*.29,.081,.69)
  if(steel)for(let j=0;j<3;j++)transient('sine',[710,1129,1688][j],k*.044/(1+j),.43/(1+.21*j),p,.04,.97)
  for(let i=0;i<3+amp*7;i++){
   let d=.05+Math.random()*.37
   transient('noise',(steel?2700:1160)*(.53+Math.random()),k*(.066+Math.random()*.33),.035+Math.random()*.057,p+Math.random()*.8-.4,d,.66)
  }
 }

 motor=(dt,t,bearing,inside,hood,far)=>{
  const texture=.47*sin(t*4.11)+.28*sin(t*6.743)+.25*sin(t*2.7+sin(t*3.83))
  const idle=clamp((1720-rpm)/870,0,1)
  hissing(vapor.level*clamp(vapor.age*4.-.81,0,1)*Math.exp(-vapor.age*.638)*.134,.98+texture*.067,2800+516*texture,.04)
  const cutAge=max(0,ac.currentTime-popTime)
  const fire=Math.exp(-cutAge*11.1)
  const revBreath=texture*(.0028+.011*idle)+.0029*sin(t*37)+.0031*sin(t*17.2)
  let hz=rpm/120*(1+revBreath),v=abs(speed),roll=min(1,v/46),pitch=hz*4
  const at=ac.currentTime,back=inside?1:hood?-.45:cos(bearing)
  cabinFilter.frequency.setTargetAtTime(inside?3510:18300,at,.083)
  manifold.gain.setTargetAtTime(inside?.94:hood?.79:(.893+.107*back)*(far?.899:1),at,.058)
  spatial.pan.setTargetAtTime(inside||hood?0:clamp(.29*sin(bearing),-.31,.31),at,.072)
  muffle.frequency.setTargetAtTime(inside?4710:hood?4380:5400+11900*max(0,back),at,.081)
  const burst=exhaust.air
  const closed=canopy(s)
  tunnelSend.gain.setTargetAtTime(closed*1.18,at,.076)
  cliffEcho.delayTime.setTargetAtTime(.062-x*.0056,at,.131)
  cliffPan.pan.setTargetAtTime(.61*cos(bearing+heading),at,.085)
  scatter.gain.setTargetAtTime((.118+.009*x)*(1.-closed)*(inside?.54:1),at,.096)
  if(shiftTime>0&&!ps)hitSound=max(hitSound,.058)
  ps=shiftTime
  const duck=1-fire*(freeRev?.58:.38)
  let a=(.065+.057*load+.012*roll)*(shiftTime>0?.46:1)*duck,cut=404+hz*13+load*1630
  cut*=1+.08*texture-.12*fire
  l(a,hz,cut);r(a*.91,hz*1.0013,cut*.91)
  bass(.049+load*.051,pitch,185+hz*1.8);grit(.45*load+.099,.65+hz*.011,105+hz*4.6)
  let q=rpm/8000,rough=.72+.14*sin(s*1.78)+.078*sin(s*5.9)+.052*sin(s*12.98)
  let gravelNoise=clamp((abs(x)-3.19-widening)*1.8,0,1)
  let growl=(.101+.486*load+.085*q)*(shiftTime>0?.16:1)*(.92+.12*rough+.048*sin(34*t)+.031*texture)*duck
  const torque=load*(.6+.8*boost)*(1.-fire*.58)
  const pulse=.54+.27*cos(7.8*t+texture)+.19*sin(17.6*t)
  const rpmRise=max(0,exhaust.gas-load)
  intake(.023+.053*torque+.047*rpmRise,hz*1.002,436+621*q+boost*545+83*texture)
  exhaustBass(.053+.074*torque+.011*pulse,hz*.999,83+98*q+14*texture+34*boost)
  liftHiss(burst*(.214+.13*pulse),.87+q*.55,2780+560*burst+133*texture,.016)
  wasteGate(burst*(.245+.165*sin(t*83)*sin(t*31)),.98+burst*.37,780+burst*1380+114*pulse,.012)
  let surge=load*(1-.33*boost)*(.71+.23*sin(t*87)+.12*sin(t*28))
  exhaustNote(surge*.71,.86+.37*q,135+219*q+18*sin(11*t))
  roadTexture(roll*rough*.54*(1-.32*closed),1.09+roll*.15,326+241*roll+71*sin(s*.4))
  gravelBed(roll*gravelNoise*.117,.67+roll,1780-1370*rough)
  
  let touch=grind*(.59+.41*roll),rail=wallNoise>0?touch:0,stone=wallNoise<0?touch:0
  scrape(.28*touch,.67+roll,970+553*rough,.019)
  grindRight(rail*(.39+.26*rough),.67+roll,1270+650*rough,.014)
  grindLeft(stone*(.65+.44*rough),.42+roll,510+420*rough,.021)
  ring(.038*rail,1180+129*sin(t*71)+130*rough,1330,.016)
  let rev=load*q*q*(.78+.61*boost)*(shiftTime>0?.21:1)
  whineL(.064*rev,hz*16.002,2630)
  whineR(.061*rev,hz*12.04,2810)
  
  low((.467+.133*load-.19*q+.032*texture)*duck,(.89+q*2.76)*(1+revBreath*.72))
  mainL(growl*(.865+.19*boost+.05*texture),(.235+q*.832)*(1+.005*sin(t*11)+.008*surge));mainR(growl*(.56+.27*(1-boost)+.1*rough-.061*texture),(.262+q*.938)*(1+.009*sin(t*6.3)-.006*surge))
  body(.26+load*.54,.72+q*.45,68+q*139)
  bang(hitSound*.99,.67,510+hitSound*575)
  const weightLeft=hubs[2].normal+hubs[0].normal
  skid(slipSound*(.37+.18*weightLeft),.745+.12*sin(t*4)+.1*roll+.023*texture)
  slideR(slipSound*(.44-.18*weightLeft),1.07+roll*.2-.026*texture)
  
  wind(.61*roll*roll*(1-.56*closed),.84+roll*.37,230+roll*490);road(.413*roll*(1-.19*closed),.59+roll,289+roll*236)
  // A damaged tire slaps once per turn. Pan it to the affected corner.
  const wobble=h=>h.flat*(.09+.79*pow(.5+.5*sin(h.phase),6))*min(1,v*.12)
  knockL(wobble(hubs[0])+wobble(hubs[2]),.72+roll,131+roll*108,.009)
  knockR(wobble(hubs[1])+wobble(hubs[3]),.79+roll,138+roll*105,.009)
  turbo(.013*boost,910+boost*2120,3500);vent(burst*.32,.88+.18*boost,1360+burst*1780+300*sin(t))
  let sh=slipSound,freq=800+188*sh+sin(t*41)*31+sin(t*75)*18
  squeal(sh*.245,1.13,freq+340);rub(sh*.316,.85,499+sh*167);resonance(sh*.016,freq,freq)
  if(hitSound>.22&&impactPrev<hitSound*.66)crash(hitSound);impactPrev=hitSound;knock(hitSound*3.2,.75,117+hitSound*270,.009);hitSound*=Math.exp(-dt*16)
  gain.gain.setTargetAtTime(sound&&!paused&&document.hasFocus()?.92:0,ac.currentTime,.025)
 }
}

// The floor receives separate additive light, so it stays flush through
// pitch, roll and crash reactions.
const floorFX=new T.Group()
scene.add(floorFX);floorFX.add(shade,reflectionPool)
const flames=makePlumes({car,floorFX,events:exhaust,grainMap,dusk,glow})
function throttle(dt){
 let gas=speed<-.1?(keys.KeyS||keys.ArrowDown?1:keys.padBrake||0):(keys.KeyW||keys.ArrowUp?1:keys.padDrive||0)
 if(shiftTime>0||impactCut>0)gas=0
 gas*=1-.43*clamp((wallTime-.09)*3,0,1)
 exhaust.tick(dt,gear,rpm,speed,gas,shiftTime>0,impactCut>0,freeRev,strain)
 load=exhaust.load;boost=exhaust.boost
 flames.update(speed,side,panelL.value.z,panelR.value.z)
 heatPulse.value.copy(flames.state.value)
}
// Lens elements sample the depth of the sun disk, so they disappear behind
// trees, the roof and the pillars, including while orbiting the car.
const lensSun=new Lensflare()
const disk=V(sin(-.588),.0934,-cos(-.588)).normalize()
const flares=[]
function element(texture,size,distance,r,g,b){
 let color=new T.Color().setRGB(r,g,b)
 let f=new LensflareElement(texture,1,distance,color)
 lensSun.addElement(f);flares.push([f,size])
}
let aperture=document.createElement('canvas');aperture.width=aperture.height=128
let aa=aperture.getContext('2d')
let radial=aa.createRadialGradient(64,64,0,64,64,61)
radial.addColorStop(0,'#ffffff07');radial.addColorStop(.79,'#ffffff16');radial.addColorStop(.89,'#ffffff24');radial.addColorStop(.93,'#ffffff39');radial.addColorStop(1,'#ffffff00')
aa.fillStyle=radial;aa.fillRect(0,0,128,128)
const orb=new T.CanvasTexture(aperture)
let blur=glows[0].material.map
element(blur,1.24,0,.201,.126,.063)
element(blur,.203,0,.26,.18,.083)
element(orb,.079,.384,.127,.057,.024)
element(blur,.081,.54,.014,.046,.035)
element(orb,.154,.77,.024,.048,.085)
element(blur,.251,.88,.036,.024,.016)
element(orb,.42,.893,.093,.043,.022)
scene.add(lensSun)
const targetSun=()=>{
 lensSun.position.copy(camera.position).addScaledVector(disk,198)
 lensSun.visible=!night
 for(let [flare,size] of flares)flare.size=renderer.domElement.height*size
}

const rearBloom=[],headBloom=[],reverseLamps=[]
for(let k of [-1,1]){
 rearBloom.push(glow(car,k*.361,.632,2.212,.87,.195,0xff0f0d,.1))
 rearBloom.push(glow(car,k*.428,.634,2.167,.79,.052,0xff3815,.1))
 headBloom.push(glow(car,k*.666,.57,-1.951,.71,.25,0xbadfff,.1))
 reverseLamps.push(glow(car,k*.731,lensY(.731),lensZ(.731)+.023,.235,.073,0xeaf6ff,0))
}
const lipGlow=glow(car,0,.624,2.257,1.97,.346,0xff0704,.2)
const redStrip=glow(car,0,.63,2.261,1.82,.06,0xff301d,.2)
for(const lamp of [...glows,...fronts,...rearBloom,...reverseLamps,...headBloom,lipGlow,redStrip])attachHalo(lamp)
const trailingPool=mesh(floorFX,new T.PlaneGeometry(2.49,4.3),basic(0xff1410,{map:glows[0].material.map,blending:T.AdditiveBlending,transparent:true,opacity:.0,depthWrite:false}),0,.029,3.08,false)
trailingPool.rotation.x=-pi/2
const badgeMap=fitWheels({wheels,mesh,base:enamel,polish:titanium,brakeRotor})
upperDeck({car,metal:enamel,facets:titanium,mesh,logo:badgeMap})
hardware({car,mesh,bodyMaterial,metal:enamel,facets:titanium,carbon,logo:badgeMap})
const instrumentPanel=cockpit({car,mesh,grade,grainMap,logo:badgeMap,probeTexture:reflection})
const tireAO=[]
for(let w of wheels){
 w.userData.hub=(w.position.z<0?0:2)+(w.position.x>0?1:0)
 w.userData.rest=w.position.clone()
 let a=mesh(floorFX,new T.PlaneGeometry(.66,1.3),basic(0x000000,{map:glows[0].material.map,transparent:true,opacity:.94,depthWrite:false}),w.position.x,.027,w.position.z,false)
 a.rotation.x=-pi/2;tireAO.push(a)
}
function lights(dt,a,p){
 floorFX.position.copy(p);floorFX.rotation.y=-a
 reverse.value=speed<-.18?1:0
 const stopping=max(pedalBrake,hand*.68)
 brakeGlow+=(stopping-brakeGlow)*relax(stopping>brakeGlow?46:13,dt)
 let brake=brakeGlow,dark=night?1:0
 const dx=camera.position.x-p.x,dz=camera.position.z-p.z
 const range=max(.01,Math.hypot(dx,dz))
 const viewX=(cos(a)*dx+sin(a)*dz)/range,viewZ=(-sin(a)*dx+cos(a)*dz)/range
 const towardBack=clamp((viewZ-.095)*1.89,0,1)
 const brakeFlare=brake*(.57+dark*.43)
 const rearHealth=clamp(1-.84*(panelL.value.z+panelR.value.z),.02,1)
 charge.value=clamp(charge.value+dt*(stopping*abs(speed)*.009-.086),0,1)
 // The running strip is dark red. Brake pressure lights the brighter core.
 tail.color.setRGB(.65+.66*brake,.002+.054*brake,.012+.014*brake)
 for(let i=0;i<glows.length;i++){
  let g=glows[i],side=g.position.x<0?panelL.value:panelR.value
  g.material.opacity=(.285+.42*dark+brakeFlare*1.09)*clamp(1.11-1.8*side.z,0,1)*towardBack
 }
 for(let i=0;i<2;i++){
  const corner=i===0?panelL.value:panelR.value
  const direction=i===0?-1:1
  const headFacing=clamp((-viewZ+viewX*direction*.47-.15)*1.82,0,1)*clamp((.53+viewX*direction)*4.3,0,1)
  const strength=clamp(1.12-corner.x*1.79,0,1)
  const rear=clamp(1.12-corner.z*1.85,0,1)*towardBack
  fronts[i].material.opacity=(.36+.67*dark)*strength*headFacing
  headBloom[i].material.opacity=(.18+.5*dark)*strength*headFacing
  reverseLamps[i].material.opacity=speed<-.22?.92*rear:0
  beams[i].intensity=night?166*strength:0
  beams[i].target.position.set(direction*(1.21+corner.x*4.6),-.166-corner.x*2.1,-24)
  rearBloom[2*i].material.opacity=(.19+dark*.31+brakeFlare*.98)*rear
  rearBloom[2*i+1].material.opacity=(.1+.27*dark+brakeFlare*.82)*rear
 }
 lipGlow.material.opacity=(.085+dark*.275+brakeFlare*.61)*rearHealth*towardBack*max(0,viewZ)
 redStrip.material.opacity=(.06+.16*dark+brakeFlare*.65)*rearHealth*towardBack*max(0,viewZ)**2
 reflectionPool.material.opacity=(.165+brake*.546)*(.22+dark*.78)*rearHealth
 trailingPool.material.opacity=(.18+brake*.61)*(.094+.59*dark)*rearHealth
}

// Single draw for hot flecks and one for bouncing pieces of trim.
const sparkLimit=178,fragmentLimit=60
let grains=Array.from({length:sparkLimit+fragmentLimit},()=>({life:0,pos:V(),vel:V(),spin:V()}))
let sparkCursor=0,fragmentCursor=0
const fleckGeo=new T.BufferGeometry()
const spPos=new T.BufferAttribute(new Float32Array(sparkLimit*6),3).setUsage(T.DynamicDrawUsage)
const spRGB=new T.BufferAttribute(new Float32Array(sparkLimit*6),3).setUsage(T.DynamicDrawUsage)
fleckGeo.setAttribute('position',spPos);fleckGeo.setAttribute('color',spRGB);fleckGeo.setDrawRange(0,0)
const flashes=new T.LineSegments(fleckGeo,new T.LineBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
const fragments=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),std(0xffffff,.71,.22),fragmentLimit)
fragments.count=0;fragments.frustumCulled=flashes.frustumCulled=false
flashes.renderOrder=5;scene.add(flashes,fragments)
const flashTint=[new T.Color(0x161926),new T.Color(0x616676),new T.Color(0x16489d),new T.Color(0xada289),new T.Color(0x39332a)]
const hot=glow(scene,0,0,0,1,.45,0xff943c,0)
let shock=0,push=0,nod=0,kickTime=8,shake=0,cameraLag=0,camInitialized=false,brakeGlow=0,travelFov=0
function repair(){
 panelL.value.set(0,0,0);panelR.value.set(0,0,0);hasScars.value=0
 marksL.value.set(0,0,0);marksR.value.set(0,0,0)
 shock=push=nod=shake=brakeGlow=travelFov=charge.value=0;kickTime=8;hot.material.opacity=0
 camInitialized=false;fleckGeo.setDrawRange(0,0);fragments.count=0
 for(let q of grains)q.life=0
 for(let w of wheels)w.rotation.x=w.rotation.y=w.rotation.z=0
}
function crumple(hit){
 let {force,e,r,l,velocity,s:where,grind:scrub}=hit
 let side=r<0?panelL.value:panelR.value,other=r<0?panelR.value:panelL.value
 const longitudinal=l>=0?'x':'z'
 if(force&&l>.64&&hit.shock>23){
  const level=clamp((hit.shock-23)/17,0,1)
  if(level>=vapor.level*.57){
   vapor.level=level
   vapor.age=vapor.next=0
   vapor.side=clamp(r*1.41,-1,1)
  }
 }
 // Normal speed governs crush depth. Scrubbing alone removes paint but
 // cannot collapse the structure as far as a high-speed direct strike.
 const pressure=force?crushAt(hit.shock):0,drag=scrub*(force?.075:.015)
 const broad=clamp((.88-abs(r))/.78,0,1)
 const marks=r<0?marksL.value:marksR.value,far=r<0?marksR.value:marksL.value
 const scour=e*(.048+.952*min(1,abs(velocity)/max(1,hit.shock*1.28)))
 if(force||!marks[longitudinal])marks[longitudinal]=scour
 if(pressure*broad>.02)far[longitudinal]=scour
 if(scrub>.07||pressure*(1-broad)>.03)marks.y=scour
 if(!force&&!marks.z)marks.z=scour
 const dent=(panel,zone,strike,rub)=>{
  const depth=panel[zone]
  panel[zone]=min(1,depth+strike*(1-depth)+rub*max(0,1-depth/.42))
 }
 dent(side,longitudinal,pressure,drag)
 dent(other,longitudinal,pressure*broad,0)
 dent(side,'y',pressure*.31*(1-broad),drag*1.4)
 if(!force||abs(l)<.5)dent(side,'z',0,drag*.79)
 hasScars.value=1
 if(force>0){
  shock=max(force,abs(shock)*Math.exp(-kickTime*7))
  push=Math.sign(r)*shock;nod=clamp(l*.56,-1,1)*shock;kickTime=0
 }
 const p=point(where,e*8.102,(e===1?.47:.34)+rnd()*.19),ang=angle(where),tx=sin(ang),tz=-cos(ang)
 const n=Math.floor((e===1?1:.56)*(force*84+scrub*9)),chips=Math.round(force*22+.48*scrub)
 for(let i=0;i<n+chips;i++){
  const ember=i<n
  let g=grains[ember?sparkCursor++%sparkLimit:sparkLimit+fragmentCursor++%fragmentLimit]
  let away=(.42+rnd()*4.43)*-e,across=velocity*(.06+rnd()*.74)+(rnd()-.5)*(3+force*12)
  g.pos.copy(p);g.pos.y+=rnd()*.13
  g.vel.set(tx*across-tz*away,(rnd()-.28)*(4.62+4.16*force),tz*across+tx*away)
  g.life=g.max=ember?.126+rnd()*.375:1.6+rnd()*1.53
  g.spin.set(rnd()*34,rnd()*25,rnd()*35)
  g.size=(.009+rnd()*.041)*(.56+force*.59)
  g.color=flashTint[Math.floor(rnd()*(e===1?3:5))]
 }
 if(n>1){hot.position.copy(p);hot.material.opacity=min(1,.17+force+scrub*.13);hot.scale.set(.55+force*.73,.26+force*.56,1)}
 const puffs=Math.ceil(force*(e>0?5:11)+scrub*(e>0?.4:1.8))
 for(let j=0;j<puffs;j++){
  let o=smoke.find(o=>!o.visible);if(!o)break
  let away=-(.48+2.68*rnd())*e,across=velocity*(.08+rnd()*.23)
  o.visible=true;o.position.copy(p);o.material.rotation=rnd()*tau;o.material.opacity=.16;o.scale.setScalar(.32)
  o.userData={dust:true,dir:V(tx*across-tz*away,rnd()*.54,tz*across+tx*away),life:.86+.12*rnd(),strength:.16+force*.81+scrub*.17,spin:rnd()*1.67-.82}
 }
}
function debris(dt){
 kickTime+=dt;hot.material.opacity*=Math.exp(-31*dt)
 for(let q of crashQueue)crumple(q)
 crashQueue.length=0
 let n=0,m=0
 for(let i=0;i<grains.length;i++){
  let g=grains[i]
  if(g.life<=0)continue
  let spark=i<sparkLimit
  let p=g.pos,v=g.vel;g.life-=dt;v.y-=dt*(spark?14:9.81);p.addScaledVector(v,dt)
  if(p.y<.029){
   p.y=.029;v.y=abs(v.y)*(spark?.49:.34);v.x*=.67;v.z*=.67
   g.spin.multiplyScalar(.63)
  }
  if(spark){
   let t=max(0,g.life/g.max),k=n++*2
   let length=min(.016,.38/max(1,v.length()))
   spPos.setXYZ(k,p.x,p.y,p.z)
   spPos.setXYZ(k+1,p.x-v.x*length,max(.026,p.y-v.y*length),p.z-v.z*length)
   spRGB.setXYZ(k,1.3*t,t*.79,t*t*.27);spRGB.setXYZ(k+1,.15*t,.017,0)
  }else{
   let t=g.max-g.life,k=max(.0001,min(1,g.life*3))*g.size
   dummy.position.copy(p);dummy.scale.set(k,k*.31,k*.52)
   dummy.rotation.set(t*g.spin.x,t*g.spin.y,t*g.spin.z)
   dummy.updateMatrix();fragments.setColorAt(m,g.color);fragments.setMatrixAt(m++,dummy.matrix)
  }
 }
 fleckGeo.setDrawRange(0,n*2);fragments.count=m
 if(n)spPos.needsUpdate=spRGB.needsUpdate=true
 if(m)fragments.instanceMatrix.needsUpdate=fragments.instanceColor.needsUpdate=true
 shake=shock*Math.exp(-kickTime*8.2)
}

let smoke=[],lastTrail=null,skidCursor=0
const trailCanvas=document.createElement('canvas');trailCanvas.width=128;trailCanvas.height=64
let pen=trailCanvas.getContext('2d')
for(let i=0;i<128;i++){
 let x=i/128,edge=clamp(min(x,1-x)*9,0,1),groove=abs(sin(x*pi*5))<.15?.39:1
 pen.fillStyle='rgba(255,255,255,'+edge*groove*(.5+.45*rnd())+')';pen.fillRect(i,0,1,64)
}
const maxSegments=1536
const tracksGeo=new T.BufferGeometry()
const vertices=new T.BufferAttribute(new Float32Array(maxSegments*12),3).setUsage(T.DynamicDrawUsage)
const fadeTrack=new T.BufferAttribute(new Float32Array(maxSegments*16),4).setUsage(T.DynamicDrawUsage)
let st=[],indices=[]
for(let i=0;i<maxSegments;i++){
 const k=i*4;st.push(0,0,1,0,0,1,1,1);indices.push(k,k+1,k+2,k+2,k+1,k+3)
}
tracksGeo.setAttribute('position',vertices);tracksGeo.setAttribute('color',fadeTrack);tracksGeo.setAttribute('uv',new T.Float32BufferAttribute(st,2));tracksGeo.setIndex(indices)
const tyreTracks=mesh(scene,tracksGeo,basic(0x100f11,{transparent:true,opacity:.62,map:new T.CanvasTexture(trailCanvas),vertexColors:true,depthWrite:false,side:T.DoubleSide}),0,0,0,false)
tyreTracks.renderOrder=1;tyreTracks.frustumCulled=false;tracksGeo.setDrawRange(0,0)
let trackAlpha=0,trackPrev=0
function putTrack(i,from,to,alphaA,alphaB){
 const k=4*(skidCursor++%maxSegments)
 for(let j=0;j<4;j++){
  const v=(j<2?from:to)[i*2+(j%2)]
  vertices.setXYZ(k+j,v.x,.019,v.z);fadeTrack.setXYZW(k+j,1,1,1,j<2?alphaA:alphaB)
 }
 tracksGeo.setDrawRange(0,min(maxSegments,skidCursor)*6)
 vertices.needsUpdate=fadeTrack.needsUpdate=true
}

let puffCanvas=document.createElement('canvas');puffCanvas.width=puffCanvas.height=128
let puffCtx=puffCanvas.getContext('2d')
for(let i=0;i<45;i++){
 let x=64+(rnd()-.5)*53,y=64+(rnd()-.5)*53,r=12+25*rnd(),g=puffCtx.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#ffffff68');g.addColorStop(.6,'#ffffff20');g.addColorStop(1,'#ffffff00')
 puffCtx.fillStyle=g;puffCtx.fillRect(0,0,128,128)
}
let puffMap=new T.CanvasTexture(puffCanvas)
// The small sprite pool is reserved for collision dust. Both tire plumes
// use a single instanced draw so their density can follow distance traveled.
for(let i=0;i<32;i++){
 let o=new T.Sprite(new T.SpriteMaterial({map:puffMap,depthWrite:false,transparent:true}))
 o.renderOrder=3;o.visible=false;scene.add(o);smoke.push(o)
}
const plumeCount=352
const wisps=Array.from({length:plumeCount},()=>({life:0,p:V(),dir:V(),opacity:0,angle:0,spin:0}))
let plumeCursor=0,plumeOffset=0
const square=new T.PlaneGeometry(1,1)
const plumeGeo=new T.InstancedBufferGeometry()
const plumePos=new T.InstancedBufferAttribute(new Float32Array(plumeCount*4),4).setUsage(T.DynamicDrawUsage)
const plumeStyle=new T.InstancedBufferAttribute(new Float32Array(plumeCount*4),4).setUsage(T.DynamicDrawUsage)
plumeGeo.setIndex(square.index)
plumeGeo.setAttribute('position',square.attributes.position);plumeGeo.setAttribute('uv',square.attributes.uv)
plumeGeo.setAttribute('plumePos',plumePos);plumeGeo.setAttribute('plumeStyle',plumeStyle)
plumeGeo.instanceCount=0
const plumeMat=new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{puff:{value:puffMap},wispsNoise:grainMap,dusk,lit:{value:0},pressure:{value:0}},
 vertexShader:`
 attribute vec4 plumePos,plumeStyle;
 varying vec2 st;
 varying float worldY;
 varying float fade,heat;
 varying vec2 shift;
 void main(){
  vec4 m=modelViewMatrix*vec4(plumePos.xyz,1.);
  shift=.228*plumeStyle.xy;
  vec2 q=position.xy;
  q=mat2(plumeStyle.x,plumeStyle.y,-plumeStyle.y,plumeStyle.x)*q;
  vec2 offset=q*plumePos.w*vec2(1.12,.88);
  m.xy+=offset;
  worldY=plumePos.y+dot(offset,viewMatrix[1].xy);
  fade=plumeStyle.z*smoothstep(.43,1.92,-m.z);
  heat=plumeStyle.w;st=uv;
  gl_Position=projectionMatrix*m;
 }`,
 fragmentShader:`
 uniform sampler2D puff,wispsNoise;
 varying vec2 shift;
 uniform float dusk,lit,pressure;
 varying vec2 st;
 varying float worldY;
 varying float fade,heat;
 void main(){
  // Feather at the road and through the turbulent edge. The warm light
  // only reaches fresh smoke still close to the outlets.
  float a=texture2D(puff,st).a;
  float billow=texture2D(puff,.5+(st-.5)*1.56).a;
  vec2 whorl=st+.039*sin(11.*st.yx+shift*32.);
  float field=.59*texture2D(wispsNoise,.024*whorl+shift).r;
  field+=.296*texture2D(wispsNoise,.054*whorl+shift.yx).r;
  field+=.114*texture2D(wispsNoise,.141*whorl-shift).r;
  a*=smoothstep(.012,.14,worldY)*(.92+.24*billow);
  a*=.35+1.247*smoothstep(.274,.724,field);
  vec3 tint=mix(vec3(.78,.831,.94),vec3(.178,.195,.254),dusk);
  tint*=.82+.24*smoothstep(.1,1.24,worldY);
  tint+=(vec3(.64,.012,.003)*lit+vec3(1.,.293,.05)*pressure)*heat*(.32+dusk*.66);
  float d=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+shift.y))-.5;
  gl_FragColor=vec4(tint,max(.0,a*fade+d/255.));
  #include <colorspace_fragment>
 }`
})
const plumes=mesh(scene,plumeGeo,plumeMat,0,0,0,false)
plumes.frustumCulled=false;plumes.renderOrder=3
function traceSmoke(from,to,len,a,intensity){
 const spacing=.221+.102*min(1,abs(speed)/48)
 // Interpolate between wheel footprints. A low frame rate will add more
 // samples per step, maintaining an even trail through a fast slide.
 for(;plumeOffset<len;plumeOffset+=spacing){
  for(let j of [0,2]){
   const w=wisps[plumeCursor++%plumeCount]
   const k=plumeOffset/len
   w.p.lerpVectors(from[j],to[j],k)
   const tire=hubs[2+(j>>1)]
   const shoulder=.15+(rnd()-.5)*.207
   w.p.x+=shoulder*cos(a);w.p.z+=shoulder*sin(a);w.p.y=.121+.112*rnd()
   const draft=.145+.136*rnd()
   w.dir.set((rnd()-.5)*1.13+speed*sin(a)*draft+side*cos(a)*.19,.55+.74*rnd(),
    (rnd()-.5)*1.23-speed*cos(a)*draft+side*sin(a)*.19)
   w.steam=false
   w.life=.81+.17*rnd()
   const loadFactor=clamp(.691+1.19*tire.normal-.179*tire.flat,.64,1.28)
   w.opacity=intensity*loadFactor*(.153+.067*rnd());w.angle=rnd()*tau;w.spin=rnd()*2.5-1.25
  }
 }
 plumeOffset-=len
}
function advectSmoke(dt){
 if(!plumeCursor)return
 let n=0
 const slow=Math.exp(-dt*1.77)
 for(const w of wisps){
  w.life=max(0,w.life-dt)
  if(!w.life)continue
  const p=w.p,age=1-w.life
  p.addScaledVector(w.dir,dt)
  w.dir.x*=slow;w.dir.z*=slow;w.angle+=w.spin*dt
  plumePos.setXYZW(n,p.x,p.y,p.z,w.steam?.214+1.78*age:.48+3.06*age)
  plumeStyle.setXYZW(n,cos(w.angle),sin(w.angle),w.opacity*w.life*(w.steam?.86+.14*w.life:w.life),w.steam?0:w.life**5)
  n++
 }
 plumeMat.uniforms.lit.value=brakeGlow
 plumeMat.uniforms.pressure.value=max(exhaust.left,exhaust.right)
 plumeGeo.instanceCount=n
 if(n)plumeStyle.needsUpdate=plumePos.needsUpdate=true
 else plumeCursor=0
}
// A short leak at the crushed radiator. The car and the existing air
// carry each puff away independently. The stream dies away with pressure.
const vapor={level:0,age:0,next:0,side:0}
function radiatorSteam(dt,p,a){
 if(!vapor.level)return
 vapor.age+=dt
 if(vapor.age>6.4){vapor.level=0;return}
 if(vapor.age<.24||vapor.age<vapor.next||!dt)return
 const age=vapor.age
 const pressure=vapor.level*Math.exp(-age*.432)*(1-Math.exp(-4.6*(age-.24)))
 vapor.next=age+.043-.019*pressure+.01*rnd()
 const flow=1.-.57*clamp(abs(speed)/26,0,1)
 const offset=.397*vapor.side+.057*sin(12*age)+.064*(rnd()-.5)
 const along=1.656+.095*rnd()
 const w=wisps[plumeCursor++%plumeCount]
 w.p.set(p.x+offset*cos(a)+along*sin(a),.724+.059*rnd(),p.z+offset*sin(a)-along*cos(a))
 w.dir.set(.14+.17*rnd()+.056*speed*sin(a),.77+.42*rnd()+.43*pressure,.091+.34*rnd()-.056*speed*cos(a))
 w.life=.948+.052*rnd()
 w.opacity=pressure*(.363+.092*rnd())*flow
 w.angle=tau*rnd();w.spin=3.6*(rnd()-.5)
 w.steam=true
}
function clearFX(){
 vapor.level=vapor.age=vapor.next=vapor.side=0
 tracksGeo.setDrawRange(0,0);trackAlpha=trackPrev=skidCursor=0;lastTrail=null
 plumeCursor=plumeOffset=plumeGeo.instanceCount=0
 for(let w of wisps)w.life=0
 for(let o of smoke)o.visible=false
}
function effects(dt,p,a){
 radiatorSteam(dt,p,a)
 advectSmoke(dt)
 for(let o of smoke)if(o.visible){
  let d=o.userData;d.life-=dt
  if(d.life<=0){o.visible=false;continue}
  o.position.addScaledVector(d.dir,dt);o.position.y+=1.19*dt
  o.material.rotation+=d.spin*dt;o.material.opacity=d.strength*d.life*d.life*.36
  o.material.color.set(d.dust?(night?0x897a6b:0xc4aa8f):(night?0x9597ac:0xfefbf3));o.scale.setScalar(.37+(1-d.life)*2.49)
 }
 const intensity=clamp((slipSound-.19)*1.39,0,1)*clamp((abs(speed)-2)*.34,0,1)
 trackAlpha+=(intensity-trackAlpha)*(1-Math.exp(-dt*12))
 if(trackAlpha<.018){lastTrail=null;trackPrev=0;return}
 let now=[-1,1].map(sign=>p.clone().add(V(sign*.854*cos(a)-1.36*sin(a),.019,sign*.854*sin(a)+1.36*cos(a))))
 const outer=V(.153*cos(a),0,.153*sin(a))
 let edge=now.flatMap(v=>[v.clone().sub(outer),v.clone().add(outer)])
 if(lastTrail){
  let len=edge[0].distanceTo(lastTrail[0])
  if(len<.055)return
  if(len<5){
   for(let i=0;i<2;i++){
    const loadFactor=clamp(.73+.93*hubs[i+2].normal,.71,1.16)
    putTrack(i,lastTrail,edge,trackPrev*loadFactor,trackAlpha*loadFactor)
   }
   if(intensity>.085)traceSmoke(lastTrail,edge,len,a,intensity)
  }
 }
 lastTrail=edge;trackPrev=trackAlpha
}

function reset(){clearPhoto();wingOpen=wingLock?1:0;pods.wing.rotation.x=0;clearDynamics();repair();exhaust.clear();load=boost=0;selected=1;netTravel=0;lastKm=lapTime=driftAngle=driftTime=driftFade=driftLength=orbitHeight=0;slipSound=hitSound=slide=bank=suspension=0;clearFX();reflectNow=true;yawRate=shiftTime=brakeHold=impactCut=gear=0;rpm=890;drag=false;speed=s=x=heading=steer=side=lap=look=0}
let padPrev=[],padYaw=0,orbitHeight=0,viewBack=0,metrics=false,clean=false,lastKm=0,driftBest=0,driftLength=0,driftFade=0,driftAngle=0,driftTime=0,displayFPS=60,lapTime=0,bestLap=0
// The wheel narrows the field of view at rest. Drag to orbit, or
// right-drag to frame a particular part. Pulling away releases the view.
let zoomWanted=1,zoomNow=1,panU=0,panV=0,panDrag=false
// Use a short outline of the actual shoulders. On a three-quarter view the
// nearer end otherwise leaves the frame well before the opposite end.
const shoulderProfile=[[-2.309,.429],[-2.109,.875],[-1.661,.993],[-1.18,1.01],[1.51,1.02],[2.108,.918],[2.285,.522]]
function centerPhoto(d,h,phi,pitch,fov){
 let l=0,r=0
 const c=cos(phi),s=sin(phi),dY=(h-.49)*sin(pitch)
 for(const [z,w] of shoulderProfile)for(let x=-w;x<=w;x+=w*2){
  const depth=(d+x*s-z*c)*cos(pitch)-dY
  const offset=(x*c+z*s)/max(1.12,depth)
  r=max(r,offset);l=min(l,offset)
 }
 return (r+l)/max(.8,4*camera.aspect*Math.tan(fov*pi/360))
}
function clearPhoto(){
 zoomWanted=zoomNow=1;inspect=false;panU=panV=0;panDrag=false
 if(camera.view?.enabled)camera.clearViewOffset()
}
function pauseReadout(){
 const set=(id,value)=>{document.getElementById(id).textContent=value}
 const label=v=>v?'On':'Off'
 set('lightState',night?'Night':'Day')
 set('stabilizer',label(stability))
 set('gearboxState',manual?'Manual':'Auto')
 set('viewState',['Chase','Distant','Hood','Cockpit'][mode])
 set('statState',label(metrics&&!clean))
 set('hudState',label(!clean))
 set('soundState',label(sound))
}
function action(code){
 switch(code){
 case 'KeyY':wingLock=!wingLock;document.getElementById('wingState').textContent=wingLock?'Raised':'Auto';break
 case 'KeyP':spray(colorIndex+1);break
 case 'KeyV':stability=!stability;clean=false;break
 case 'KeyG':manual=!manual;selected=max(1,gear);clean=false;break
 case 'KeyE':case 'KeyX':{
  if(!manual){manual=true;selected=max(1,gear)}
  const pick=clamp(selected+(code==='KeyE'?1:-1),1,7)
  const projected=speed/[0,22,35,49,65,82,100,116][pick]*7900
  if(pick!==selected&&projected<8000&&(pick<selected||projected>=1250)&&speed>=0){selected=pick;shiftTime=.086}
  clean=false;break
 }
 case 'KeyN':night=!night;lighting();reflectNow=true;break
 case 'KeyC':clearPhoto();mode=(mode+1)%4;look=orbitHeight=0;break
 case 'KeyB':motion=!motion;document.getElementById('blurState').textContent=motion?'On':'Off';break
 case 'KeyM':sound=!sound;break
 case 'KeyR':reset();break
 case 'Backspace':{
  // Rejoin on the current stretch. Only clean, uninterrupted laps count.
  let keep=[s,lap,lastKm,netTravel,lapTime];reset();[s,lap,lastKm,netTravel,lapTime]=keep;dirtyLap=true
  break
 }
 case 'KeyT':metrics=!metrics;clean=false;break
 case 'KeyH':clean=!clean;break
 case 'KeyF':if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen().catch(()=>{});break
 case 'Escape':paused=!paused;help.hidden=!paused;keys={};drag=panDrag=false
  if(paused)help.scrollTop=0
  break
 }
 if(paused)pauseReadout()
}
onkeydown=e=>{
 if(['Space','Backspace','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault()
 keys[e.code]=true;if(e.repeat)return;engine();action(e.code)
}
onkeyup=e=>keys[e.code]=false
onblur=()=>{keys={};drag=false;if(gain){gain.gain.cancelScheduledValues(ac.currentTime);gain.gain.setTargetAtTime(0,ac.currentTime,.018)}if(!paused&&abs(speed)>1)action('Escape')}
addEventListener('wheel',e=>{
 if(paused||abs(speed)>.6||abs(side)>.5)return
 if(mode>1)mode=0
 const d=e.deltaMode===1?e.deltaY*26:e.deltaY
 zoomWanted=clamp(zoomWanted*Math.exp(-d*.00143),1,4.5)
 inspect=zoomWanted>1.003
 if(!inspect)panU=panV=0
 e.preventDefault()
},{passive:false})
oncontextmenu=e=>{if(!paused&&inspect)e.preventDefault()}
ondblclick=()=>{if(!paused){clearPhoto();look=orbitHeight=0}}
onpointerdown=e=>{
 if(paused)return
 panDrag=e.button===2&&inspect;drag=true;engine()
 if(e.target.setPointerCapture)e.target.setPointerCapture(e.pointerId)
}
onpointermove=e=>{
 if(paused||!drag)return
 if(panDrag){
  panU=clamp(panU-e.movementX/(W*zoomNow),-.321,.321)
  panV=clamp(panV-e.movementY/(H*zoomNow),-.21,.21)
 }else{
  look+=e.movementX*.006/sqrt(zoomNow)
  orbitHeight=clamp(orbitHeight+e.movementY*.006/sqrt(zoomNow),inspect?-1.24:-.6,inspect?4.48:2.4)
 }
}
onpointerup=onpointercancel=()=>drag=false
function getPad(){
 let pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.mapping==='standard')
 if(!pad||!document.hasFocus()){keys.padDrive=keys.padBrake=keys.padSteer=keys.padHand=keys.padBack=padYaw=0;padPrev=[];return}
 let axis=a=>Math.sign(a)*max(0,(abs(a)-.095)/.905),btn=i=>pad.buttons[i]?.value||0
 let l=axis(pad.axes[0]||0)
 keys.padSteer=l*(.45+.55*abs(l));keys.padDrive=btn(7);keys.padBrake=btn(6);keys.padHand=btn(0)>.3;keys.padBack=btn(4)>.3;padYaw=axis(pad.axes[2]||0)*pi
 if(!ac&&(keys.padDrive||keys.padBrake||keys.padHand))engine()
 for(let [k,c] of [[1,'KeyR'],[2,'KeyN'],[3,'KeyC'],[9,'Escape'],[12,'KeyT'],[13,'KeyV'],[14,'KeyX'],[15,'KeyE'],[5,'KeyG'],[8,'Backspace'],[11,'KeyP']]){if(btn(k)>.5&&!padPrev[k])action(c);padPrev[k]=btn(k)>.5}
}
function feedback(dt){
 let angle=Math.atan2(side,max(abs(speed),1))*180/pi
 if(impactCut>0){driftFade=driftLength=driftTime=driftAngle=0}
 if(abs(angle)>8&&speed>7&&impactCut<=0){
  driftLength+=Math.hypot(speed,side)*dt;driftTime+=dt;driftFade=1.45
  driftAngle=max(driftAngle,abs(angle));driftBest=max(driftBest,driftLength)
 }else{
  driftFade=max(0,driftFade-dt)
  if(!driftFade){driftLength=driftTime=driftAngle=0}
 }
 if(lastKm<lap&&lapTime>10){if(!dirtyLap&&(!bestLap||lapTime<bestLap))bestLap=lapTime;lapTime=0;dirtyLap=false}
 lastKm=lap;if(speed||lapTime)lapTime+=dt
}
function telemetry(c,k){
 c.save();c.scale(k,k);c.shadowColor='#000';c.shadowBlur=5
 if(strain>.022){
  c.save();c.textAlign='right';c.font='bold 15px Segoe UI';c.fillStyle='#ffc174'
  let y=H/k-(!stability||manual?331:301)
  const warning=limp>.18?'POWER LIMITED':worstWheel>.43?'SUSPENSION DAMAGE':'DAMAGE'
  c.fillText(warning+'    /    '+(padPrev.length?'VIEW':'BACKSPACE')+' TO REPAIR',W/k-44,y)
  c.restore()
 }
 if(!stability||manual){
  c.save();c.font='bold 15px Segoe UI';c.fillStyle='#ffd184';c.textAlign='right'
  c.fillText([manual?'MANUAL':'',!stability?'STABILITY OFF':''].filter(Boolean).join('   /   '),W/k-46,H/k-298);c.restore()
 }
 if(metrics){
  c.fillStyle='#07101dd6';c.fillRect(40,37,304,178)
  c.fillStyle='#79d4ff';c.font='bold 14px Segoe UI';c.fillText('R I V I E R A     /     LIVE',58,65)
  c.fillStyle='white';c.font='16px Consolas'
  let time=t=>t?Math.floor(t/60)+'m '+(t%60).toFixed(2)+'s':'—'
  let lines=['LAP '+(lap+1)+'    '+time(lapTime)+(dirtyLap?'  *':''),'BEST     '+time(bestLap),'SLIP     '+(Math.atan2(side,max(1,abs(speed)))*180/pi).toFixed(1)+'°','DRIFT PB '+Math.round(driftBest)+' m',Math.round(displayFPS)+' FPS   '+renderer.domElement.width+' × '+renderer.domElement.height]
  lines.forEach((t,i)=>c.fillText(t,58,94+i*25))
 }
 if(driftFade>0&&driftLength>3){
  c.globalAlpha=min(1,driftFade*3);c.textAlign='center';c.fillStyle='white';c.font='italic bold 30px Segoe UI'
  c.fillText('DRIFT   '+Math.round(driftLength)+' m',W/(2*k),68)
  c.fillStyle='#cdeeff';c.font='bold 16px Segoe UI';c.fillText(driftTime.toFixed(1)+' s     /     '+Math.round(driftAngle)+'°',W/(2*k),97)
 }
 c.restore()
}

let netTravel=0,inspect=false,stability=true,manual=false,selected=1,slide=0,yawRate=0,shiftTime=0,brakeHold=0,impactCut=0
// Planar rigid body. The chassis has a pair of rounded ends. Their contact
// points can take independent impulses when the car rubs along a barrier.
let freeRev=false,revTime=0
let hand=0,pedalBrake=0,wheelLock=0,steerRoad=0,forceF=0,forceR=0,grind=0
let wallTime=0,dirtyLap=false,impactAge=5,grindTimer=0,crashQueue=[],impactLevel=0,impactSide=0,wallNoise=0
let strain=0,alignment=0
const crushAt=closing=>1-Math.exp(-.045*max(0,closing-1.35))
const relax=(rate,dt)=>1-Math.exp(-rate*dt)
// One damped vertical degree of freedom at each corner. The chassis follows
// the plane fitted through the four suspension heights. The tire contact
// stays on the road while the spring and damaged upright move separately.
const hubs=Array.from({length:4},(_,i)=>({
 end:i<2?1:-1,edge:i%2?1:-1,wear:0,velocity:0,travel:0,sag:0,flat:0,phase:0,
 normal:i<2?.2275:.2725,lateral:0,longitudinal:0,slip:0,capacity:0
}))
let limp=0,worstWheel=0,damperTime=0
const rollingRadius=h=>(h.end>0?.351:.359)-.021*h.flat
function powerAvailable(v){
 const power=1-.336*strain
 if(!limp)return power
 // Keep the car mobile at low speed after an exceptionally hard hit.
 return power*(1-.73*limp)*clamp((51-40*limp-v)*.22,0,1)
}
function shockAxle(closing,r,l,normal){
 const strength=clamp((closing-1.32)*.058,0,1)
 const intrusion=1-Math.exp(-max(0,closing-15.8)*.056)
 const overlap=clamp(1-abs(r)*1.15,0,1)
 const broadside=clamp(1-abs(normal)*6,0,1)
 // A straight frontal hit reaches both front wheels. A parallel slide into
 // the rail tends to involve both axles on the same side.
 for(const h of hubs){
  const struck=h.end*l>0?1:broadside*.91
  const portion=struck*(h.edge*r>=0?1:overlap)
  h.velocity=clamp(h.velocity+strength*(portion*1.91-.42),-1.18,2.32)
  h.wear+=(1-h.wear)*intrusion*portion
  worstWheel=max(worstWheel,h.wear)
 }
 damperTime=1.15
 limp=clamp((strain-.702)*3.35,0,1)
}
function settleHubs(dt){
 if(!damperTime&&!worstWheel)return
 damperTime=max(0,damperTime-dt)
 for(const h of hubs){
  const damage=h.wear
  const loss=clamp((damage-.35)*1.69,0,1)
  h.flat+=(loss-h.flat)*relax(1.95+loss*4.18,dt)
  h.phase+=(speed-h.edge*.86*yawRate)*dt/rollingRadius(h)
  // Spring stiffness and damping fall as the upright collapses.
  const spring=434-156*damage,damping=23.8-9.8*damage
  const thump=sin(h.phase)*h.flat*min(.006,abs(speed)*.00066)
  h.velocity+=(spring*(thump-h.travel)-damping*h.velocity)*dt
  h.travel=clamp(h.travel+h.velocity*dt,-.046,.061)
  h.sag=clamp(h.travel+.042*damage+.025*h.flat,-.039,.077)
  if(!damperTime&&!damage)h.velocity=h.travel=h.sag=0
 }
}
function clearDynamics(){
 freeRev=false;revTime=0
 strain=alignment=0
 limp=worstWheel=damperTime=0
 for(const h of hubs){
  h.wear=h.velocity=h.travel=h.sag=h.flat=h.phase=0
  h.longitudinal=h.lateral=h.capacity=h.slip=0
  h.normal=h.end>0?.2275:.2725
 }
 hand=pedalBrake=wheelLock=steerRoad=forceF=forceR=grind=0
 wallTime=0;dirtyLap=false;impactAge=5;grindTimer=wallNoise=impactLevel=impactSide=0;crashQueue.length=0
}
function barrier(dt){
 wallTime=max(0,wallTime-1.35*dt);impactAge+=dt;grindTimer-=dt;grind*=Math.exp(-12*dt);impactLevel*=Math.exp(-7.4*dt)
 if(abs(x)<5.68)return
 const e=Math.sign(x),sn=sin(heading),cs=cos(heading)
 const half=1.34,rx=1.035,rz=.911,envelope=Math.hypot(rx*cs,rz*sn)
 const limit=8.145-envelope-half*abs(sn)
 if(abs(x)<limit)return
 x=limit*e
 const r=e*rx*rx*cs/envelope,l=e*rz*rz*sn/envelope
 const inertia=1.82,steelSide=e>0
 let normal=speed*sn+side*cs,tangent=speed*cs-side*sn
 const edgeSpeed=abs(tangent),k=sn*e>=0?1:-1
 let worst=0,where=0,loadN=0
 const bounce=steelSide?.225:.14
 // Resolve the leading corner first. A second pass lets the opposite axle
 // share the load on a flat side hit. Friction acts at the point of contact.
 for(let pass=0;pass<2;pass++){
  for(let j=0;j<2;j++){
   const longitudinal=l+(j?-k:k)*half
   const cross=r*cs+longitudinal*sn,along=longitudinal*cs-r*sn
   if(j&&abs(x)+e*cross<8.142)continue
   const closing=e*(normal+along*yawRate)
   if(closing<=0)continue
   const slip=tangent-cross*yawRate
   const restitution=pass===0?bounce*clamp((closing-.5)/3,0,1)/(1+closing*.036):0
   let mu=(steelSide?.24:.4)*clamp(abs(slip)*.8,0,1)
   // Friction and the normal impulse produce opposing moments on glancing hits.
   let coupling=clamp(mu*Math.sign(slip)*e*along*cross/inertia,-.4,.4)
   let jn=(1+restitution)*closing/(1+along*along/inertia-coupling)
   let jt=clamp(-(slip+cross*e*along*jn/inertia)/(1+cross*cross/inertia),-jn*mu,jn*mu)
   normal-=e*jn;tangent+=jt;yawRate-= (e*along*jn+cross*jt)/inertia
   yawRate=clamp(yawRate,-4.2,4.2);loadN+=jn
   if(closing>worst){worst=closing;where=longitudinal}
  }
 }
 // Drag from the rail and rough stone is small on a glancing brush.
 wallTime=min(.72,wallTime+2.35*dt);const rub=clamp((wallTime-.045)*4,0,1);tangent*=Math.exp(-dt*((steelSide?.16:.21)+rub*(steelSide?.39:.47)));if(wallTime>.18&&edgeSpeed>2)dirtyLap=true
 speed=tangent*cs+normal*sn;side=normal*cs-tangent*sn
 grind=max(grind,clamp((edgeSpeed-1)/15,0,1)*(.32+.68*clamp(loadN/(dt*10),0,1)))
 wallNoise=e
 const force=clamp((worst-.85)/13.5,0,1)
 const strike=worst>1.32&&(impactAge>.094||force>impactLevel+.22)
 if(strike){
  dirtyLap=true;impactAge=0;impactSide=e;impactLevel=force
  impactCut=max(impactCut,min(.76,.058+worst*.031))
  // Only a severe impact bends the running gear. A corner strike pulls
  // toward that side, a head-on impact adds symmetric drag and power loss.
  const shock=1-Math.exp(-max(0,worst-12.5)*.047)
  strain+=shock*(1-strain)
  alignment=clamp(alignment+shock*r*(where>0?1:.35),-1,1)
  shockAxle(worst,r,where,sn)
  hitSound=max(hitSound,.13+sqrt(force)*.87)
  forceF*=.35;forceR*=.35;slide*=.48
  for(const h of hubs)h.lateral*=.35
 }
 if(strike||grindTimer<0&&grind>.21){
  if(crashQueue.length<16)crashQueue.push({e,r,l:where,s:s+where*cs-r*sn,force:strike?force:0,velocity:tangent,grind,angle:heading,shock:worst})
  grindTimer=.046
 }
}
function physics(dt){
const forward=keys.KeyW||keys.ArrowUp?1:keys.padDrive||0,back=keys.KeyS||keys.ArrowDown?1:keys.padBrake||0,hb=!!(keys.Space||keys.padHand)
const d=Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft))||(keys.padSteer||0)
let v=abs(speed),dir=Math.sign(speed)
const shoulder=clamp((abs(x)-6.57)/.72,0,1)
let mu=1-.19*shoulder*shoulder
hand+=((hb?1:0)-hand)*relax(hb?29:8.9,dt)
wheelLock+=(hand*hand-wheelLock)*relax(hb?24:10,dt)
const steeringSlip=Math.atan2(side,max(v,5))
const counter=steeringSlip*d>0
const rate=d?(counter?10.1+2.8*slide:7+.92*slide):11.7
steer+=(d-steer)*relax(rate,dt)
const baseLock=.495/(1+.0108*v*v)
const catching=clamp(steeringSlip*steer*15,0,1)
const extraLock=min(.725-baseLock,abs(steeringSlip)*(.54+1.39*catching)*min(1,slide*2+.25))
const targetSteer=steer*(baseLock+extraLock)
steerRoad+=(targetSteer-steerRoad)*relax(33,dt)
const delta=steerRoad+alignment*.009*clamp(v*.21,0,1)/(1+.00069*v*v)
// With the car stopped, the handbrake opens the clutch. Feed the
// throttle to free-rev, release it to hear the overrun, or drop the
// handbrake to launch. A soft limiter gently oscillates near redline.
freeRev=hb&&v<.32&&abs(side)<.32&&!back&&impactCut<=0
revTime=freeRev&&forward>.90?revTime+dt:0
if(freeRev){speed=0;v=0;dir=0}
let braking=(back&&speed>.045)||(forward&&speed<-.045)
pedalBrake+=((braking?(speed>0?back:forward):0)-pedalBrake)*relax(braking?28:16,dt)
if(braking)brakeHold=.22
else brakeHold=max(0,brakeHold-dt)


const limits=[0,22,35,49,65,82,100,116]
let g=gear
if(speed<-.12)g=-1
else if(manual){
 // Anti-stall downshifts, as in a paddle-controlled dual-clutch transmission.
 while(selected>1&&v*7900/limits[selected]<930){selected--;shiftTime=max(shiftTime,.053)}
 g=selected
}
else if(v<.12)g=0
else {
 g=max(1,g)
 if(g<7&&v>=limits[g]){g++;shiftTime=.086}
 if(g>1&&v<limits[g-1]*.86){g--;shiftTime=.064}
}
gear=g;shiftTime=max(0,shiftTime-dt)
let targetRPM=clamp(v/(g<0?18:limits[max(1,g)])*7900,890,8000)
if(!braking){
 const pedal=speed<-.12?back:forward
 const freeRPM=890+(g<0?1280:2310)*pow(pedal,.89)
 const blend=clamp((targetRPM-890)/max(1,freeRPM-890),0,1)
 targetRPM=max(targetRPM,freeRPM-125*blend*(1-blend))
}
if(freeRev){
 targetRPM=890+(6320+227*sin(revTime*34)+118*sin(revTime*54))*pow(forward,.83)
 if(!manual)gear=0
}
rpm+=(targetRPM-rpm)*(1-Math.exp(-dt*(freeRev?(targetRPM>rpm?6.25:4.34):13)))
let drive=freeRev||braking||brakeHold>0?0:forward?forward*min(11.45,491/max(v,1)):back?-5.4*back:0
if(manual&&drive>0){
 let pct=v/limits[selected]
 let torque=min(1,(.45+pct*1.76)*min(1,35/limits[selected]))
 drive*=selected===1?1:torque
 if(pct>1.007)drive=0
 else if(pct>.966)drive*=max(0,(1.007-pct)/.041)
}
impactCut=max(0,impactCut-dt)
drive*=clamp(1-impactCut*7.5,0,1)*(shiftTime>0?.22:1)*(1-.84*hand)*(1-.42*clamp((wallTime-.09)*3,0,1))*powerAvailable(v)
let stop=max(13.1*pedalBrake,(forward?4.85:8.66)*hand,drive?.15:.63)
stop+=(strain+worstWheel*.54)*min(.95,v*.067)
if(manual&&!forward&&!back&&!hb&&speed>1)stop+=1.42*pow(v/limits[selected],2)
const aero=.00036*v*v
let ax=clamp(drive-dir*stop,-13.3*mu,13.3*mu)
const share=braking?.65:stability?.39:.43
// Drive, brake and drag forces act at each contact patch. At a damaged
// corner braking is less effective, and a deflated tire adds drag even
// while coasting. Their left-right differences also create a yaw moment.
let netAx=0,splitMoment=0
for(const h of hubs){
 const fraction=.5*(h.end>0?share:1-share)
 const loss=(braking?.46:.156)*h.wear+(braking?.195:.074)*h.flat
 const drag=dir*min(1,v*.32)*(.037*h.wear+.079*h.flat)
 h.longitudinal=ax*fraction*(1-loss)-drag
 netAx+=h.longitudinal
 splitMoment-=h.edge*.86*h.longitudinal
}
ax=netAx
let next=speed+dt*(ax-dir*aero)
if(dir&&Math.sign(next)!==dir&&(braking||hand>.1||!drive))next=0
speed=clamp(next,-18,116)
let frontLoad=clamp(.455-ax*.016,.29,.69)
let grip=(12.65+.00064*v*v)*mu
let beta=Math.atan2(side,max(v,3))
// Handbrake pressure, the existing slip angle and throttle all influence
// how the rear axle regains traction after the driver releases the lever.
let initiating=clamp((abs(steer)-.04)*4,0,1)*clamp((v-4)*.36,0,1)*hand
if(initiating>slide)slide+=(initiating-slide)*relax(15,dt)
else {
 let sustained=forward*clamp((abs(beta)-.065)*7.4,0,1)*clamp((v-5)*.2,0,1)
 slide=max(initiating,slide-dt*(v<6?5:1.19-(stability?.89:.34)*sustained))
}
// Load moves to the outside tires with lateral acceleration. Compute the
// contact speed and slip separately for each wheel. The lateral budget
// shrinks under braking, power or a locked handbrake. A weak tire loses
// capacity and steering response before the other tire on its axle.
const transfer=clamp((forceF+forceR)*.040,-.58,.58)
const rearScale=(1-(stability?.29:.21)*slide)*(1-.63*hand)
const response=relax(clamp(v*2.2,25,66),dt)
const signForward=clamp(speed*.26,-1,1)
let slipF=0,slipR=0
forceF=forceR=0
for(const h of hubs){
 const front=h.end>0,weight=.5*(1-h.edge*transfer)
 h.normal=(front?frontLoad:1-frontLoad)*weight
 const rolling=abs(speed-h.edge*.86*yawRate)
 const toe=signForward*h.edge*h.wear*(front?.032:-.018)
 h.slip=(front?signForward*delta:0)+toe-Math.atan2(side+(front?1.48:-1.23)*yawRate,max(rolling,4))
 const adhesion=(1-.39*h.wear-.13*h.flat)*(1+.057*h.edge*transfer)
 const peak=h.normal*grip*adhesion*(front?1:rearScale)
 // Traction control and ABS distribute more demand to the loaded tire.
 const demand=h.longitudinal*2*weight
 h.capacity=peak*sqrt(max(front?.13:.1,1-(demand/peak)**2))
 const stiffness=(front?108:123)*weight*(1-.31*h.wear-.22*h.flat)
 const fy=h.capacity*Math.tanh(stiffness*h.slip/h.capacity)
 h.lateral+=(fy-h.lateral)*response
 if(front){forceF+=h.lateral;slipF+=weight*h.slip}
 else{forceR+=h.lateral;slipR+=weight*h.slip}
}
const fyF=forceF,fyR=forceR
const frontLat=fyF*cos(delta)
if(v>2)speed-=fyF*sin(delta)*dt
let yawAcc=(1.48*frontLat-1.23*fyR+splitMoment)/1.73-yawRate*((stability?.73:1.45)-hand*.44)
const assist=stability?clamp((impactAge-.12)/.32,0,1):0
yawAcc+=assist*slide*(-yawRate*1.62+beta*2.16+Math.sign(beta)*clamp((abs(beta)-.44)*10,0,1)*2.9)
yawRate+=yawAcc*dt
if(assist&&v>5){
 const maxYaw=grip/v+slide*.77+hand*.39
 yawRate+=(clamp(yawRate,-maxYaw,maxYaw)-yawRate)*relax(22,dt)*assist
 side*=Math.exp(-dt*assist*(1.1-.96*slide)*(1-hand))
}
// Rotate the velocity vector into the new chassis frame without adding energy.
let phi=yawRate*dt,sv=side+(frontLat+fyR)*dt
side=sv*cos(phi)-speed*sin(phi)
speed=speed*cos(phi)+sv*sin(phi)
if(v<5){
 const a=(1-v/5)*relax(36,dt)*clamp(impactAge*5,.12,1)
 yawRate+=(speed*Math.tan(delta)/2.71-yawRate)*a;side+=(yawRate*1.23-side)*a
}
if(abs(speed)<.052&&abs(side)<.13&&abs(yawRate)<.21&&(!drive||brakeHold>0||hand>.48)){
 speed=side=yawRate=forceF=forceR=0
 for(const h of hubs)h.lateral=0
}
let scrub=clamp((max(abs(slipR)*1.1,abs(slipF))-.063)*5,0,1)
slipSound+=((max(hand,scrub))*min(1,Math.hypot(speed,side)/8)-slipSound)*relax(13,dt)
const ds=(speed*cos(heading)-side*sin(heading))*dt/(1-x*(angle(s+.5)-angle(s-.5)))
x+=(speed*sin(heading)+side*cos(heading))*dt
heading+=yawRate*dt-(angle(s+ds)-angle(s));s+=ds
barrier(dt)
settleHubs(dt)

netTravel+=ds
if(netTravel>=L-1e-7){lap++;netTravel-=L}
if(s>=L)s-=L;if(s<0)s+=L
for(let w of wheels){
 const h=hubs[w.userData.hub],toe=h.edge*h.wear
 w.rotation.order="YZX";w.rotation.x-=(speed-yawRate*w.position.x)*dt/rollingRadius(h)*(h.end>0?1:1-wheelLock)
 w.rotation.y=(h.end>0?-delta:0)-toe*.133*h.end
 w.rotation.z=toe*(.203+.033*sin(h.phase))
}
suspension+=(clamp(ax*.00095,-.014,.011)-suspension)*min(1,dt*9)
bank+=((fyF+fyR)*.00135-bank)*min(1,dt*8)

if(!drag&&!inspect)look*=Math.exp(-dt*4)
}


let hudEmpty=false
function overlay(){
let c=ctx,k=min(W/1672,H/941)
if(clean||(mode===3&&strain<=.022&&stability&&!manual&&!metrics&&!(driftFade>0&&driftLength>3))){
 if(!hudEmpty)c.clearRect(0,0,W,H)
 hudEmpty=true;return
}
hudEmpty=false;c.clearRect(0,0,W,H);telemetry(c,k);if(mode===3)return;c.save();c.scale(k,k);c.translate(W/k-161,H/k-144)
c.shadowColor='#000';c.shadowBlur=5;c.fillStyle=c.strokeStyle='white';c.textAlign='center';c.lineCap='butt'
function line(x,y,X,Y,w,color='white'){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
let start=pi-.207,end=tau+.207
for(let i=0;i<=32;i++){let a=start+(end-start)*i/32,col=i>=27?'#ff302b':'white',r=i%4?119:110
line(r*cos(a),r*sin(a),129*cos(a),129*sin(a),i%4?1:2,col)
if(i%4===0){c.font='italic bold 19px Arial';c.fillText(i/4,101*cos(a),101*sin(a)+6)}
if(i<32){c.strokeStyle=col;c.lineWidth=i>=26?4:2;c.beginPath();c.arc(0,0,129,a,a+(end-start)/32);c.stroke()}}
let a=start+(end-start)*rpm/8000
let grad=c.createLinearGradient(0,0,102*cos(a),102*sin(a));grad.addColorStop(0,'#fff1');grad.addColorStop(1,'white');line(0,0,102*cos(a),102*sin(a),3,grad)
c.font='italic 13px Arial';c.fillText('x1000 RPM',0,-51)
c.font='italic bold 65px Arial';c.fillText(String(Math.round(Math.hypot(speed,side)*3.6)).padStart(3,'0'),-29,79)
c.font='italic 18px Arial';c.fillText('K M / H',-31,106);line(60,30,41,107,1,'#ffffffa0');c.font='italic 44px Arial';c.fillText(gear===-1?'R':gear||'N',88,87)
c.restore();c.save();c.scale(k,k);c.translate(132,H/k-102)
let pos=point(s),ang=angle(s),map=t=>{let p=point(s+t).sub(pos);return [(p.x*cos(ang)+p.z*sin(ang))*1.25,(p.z*cos(ang)-p.x*sin(ang))*.66]}
c.shadowColor='black';c.shadowBlur=5;c.strokeStyle='#fffffff0';c.lineWidth=4;c.lineJoin='round';c.beginPath()
for(let t=-80;t<=220;t++)c.lineTo(...map(t));c.stroke()
if(L-s<=220){let [X,Y]=map(L-s);line(X,Y,X,Y-21,2)
for(let i=0;i<5;i++)for(let j=0;j<3;j++){c.fillStyle=(i+j)%2?'#131315':'white';c.fillRect(X+i*4,Y-21+j*4,4,4)}
}
c.translate(x*1.25,0);c.rotate(heading);c.fillStyle='white';c.beginPath();c.moveTo(0,-16);c.lineTo(13,11);c.lineTo(0,6);c.lineTo(-13,11);c.fill()
c.restore()
}
// Short velocity-dependent shutter effect around the periphery. Skip the
// copy on slow hardware, in a photo orbit, at rest or when disabled.
let motion=true
const film=new T.Scene(),screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
const filmUniforms={seen:{value:null},travel:{value:new T.Vector2()},shutter:{value:0},view:{value:0},proportion:{value:1.78}}
const quad=new T.ShaderMaterial({uniforms:filmUniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 coord;
 void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`
 uniform sampler2D seen;
 uniform vec2 travel;
 uniform float shutter,view,proportion;
 varying vec2 coord;
 void main(){
  vec2 d=coord-travel,center=(coord-vec2(.5,.333))*vec2(proportion,1.);
  float norm=length(center*vec2(.88,1.25));
  float clear=view>1.5?smoothstep(.222,.314,coord.y):smoothstep(.347,.48,norm*(view>.5?1.15:1.));
  float road=max(0.,(.61-coord.y)*1.52),lateral=abs(coord.x-.5);
  float depth=max(road,1.38*lateral*lateral)*smoothstep(.13,.44,length(d));
  depth*=1.-smoothstep(.57,1.,coord.y)*.8;
  vec2 shift=d*(clear*depth*shutter);
  vec3 centerSample=texture2D(seen,coord).rgb;
  if(dot(shift,shift)<.00000028){gl_FragColor=vec4(centerSample,1.);return;}
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))));
  vec2 delta=(grain-.5)*shift*.086;
  vec3 color=centerSample*2.;
  for(int j=1;j<=4;j++){
    vec2 stepV=shift*(float(j)*.12);
    color+=textureLod(seen,coord+stepV+delta,0.).rgb+textureLod(seen,coord-stepV+delta,0.).rgb;
  }
  gl_FragColor=vec4(color*.1,1.);
 }`})
const filmPlane=mesh(film,new T.PlaneGeometry(2,2),quad,0,0,0,false)
filmPlane.frustumCulled=false
function exposure(camMode,a,ca,vel){
 if(inspect||mode===3||!motion||vel<.115||drag||abs(look)>.03||abs(padYaw)>.03||renderScale<.82||keys.KeyQ||keys.padBack)return
 let w=renderer.domElement.width,h=renderer.domElement.height,m=filmUniforms,tex=m.seen.value
 if(!tex||tex.image.width!==w||tex.image.height!==h){
  if(tex)tex.dispose()
  tex=m.seen.value=new T.FramebufferTexture(w,h);tex.minFilter=tex.magFilter=T.LinearFilter
 }
 renderer.copyFramebufferToTexture(tex)
 let flow=clamp(wrapAngle(a-ca+Math.atan2(side,max(abs(speed),4))),-.53,.53)
 m.travel.value.set(.5+.48*Math.tan(flow)/camera.aspect,.64)
 m.shutter.value=(vel-.115)*.065
 m.view.value=camMode;m.proportion.value=camera.aspect
 renderer.render(film,screenCam)
}
function wrapAngle(a){return Math.atan2(sin(a),cos(a))}

let wingLock=false,wingOpen=0
function airBrake(dt,brake){
 // At rest the wing sits below the deck seam. The supports retract with
 // the blade so the joint never floats free during braking or deployment.
 const v=abs(speed)
 const lift=wingLock?1:max(T.MathUtils.smoothstep(v,9,24)*(1-.63*T.MathUtils.smoothstep(v,73,104)),brake*T.MathUtils.smoothstep(v,6,16))
 wingOpen+=(lift-wingOpen)*relax(lift>wingOpen?(brake>.4?8.3:4.25):2.79,dt)
 const shift=1-wingOpen
 pods.wing.position.set(0,.977968-.265*shift,2.160668-.232*shift)
 pods.wing_struts.position.set(0,-.265*shift,-.232*shift)
 const pitch=-(.052*wingOpen+T.MathUtils.smoothstep(v,6,44)*brake*.652)
 pods.wing.rotation.x+=(pitch-pods.wing.rotation.x)*relax(8,dt)
 pods.wing.visible=pods.wing_struts.visible=wingOpen>.013
}
// Fill a second cube over three frames, holding the probe at one point.
// Paint and mirrors see the new image only after every face is ready.
const faceOrder=[0,4,1,2,5,3]
let nextFace=0
function reflections(p,immediate){
 const target=probe.renderTarget
 car.visible=floorFX.visible=lensSun.visible=renderer.shadowMap.autoUpdate=false
 if(immediate||!nextFace){
  nextFace=0
  probe.position.copy(p).y=1.34
  probe.updateMatrixWorld()
 }
 if(immediate){
  target.texture.mipmapsAutoUpdate=true
  probe.update(renderer,scene)
  nextFace=6
 }else{
  for(let j=0;j<2;j++){
   const i=faceOrder[nextFace++]
   target.texture.mipmapsAutoUpdate=nextFace===6
   renderer.setRenderTarget(target,i)
   renderer.render(scene,probe.children[i])
  }
  renderer.setRenderTarget(null)
 }
 if(nextFace===6){
  reflection.value=target.texture
  probe.renderTarget=target===rt?rtBack:rt
  nextFace=0
 }
 renderer.shadowMap.autoUpdate=car.visible=floorFX.visible=true
}
let last=performance.now(),frame=0,probeS=-100,probeTime=0
function draw(t){
requestAnimationFrame(draw);if(frame>80)monitorPerformance(t-last);let dt=min(.06,(t-last)/1000);last=t
getPad();if(dt>0)displayFPS+=(1/dt-displayFPS)*min(1,dt*2)
if(!paused){elapsed+=dt;const steps=max(1,Math.ceil(dt*360));for(let j=0;j<steps;j++)physics(dt/steps);feedback(dt)}
if(inspect&&(abs(speed)>.52||abs(side)>.52||keys.KeyQ||keys.padBack)){
 inspect=false;zoomWanted=1;panU=panV=0
}
zoomNow+=(zoomWanted-zoomNow)*relax(14,dt)
if(!drag&&!inspect)orbitHeight*=Math.exp(-dt*4)
throttle(paused?0:dt)
let a=angle(s)+heading,p=point(s,x)
let span=paused?0:dt
if(!paused){debris(dt);effects(dt,p,a)}
const basePitch=suspension*min(1,abs(speed)/5)
const swing=Math.exp(-8.9*kickTime)*sin(kickTime*26)
const lf=hubs[0].sag,rf=hubs[1].sag,lr=hubs[2].sag,rr=hubs[3].sag
const lean=bank-.066*push*swing+(lf+lr-rf-rr)/3.446
const pitch=basePitch-.047*nod*swing+(lr+rr-lf-rf)/5.35
const heave=-shake*.015*abs(sin(kickTime*33))-(lf+rf+lr+rr)*.25
car.position.copy(p);car.position.y+=heave;car.rotation.set(pitch,-a,lean,"YXZ")
for(let i=0;i<wheels.length;i++){
 const w=wheels[i],h=hubs[w.userData.hub],rest=w.userData.rest
 const z=rest.z+h.end*h.wear*.081,x=rest.x-h.edge*h.wear*.057
 const y=rest.y-.0034-.0084*h.normal-.021*h.flat+.006*h.wear
 w.position.set(x,y-heave+pitch*z-lean*x,z)
 w.userData.rotateShutter(motion?(speed-yawRate*x)/rollingRadius(h)*(h.end>0?1:1-wheelLock):0)
 const caliper=w.userData.caliper
 if(caliper){
  caliper.position.copy(w.position)
  caliper.rotation.set(0,w.rotation.y,w.rotation.z,'YZX')
 }
 tireAO[i].position.set(x,.027,z)
}
const cabinMode=mode===3&&!(keys.KeyQ||keys.padBack||drag||abs(padYaw)>.12)
const camMode=(mode>=2&&(keys.KeyQ||keys.padBack||drag||abs(padYaw)>.12))?0:min(mode,2)
let velocity=min(Math.hypot(speed,side)/74,1)
travelFov+=(velocity-travelFov)*relax(5,span)
let jitter=velocity*.0037*(sin(s*1.23)+.4*sin(s*.49))
let underRoof=canopy(s);hemi.intensity=(night?.41:1.77)*(1-.37*underRoof)
let fov=max(51.7,2*Math.atan(.83/camera.aspect)*180/pi)+travelFov*7.9+shake*1.8

// A damped velocity-following chase camera. Track yaw on the shortest arc,
// regardless of the lap seam. Manual orbit and look-back stay immediate.
let beta=Math.atan2(side,max(6,abs(speed)))
let target=a+clamp(beta*clamp(speed*.18,-.78,1)*(.56+.19*slide),-.81,.81)-steer*.021*velocity
if(!camInitialized){cameraLag=target;camInitialized=true}
function arc(v){return Math.atan2(sin(v),cos(v))}
cameraLag+=arc(target-cameraLag)*relax(10.9-2.4*slide,span)
cameraLag=target+clamp(arc(cameraLag-target),-.48,.48)
let d=[5.17+.64*travelFov,7.67+.51*travelFov,-1.007][camMode]
let h=[1.66+.085*travelFov,2.61+.14*travelFov,1.143][camMode]+jitter
let ca=(camMode===2?a:cameraLag)+look+padYaw+(keys.KeyQ||keys.padBack?pi:0)
const baseH=h,shockFade=shake*(camMode===2?.58:1)
const planned=d
if(camMode!==2){
 h+=orbitHeight
 // Constrain the camera itself to the road, then aim back at the car.
 // Smooth the distance before reaching a rail so a spin cannot put the
 // view behind a wall or into the rock face.
 let dx=-sin(ca-angle(s))*d,dz=cos(ca-angle(s))*d
 let curve=(angle(s+.5)-angle(s-.5))*dz*dz*.5
 let room=max(.55,(dx>0?8.01-x+curve:8.04+x-curve))
 let start=max(.44,room-1.14)
 if(abs(dx)>start){
  dx=Math.sign(dx)*(start+(room-start)*(1-Math.exp(-(abs(dx)-start)/max(.05,room-start))))
  d=Math.hypot(dx,dz)
  h+=min(3.06,(planned-d)*.95)
  ca=angle(s)+Math.atan2(-dx,dz)
 }
 if(s>1371&&s<1512)h=min(4.82,h)
}
const lift=camMode===2?0:Math.atan2((h-baseH)*.91+planned*.145,d)-Math.atan(.145)

d-=.31*nod*swing
const jolt=shockFade*(.077*sin(kickTime*107)+.032*sin(kickTime*57))
const kick=.21*push*swing+shockFade*.036*sin(kickTime*127)
camera.position.copy(p).add(V(-d*sin(ca)+kick*cos(ca),h+jolt,d*cos(ca)+kick*sin(ca)))
let cameraPitch=-[.136,.194,.128][camMode]-lift
cameraPitch+=camMode===2?pitch*.76:-.29*basePitch
if(camMode!==2){
 // When a barrier shortens the orbit radius, keep the bumper in frame.
 const phi=ca-a,edge=max(2.29*abs(cos(phi))+.49*abs(sin(phi)),1.54*abs(cos(phi))+1.035*abs(sin(phi)))

 const nearPitch=Math.atan2(h-.089,d-edge)
 const farPitch=Math.atan2(h-.83,d+edge)
 const blend=clamp((planned-d)*2,0,1)
 fov=max(fov,min(77,(nearPitch-farPitch)*180/pi+7.7))
 const low=nearPitch-fov*pi/360+.058,high=farPitch+fov*pi/360-.049
 cameraPitch+=blend*(clamp(-cameraPitch,low,max(low,high))*-1-cameraPitch)
}
if(cabinMode)fov=max(59+3.6*travelFov,2*Math.atan(.626/camera.aspect)*180/pi)
if(zoomNow>1.002&&camMode<2){
 const blend=T.MathUtils.smoothstep(zoomNow,1,1.63)
 const inFrame=Math.atan2(h-.547,d-(1.46*pow(abs(cos(ca-a)),2.4)))
 cameraPitch=T.MathUtils.lerp(cameraPitch,-inFrame,blend)
 // Lens zoom and pan keep the original near plane and rail constraints.
 const crop=1/zoomNow
 const bias=centerPhoto(d,h,ca-a,cameraPitch,fov)*blend
 camera.setViewOffset(W,H,(.5-.5*crop+panU+bias)*W,(.5-.5*crop+panV)*H,crop*W,crop*H)
}else if(camera.view?.enabled)camera.clearViewOffset()
if(abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix()}

camera.rotation.set(cameraPitch+.013*shockFade*sin(kickTime*92),-ca,lean*(camMode===2?.53:.26)+.021*shockFade*sin(75*kickTime),'YXZ')
cabinEye.value=cabinMode?1:0
if(cabinMode)camera.layers.disable(2);else camera.layers.enable(2)
instrumentPanel(span,cabinMode?3:camMode,ca-a,steerRoad,speed,side,rpm,gear,manual,boost,night,a)
if(cabinMode){
 // Rigid mount with a small damped head response. The eye tracks roll and
 // the sprung body, while the horizon remains readable under braking.
 const v=V(-.365-.27*lean+.115*kick,.982+.09*jolt+jitter*.3,-.105+.063*nod*swing)
 camera.position.copy(v.applyQuaternion(car.quaternion)).add(car.position)
 camera.rotation.set(-.154+pitch*.76+.009*shockFade*sin(kickTime*92),-a-.15*beta*min(1,velocity*4),lean*.66+.012*shockFade*sin(75*kickTime),'YXZ')
}
if(motor)motor(dt,t*.001,ca-a,cabinMode,camMode===2&&!cabinMode,camMode===1)
lights(span,a,p)
clockSky.value=elapsed;sky.position.copy(camera.position)
airBrake(span,brakeGlow)

const anchor=sun.target.position.copy(point(s+9))
const lightAxis=V(-41,22,-39),aim=lightAxis.clone().normalize()
const across=V(aim.z,0,-aim.x).normalize(),up=V().crossVectors(aim,across)
for(let axis of [across,up]){
 let coord=anchor.dot(axis),texel=44/2048
 anchor.addScaledVector(axis,Math.round(coord/texel)*texel-coord)
}
sun.position.copy(anchor).add(lightAxis)

if(night){
 let postN=posts.findIndex(t=>t>s);if(postN<0)postN=0
 lampBloom.forEach((b,i)=>{let q=posts[(postN+i+posts.length-2)%posts.length];
 let inside=q>1392&&q<1488
 b.position.copy(inside?point(q,-4.57,5.51):roadside(q,-3.67,4.87))
 if(i<bulbs.length){
  bulbs[i].position.copy(inside?point(q,-2.7,5.24):roadside(q,-3.67,4.74))
  bulbs[i].color.set(inside?0xffddae:0xffae57)
  bulbs[i].intensity=inside?37:49
 }
})
}
if(frame++<2||reflectNow||nextFace||(abs(s-probeS)>1.35&&t-probeTime>83)||(frame<120&&frame%24===0)){
 const full=reflectNow||frame<=2
 if(full||!nextFace){probeTime=t;probeS=s;}
 reflectNow=false
 reflections(p,full)
}
targetSun();renderer.render(scene,camera);exposure(camMode,a,ca,velocity);overlay()
}
// Compile materials, including rare collision and gallery effects, before the
// initial drive. This keeps the first view of a new object off the hot path.
const loadBox=document.getElementById('loading')
fragments.setColorAt(0,flashTint[0])
let shadersReady=Promise.all([renderer.compileAsync(scene,camera),renderer.compileAsync(film,screenCam)])

const stage=document.getElementById("stage")
let artReady=new Promise(resolve=>{T.DefaultLoadingManager.onLoad=()=>{stage.textContent="Preparing lighting";resolve()}})
Promise.all([shadersReady,artReady]).then(()=>{
 // Warm the steering wheel, live LCD atlas and mirror once behind the
 // loading screen. These are normally hidden on the first chase frame.
 const previous=renderer.getViewport(new T.Vector4())
 instrumentPanel(0,3,0,0,0,0,890,0,false,0,false,0)
 cabinEye.value=1
 camera.position.set(-.365,.982,-.105);camera.rotation.set(-.154,0,0,'YXZ')
 renderer.setViewport(0,0,24,14)
 renderer.render(scene,camera)
 renderer.setViewport(previous)
 cabinEye.value=0
 requestAnimationFrame(t=>{
  stage.textContent="Starting engine";last=t;draw(t);requestAnimationFrame(()=>loadBox.hidden=true)
 })
})
document.getElementById('resume').onclick=()=>action('Escape')




