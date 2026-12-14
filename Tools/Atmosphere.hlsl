// Local horizon sectors with different elevation ranges. World-space swells below the horizon.
float3 rd=-normalize(ViewDir);
// Apparent bearing on the far shore. Its 3.7 km depth gives the hills
// slow lateral motion, independent of the sea and the nearer rock wall.
float bearing=atan2(rd.y,rd.x);
float3 atmoDir=normalize(rd+float3(EyeP.xy*.00000268,EyeP.z*.00000197));
float skyU=frac(((bearing+.194*sin(bearing))/1.83+.526)/3.433435)*3.433435;
float shape=atan2(atmoDir.y,atmoDir.x);
float u=frac(((shape+.194*sin(shape))/1.83+.526)/3.433435)*3.433435;
float sunAz=min(abs(skyU-.1639),abs(skyU-3.597335));
float y=.2041+rd.z/max(.001,length(rd.xy))*2.233;
float skyY=clamp(y+EyeP.z*.00000322,.04,.995);
float b=saturate((u-.91)/1.432),c=saturate((u-2.10)/1.37);
float edge=lerp(.177,.235,Night);
float w=.5*sin(u*283.65+y*1270.+Clock)+.4*sin(u*376.98+y*833.-Clock*1.1);
float shore=1.-smoothstep(.16,.223,y);
float2 ripple=float2(w*.0015,w*.0021)*shore;
float lunar=smoothstep(.011,.047,sunAz);
float v1=min(.998,skyY+Night*(1.-lunar)*smoothstep(.255,.315,skyY)*(1.-smoothstep(.44,.5,skyY))*(.3878-skyY)*.299);
float v2=.23+(skyY-.23)*lerp(1.515,1.269,smoothstep(.98,1.48,u))+.033*smoothstep(1.2,2.22,u);
float cape=smoothstep(2.135,2.273,u);
float v3=clamp(edge+(skyY-.233)/lerp(.18,1.,lerp(cape,1.,smoothstep(.33,.53,y))),.005,.997);
float pointer=lerp(skyU,u,smoothstep(.224,.411,u)*(1.-smoothstep(.76,1.32,u))+smoothstep(1.32,1.91,u));
if(abs(skyU-u)>1.)pointer=u;
float disc=smoothstep(.016,.155,pointer)*(1.-smoothstep(.178,.323,pointer));
// Use the full sampling density of the far ridge, tapering into the next headland.
float uvCoast=pointer-.0405*disc+.158*smoothstep(.176,.514,pointer)*(1.-smoothstep(.487,1.147,pointer));
// Recede the first headland towards sea level. Leave celestial bearings
// independent of the artist's view of the lower coast.
float capMask=smoothstep(.172,.237,pointer)*(1.-smoothstep(.614,.891,pointer));
uvCoast+=.03845*capMask;
float ridgeFall=.0438*smoothstep(.221,.43,y)*(1.-smoothstep(.593,.786,y))*capMask;
float2 aUv=float2(saturate(uvCoast),1.-min(.997,v1+ridgeFall))+ripple;
float2 bUv=float2(b,1.-min(v2,.998))+ripple;
// The moving sloop is real geometry. Sample unobstructed sky across its bearing.
float cleanHorizon=1.-smoothstep(.012,.032,abs(c-.885));
float2 cUv=float2(c-.035*cleanHorizon,1.-v3)+ripple;
float3 A=lerp(Texture2DSampleLevel(East,EastSampler,aUv,0).rgb,Texture2DSampleLevel(Moon,MoonSampler,aUv,0).rgb,Night);
float3 B=lerp(Texture2DSampleLevel(Bay,BaySampler,bUv,0).rgb,Texture2DSampleLevel(Port,PortSampler,bUv,0).rgb,Night);
float3 C=lerp(Texture2DSampleLevel(Cape,CapeSampler,cUv,0).rgb,Texture2DSampleLevel(West,WestSampler,cUv,0).rgb,Night);
float3 zenith=lerp(float3(.089,.222,.512),float3(.001,.006,.021),Night);
B=lerp(B,zenith,smoothstep(.78,.995,v2))*lerp(float3(.78,.84,.91),1.,smoothstep(.96,1.29,u));
float jag=.0023*sin(y*166.)+.0011*sin(y*361.)+.00051*sin(y*913.);
float mt=smoothstep(.19,.236,y)*(1.-smoothstep(.544,.599,y));
float cut=u+(y-.394)*.158+jag;
float ab=lerp(smoothstep(.916,.995,u),smoothstep(.956,.968,cut),mt);
float shoreLine=.233+(.141-.401*c)*cape+jag;
float rockMask=(1.-smoothstep(shoreLine-.005,shoreLine+.004,y))*smoothstep(2.135,2.157,u);
float bc=lerp(max(rockMask,smoothstep(2.05,2.33,u)),smoothstep(2.13,2.28,u),1.-smoothstep(.23,.252,y));
if(u<2.32&&y>shoreLine+.005){
 float2 hUv=float2(max(.294,c),1.-clamp(y+edge-.233,.03,.995));
 float3 haze=lerp(Texture2DSampleLevel(Cape,CapeSampler,hUv,0).rgb,Texture2DSampleLevel(West,WestSampler,hUv,0).rgb,Night);
 bc=lerp(smoothstep(2.208,2.337,u),smoothstep(2.03,2.34,u),smoothstep(.233,.41,y));
 C=lerp(haze,C,smoothstep(2.263,2.315,u));
}
float3 col=lerp(lerp(A,B,ab),C,bc);
if(u>3.33){
 float2 border=float2(.0002,1.-v1)+ripple;
 float3 seaLeft=lerp(Texture2DSampleLevel(East,EastSampler,border,0).rgb,Texture2DSampleLevel(Moon,MoonSampler,border,0).rgb,Night);
 col=lerp(col,seaLeft,smoothstep(3.334,3.430,u));
}
float warmth=(1.-smoothstep(.303,.559,y))*(1.-smoothstep(.081,.326,sunAz));
float3 gold=lerp(float3(.999,.963,.965),float3(1.079,.929,.878),warmth);
float clarity=smoothstep(.394,.623,y);
float3 airy=lerp(float3(1.,1.,1.),float3(1.29,.955,1.074),clarity);
float3 skyTone=lerp(col,col*gold*airy+float3(.043,.041,.048)+warmth*float3(.062,.019,.013),1.-Night);
col=lerp(skyTone,zenith,smoothstep(.548,.995,skyY));
// Continue the cirrus overhead using an unbroken polar cap. It is
// important that the reflection sees the same long, warm-edged strands
// above the driver as the sky seen through the windscreen.
float2 high=rd.xy/max(.075,rd.z);
if(rd.z>.159){
 float2 tangent=high*rsqrt(1.+dot(high,high)*.036);
 float2 bend=float2(.839*tangent.x-.544*tangent.y,.544*tangent.x+.839*tangent.y);
 float2 warp=float2(sin(1.68*bend.x+.58*bend.y),cos(.85*bend.x+1.22*bend.y));
 float2 drift=float2(.00028,.00023)*sin(Clock*.27);
 float2 cirrusST=float2(.502,.154)+bend*float2(.106,.0294)+.0098*warp+drift;
 float3 streaks=Texture2DSampleLevel(East,EastSampler,cirrusST,0.).rgb;
 float2 tendrilST=float2(.53,.126)+float2(.095,-.027)*tangent.yx+warp*.024;
 float3 weak=Texture2DSampleLevel(Bay,BaySampler,tendrilST,0.).rgb;
 float ridge=smoothstep(.206,.721,streaks.r+.246*weak.r);
 float3 skies=lerp(float3(.039,.146,.409),float3(.116,.267,.594),saturate(.041+length(tangent)*.219));
 float3 plume=lerp(skies,streaks*float3(1.294,1.263,1.172)+weak*.109,ridge);
 float3 cap=lerp(plume,float3(.00091,.00328,.0132)+float3(.008,.017,.028)*ridge,Night);
 float overhead=smoothstep(.159,.413,rd.z);
 col=lerp(col,cap,overhead);
}
float mountain=(1.-smoothstep(.357,.579,y))*smoothstep(.18,.232,y);
col=lerp(col,float3(.563,.578,.593),mountain*(.027+.045*smoothstep(.522,.785,u))*(1.-Night));
// Multi-scale wind spectrum. At shallow angles use short-capillary variance
// rather than a single hot reflection for every pixel under the sun.
if(y<.238){
 float level=clamp((.234-y)*.555,.002,1.);
 float2 look=normalize(rd.xy);
 float surface=max(8.,19.+EyeP.z*.01);
 float range=surface/(level+.002);
 float2 pos=EyeP.xy*.01+look*range;
 float2 along=float2(.809,-.588);
 float2 basisFlow=float2(dot(pos,along),dot(pos,float2(.588,.809)));
 float2 uv0=basisFlow*float2(.0042,.0022)+Clock*float2(-.0158,.00371);
 float2 uv1=float2(basisFlow.x*.0093+basisFlow.y*.0044,basisFlow.y*.0087-basisFlow.x*.0015)+Clock*float2(-.0391,-.012);
 float2 uv2=(basisFlow+float2(basisFlow.y*.21,-basisFlow.x*.26))*float2(.0272,.0182)+Clock*float2(-.038,.0138);
 float dd=log2(1.+range*.0029);
 float3 slow=(sqrt(Texture2DSampleLevel(Wind,WindSampler,uv0,clamp(dd-.19,.15,3.2)).rgb)-.479)*6.8;
 float3 tilt=(sqrt(Texture2DSampleLevel(Wind,WindSampler,uv1,clamp(dd+.4,.53,3.7)).rgb)-.479)*6.8;
 float3 fine=(sqrt(Texture2DSampleLevel(Wind,WindSampler,uv2,clamp(dd+.86,.73,4.1)).rgb)-.479)*6.8;
 float var=slow.x*.53+tilt.y*.339+fine.x*.379;
 float scud=slow.y*.58-tilt.z*.315+fine.y*.385;
 float streak=slow.z*.316+tilt.x*.524+fine.z*.543;
 float lightSide=exp(-sunAz*sunAz*524.);
 float flicker=saturate((var+.41*streak-.21)*1.41);
 float3 shoreTint=lerp(float3(.076,.139,.243),float3(.0027,.0098,.0214),Night);
 float3 sea=lerp(shoreTint,lerp(float3(.056,.101,.171),float3(.0023,.006,.018),Night),smoothstep(.01,.093,level));
 sea*=clamp(.97+.36*streak-.355*scud,.325,1.81);
 float chop=smoothstep(.10,1.09,streak+var*.44);
 sea+=lerp(float3(.104,.154,.189),float3(.0057,.012,.026),Night)*chop*.626;
 float3 solar=lerp(float3(1.,.722,.467),float3(.161,.196,.253),Night);
 float shine=lightSide*(.069+.163*saturate(.48+scud*.78));
 float strip=exp(-pow(abs(sunAz*42.+.759*scud),2.13));
 float glints=strip*(.067+pow(flicker,2.88)*3.14+smoothstep(.834,1.262,streak)*4.17);
 float farField=smoothstep(.0031,.044,level);
 float sparkle=smoothstep(.727,.982,fine.z*.537+tilt.x*.624+slow.z*.39);
 float daylight=1.-Night;
 float capillary=smoothstep(.1,.91,tilt.x+fine.y*.78-.59*streak);
 sea+=solar*(shine*.61+glints*(.21+1.73*capillary))*lerp(1.194,.733,Night);
 sea+=sparkle*(.186+lightSide*4.61)*farField*float3(1.46,1.25,.987)*lerp(1.,.181,Night);
 float widthSpot=exp(-sunAz*sunAz*741.);
 float slab=.44*sin(skyU*921.+y*941.+1.66*Clock+1.83*scud)+.38*sin(skyU*476.-y*531.+Clock-.68*var);
 float shortwave=.36*sin(skyU*1269.+y*388.+1.34*Clock+1.99*tilt.z);
 float glitter=smoothstep(.381,.752,slab+shortwave+var*.23+.58*streak);
 sea+=solar*widthSpot*glitter*smoothstep(.002,.016,level)*lerp(7.196,4.683,Night);
 float lanes=.5+.5*sin(3166.*y+1.561*Clock+4.03*scud+.62*sin(279.*skyU+1.87*Clock));
 sea+=float3(1.87,.921,.242)*(.146+pow(lanes,4.))*exp(-sunAz*sunAz*768.)*smoothstep(.0005,.012,level)*daylight;
 float2 flick=float2(.00112*scud,.00478*var)*saturate(level*24.);
 float3 marina=lerp(Texture2DSampleLevel(Bay,BaySampler,bUv+flick,1.).rgb,Texture2DSampleLevel(Port,PortSampler,bUv+flick,.6).rgb,Night);
 float nearCity=smoothstep(.91,1.287,u)*(1.-smoothstep(2.041,2.256,u));
 sea+=nearCity*marina*lerp(.067,.789,Night);
 float astronomy=exp(-sunAz*sunAz*94.);
 float outer=smoothstep(.213,.232,y);
 float rim=smoothstep(.216,.24,y+.0016*scud);
 col=lerp(sea,col,lerp(outer,rim,Night*astronomy));
}
float band=smoothstep(.209,.225,y+.0016*w)*(1.-smoothstep(.239,.28,y))*(1.-smoothstep(.031,.086,sunAz));
float3 skyline=lerp(float3(.003,.007,.016),float3(.0168,.031,.068),smoothstep(.215,.238,y+w*.00217))*(.983+.045*w);
// Keep the moon path as a sequence of moving highlights below the
// waterline. Remove the fixed strip of reflected light in the source sky.
float lunarTrace=exp(-sunAz*sunAz*831.)*(1.-smoothstep(.196,.229,y));
skyline+=float3(.068,.091,.138)*lunarTrace*pow(saturate(.591*w+.442),3.);
col=lerp(col,skyline,band*Night*.963);
col+=Night*float3(.013,.016,.023)*exp(-sunAz*sunAz*887.)*smoothstep(.213,.244,y)*(1.-smoothstep(.242,.332,y));
float dist=length(float2(sunAz*1.83,(y-.384)*.513));
float solarHaze=(.139*exp(-dist*10.)+.536*exp(-dist*29.)+2.21*exp(-dist*103.)+
                   4.26*(1.-smoothstep(.004,.0082,dist)))*(1.-Night);
float peak=dot(col,float3(.28,.55,.17));
float ramp=lerp(1.099,.697,Night)+.977*pow(min(1.,peak),3.);
return max(float3(0,0,0),col*ramp+float3(1.,.717,.489)*solarHaze);

