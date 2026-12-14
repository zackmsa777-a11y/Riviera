// Longitudinal channels, curved lateral sipes and the moulded sidewall.
// In wheel-local space so a locked rear tyre stops scrolling on the handbrake.
float r=length(P.xz);
float width=Rear>.5?17.75:15.0;
float u=abs(P.y)/width;
float t=abs(P.y)*.01;
float spin=atan2(P.z,P.x)/6.2831853;
float4 ring=abs(P.y+width*float4(.588,.185,-.185,-.588));
float dist=min(min(ring.x,ring.y),min(ring.z,ring.w));
float drop=1.-smoothstep(.28,.79,dist);
float groove=1.-smoothstep(.09,.124,abs(frac(spin*64.+u*.94+max(0.,u-.5)*1.39+sign(P.y)*.19)-.5));
float saw=smoothstep(.53,.91,u)*groove;
float bead=sin(63.*r)*smoothstep(.913,.994,u);
float rough=Texture2DSample(Chip,ChipSampler,float2(spin*12.,P.y*.073)).r;
float radial=length(P.xz);
float outer=1.-smoothstep(.826,.974,u);
float rub=.019+.035*rough+.006*cos(u*24.);
float3 tread=float3(.95,.969,1.)*rub*(1.-.84*max(drop,.933*saw));
float channel=smoothstep(.484,.967,cos(13.74*r))*.285;
float3 wall=(float3(.0091,.0104,.0125)+Base*.146)*(.938+.027*bead+.19*rough-channel);
// Moulded relief, fitted separately to the twenty and twenty-one inch rims.
float ringRadius=lerp(30.61,31.71,Rear);
float rCoord=.5-(r-ringRadius)*.161;
float2 markST=float2(-spin*sign(P.y),.5*(clamp(rCoord,.004,.996)+Rear));
float2 filterSize=fwidth(markST)*float2(4096.,256.);
float lod=clamp(log2(max(max(filterSize.x,filterSize.y),1.))-1.836,.0,2.067);
float3 letter=Texture2DSampleLevel(Stamp,StampSampler,markST,lod).rgb;
float active=smoothstep(.917,.977,u)*(1.-smoothstep(.475,.505,abs(rCoord-.5)));
float stamp=active*smoothstep(.031,.637,letter.r);
float bevel=max(.0,letter.g-.311*letter.b)*active;
float seam=(1.-smoothstep(.012,.123,abs(abs(r-ringRadius)-2.359)))*smoothstep(.865,.974,u);
float flutes=smoothstep(.13,.937,cos(1206.37*spin+1.17*r))*smoothstep(1.76,2.31,r-ringRadius);
wall*=1.+.42*stamp-.867*letter.b*active+.446*seam+.27*flutes;
wall+=float3(.038,.039,.041)*(bevel+.207*stamp+.048*seam);
float3 value=lerp(wall*.717,tread*.883,outer);
float3 glints=float3(.019,.018,.017)*(smoothstep(.6,.78,dist)-smoothstep(.78,.96,dist))*outer;
return value+glints;
