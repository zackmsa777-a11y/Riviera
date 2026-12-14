import * as T from 'three'
const {abs,sin,max,min,exp}=Math
const clamp=T.MathUtils.clamp

// One clock for combustion pressure, incandescent gas and the sound mix.
// These envelopes still run with audio muted or Web Audio unavailable.
export function exhaustEvents(){
 let prev=0,previousGear=0,previousRev=890,cooldown=0,limiter=0,index=0
 let age=1,strength=0,pulses=[],phase=0
 const e={
  load:0,boost:0,gas:0,air:0,left:0,right:0,heat:0,time:0,fire:null,
  clear(){
   prev=previousGear=cooldown=limiter=strength=index=phase=0;previousRev=890;age=1
   e.load=e.boost=e.gas=e.air=e.left=e.right=e.time=e.heat=0;pulses=[]
  },
  tick(dt,gear,rpm,speed,gas,shifting,cut,parked,damage){
   if(!dt)return
   const lift=gas<.12&&prev>.21
   const rpm0=max(previousRev,rpm)
   const change=gear!==previousGear&&gear>0&&previousGear>0&&speed>5&&shifting&&rpm0>3300
   const released=lift&&rpm0>3760&&e.boost>.29&&(parked||speed>8)
   const redline=(parked&&gas>.94&&rpm>6800)||(gear>0&&rpm>7830&&gas>.93&&!shifting&&speed>10)
   e.gas=gas
   e.load+=(gas-e.load)*(1-exp(-dt*15))
   e.boost+=(e.load*min(1,rpm/5300)-e.boost)*(1-exp(-dt*3.5))
   e.heat+=(e.load*rpm/7900-e.heat)*(1-exp(-dt*1.9))
   if(lift)e.air=e.boost*(shifting?.27:cut?.06:.73)*(.87+.17*sin(phase))
   e.air*=exp(-dt*(shifting?14:7.1))
   limiter=max(0,limiter-dt);cooldown=max(0,cooldown-dt);age+=dt
   if(!redline&&rpm<5300)limiter=0
   const onLimit=redline&&!limiter&&!cooldown
   if(!cut&&(change||(!cooldown&&released)||onLimit)){
    index++
    phase=index*2.399963
    const fast=gear>previousGear
    const fuel=(.42+.58*e.boost)*(.8+.2*min(1,rpm0/6400))
    strength=(change?(fast?1.06:.63):onLimit?.81:1.01)*fuel*(1-.68*damage)
    // A lift can follow a limiter cut immediately.
    cooldown=onLimit?.054:change?.118:.214
    if(onLimit)limiter=.395+.053*sin(phase)
    const n=onLimit?1:change||sin(phase)<-.1?2:3
    pulses=[]
    for(let j=0;j<n;j++){
     pulses.push({delay:.042+j*.064+.017*(.5+.5*sin(phase+j*8)),level:(.74+.14*sin(phase*4+j))/(1+.33*j),pan:j%2?-.32:.35})
    }
    age=0
    if(e.fire)e.fire(strength*(change?.87:onLimit?.51:.63),change,pulses,onLimit)
   }
   e.time=(e.time+dt)%64
   if(cut)strength*=exp(-dt*30)
   function bank(sign){
    if(age>.43||strength<.003)return 0
    const delta=sign*.008*sin(phase)
    const t=max(0,age+delta)
    let level=exp(-t*9.4)*(.82+.18*sin(t*64+phase*sign))
    for(let j=0;j<pulses.length;j++){
     const pulse=pulses[j],a=t-pulse.delay
     if(a>0)level+=pulse.level*exp(-a*18)*(.91+.26*sin(j*7+phase+sign))*min(1,a*165)
    }
    return min(1.18,level*strength*1.33*(.96+.092*sin(phase+sign)))
   }
   e.left=bank(-1);e.right=bank(1)
   previousRev=rpm;previousGear=gear;prev=gas
  }
 }
 return e
}

// Integrate animated gas density inside a small volume behind the two
// silencers. The view ray is in exhaust coordinates. No billboards or
// opaque surfaces are used for the jet itself.
export function makePlumes({car,floorFX,grainMap,dusk,events,glow}){
 const state={value:new T.Vector4()},flow={value:new T.Vector2()}
 const uniforms={state,flow,dusk,noiseMap:grainMap}
 const flame=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms,
  vertexShader:`
   varying vec3 localPos,eye;
   void main(){
    localPos=position;
    eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 localPos,eye;
   uniform vec4 state;
   uniform vec2 flow;
   uniform sampler2D noiseMap;
   uniform float dusk;

   float gasNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 q=i.xy+vec2(37.,19.)*i.z+f.xy+.5;
    return mix(textureLod(noiseMap,q/256.,0.).r,textureLod(noiseMap,(q+vec2(37.,19.))/256.,0.).r,f.z);
   }
   vec3 combustion(vec3 p){
    float z=p.z+.575;
    if(z<.0)return vec3(0.);
    float t=state.z;
    p.x+=z*(flow.x+.021*sin(63.*t+z*12.));
    float bank=sign(p.x);
    float e=p.x<0.?state.x:state.y;
    float extent=.044+e*(.738+.08*flow.y);
    float u=z/extent;
    if(u>1.24||e<.014)return vec3(0.);
    p.x=abs(p.x)-.122-z*.088;
    p.y-=z*(.055+.112*z-.058*flow.y)+.013*u*sin(8.*u-42.*t+bank);
    vec3 stream=vec3(p.x*27.+bank*4.,p.y*31.,z*5.51-t*12.);
    float a=gasNoise(stream);
    float b=gasNoise(stream*2.63+vec3(13.42,8.,-t*9.));
    float c=gasNoise(stream*5.14+vec3(2.,-4.,-t*7.));
    float noise=a*.51+b*.31+c*.18-.50;
    float spread=.82+.38*smoothstep(0.,.38,u)-.68*smoothstep(.19,1.06,u);
    float r=length(p.xy/vec2(.101,.059+min(z,.325)*.096))/spread;
    float gap=(1.-smoothstep(.002,.012,abs(p.x)))*(1.-smoothstep(0.,.15,z));
    float edge=r+.37*u+gap-noise*(1.23+u*1.18);
    float light=(1.-smoothstep(.48,1.02,edge))*(1.-smoothstep(.37,1.13,u-1.71*noise));
    float halo=(1.-smoothstep(.42,1.41,edge))*(1.-smoothstep(.27,1.17,u-1.4*noise));
    float white=(1.-smoothstep(.065,.59,edge+.31*u))*(1.-smoothstep(.01,.56,u));
    float blue=1.-smoothstep(.098,.465,u+.224*noise);
    float plume=clamp(1.-.5*u+noise,0.,1.);
    vec3 inner=mix(vec3(1.42,.338,.019),vec3(.046,.256,1.26),blue);
    vec3 outer=mix(vec3(1.14,.082,.005),vec3(.32,.096,.82),blue);
    return min(1.,e*2.45)*(.86+.7*noise)*(
        inner*light*(.42+plume)+outer*halo*.42+white*vec3(.72,.98,2.17));
   }
   void main(){
    vec3 dir=normalize(localPos-eye);
    vec3 extent=vec3(.52,.395,.575);
    vec3 exitT=(mix(-extent,extent,step(0.,dir))-localPos)/(dir+vec3(1.e-7));
    float dist=min(exitT.x,min(exitT.y,exitT.z));
    const int N=26;
    float stepSize=min(dist,1.24)/float(N);
    float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 sum=vec3(0.);
    for(int i=0;i<N;i++){
     vec3 p=localPos+(float(i)+offset)*stepSize*dir;
     sum+=combustion(p);
    }
    // Regulate the long axial view, preserving colour around the core.
    vec3 col=1.-exp(-sum*stepSize*vec3(11.,10.35,11.84)*(1.-.62*pow(abs(dir.z),4.)));
    gl_FragColor=vec4(col,1.);
   }`
 })
 const jets=new T.Mesh(new T.BoxGeometry(1.04,.79,1.15),flame)
 jets.renderOrder=5
 car.add(jets)
 const spill=new T.ShaderMaterial({
  uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
  varying vec2 v;
  uniform vec4 state;
  uniform sampler2D noiseMap;
  uniform float dusk;
  void main(){
    vec2 p=(v-.5)*vec2(3.,-3.6);
    p.x-=.112*(state.y-state.x);
    float e=.5*(state.x+state.y);
    float a=dot(p*vec2(1.37,.87),p*vec2(1.37,.87));
    float b=dot(vec2(abs(p.x)-.142,p.y+.18),vec2(abs(p.x)-.142,p.y+.18));
    float grain=texture2D(noiseMap,v*vec2(1.,1.2)).r;
    vec3 col=vec3(1.,.296,.044)*(.63*exp(-4.9*a)+.078*exp(-1.8*a));
    col+=vec3(.16,.26,1.)*.25*exp(-19.*b);
    gl_FragColor=vec4(col*(.72+.48*grain),min(1.2,e)*(.29+.51*dusk));
  }`
 })
 const pool=new T.Mesh(new T.PlaneGeometry(3,3.6),spill)
 pool.rotation.x=-Math.PI/2;pool.renderOrder=3
 floorFX.add(pool)
 const bloom=[-1,1].map(s=>glow(car,s*.122,.279,2.345,.724,.48,0xff762e,0))
 function update(speed,side,left,right){
  const env=max(events.left,events.right)
  const on=env>.014
  pool.visible=jets.visible=on
  const rear=max(0,.42*(left+right))
  const z=2.28-.28*rear*rear-.048*rear
  const y=.267+.053*rear
  jets.position.set(0,y,z+.575)
  pool.position.set(0,.032,z+.126+env*.26)
  state.value.set(events.left,events.right,events.time,events.heat)
  flow.value.set(clamp(side*.012,-.23,.23),min(1,abs(speed)*.035))
  for(let i=0;i<2;i++){
   const g=bloom[i]
   g.visible=on;g.position.set(i?.122:-.122,y+.027,z+.115)
   g.material.opacity=(i?events.right:events.left)*(.195+dusk.value*.125)
  }
 }
 return {update,state}
}

