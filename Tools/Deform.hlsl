// Body coordinates are cm. The left and right rails retain peak plastic
// strain at the front, sill and rear independently after an impact.
float3 p=P*.01;
float x=abs(p.x),y=abs(p.y);
float3 damage=lerp(LeftHit,RightHit,smoothstep(-.326,.326,p.y));
float severe=max(LeftHit.x,RightHit.x);
float saddle=smoothstep(.265,.798,severe)*smoothstep(.989,1.861,p.x);
damage.x=max(damage.x,.27*saddle*(1.-smoothstep(.116,.616,y)));
float2 ends=smoothstep(.63,1.66,float2(p.x,-p.x));
float d=dot(damage,float3(ends.x,1.-ends.x-ends.y,ends.y));
float closure=smoothstep(.04,.738,d);
float face=smoothstep(1.14,2.246,x);
float side=smoothstep(.43,.962,y)*(1.-smoothstep(.76,1.095,p.z));
float corner=smoothstep(.013,.86,y);
float cap=smoothstep(.33,.683,p.z);
float nose=smoothstep(.52,1.225,p.x);
// Compression folds run out at the first crossmember and turn at the wheel
// arch. Their depth is limited by the distance to the undeformed shell.
float spine=x+.337*y-.149*abs(p.z-.529);
float rail=1.-smoothstep(.018,.297,abs(spine-2.055));
float hinge=1.-smoothstep(.006,.107,abs(spine-1.791));
float pinch=1.-smoothstep(.017,.161,abs(x-.58*y-1.504));
float shelf=smoothstep(.008,.084,p.z-.39-.047*y);
float hem=1.-smoothstep(.16,.429,p.z);
float lane=1.-smoothstep(.004,.119,abs(p.z-.496-.037*p.x));
float bend=1.-smoothstep(.078,.313,abs(p.x+.42*p.z-.247));
float crease=rail*corner*1.43-hinge*.57-pinch*.76;
float3 offset;
float inward=(22.+18.*corner+closure*4.7*rail)*(1.-.21*hem);
offset.x=-sign(p.x)*pow(face,1.27)*inward*d;
offset.x+=side*(1.-face)*(p.z-.51)*5.8*d;
offset.y=-sign(p.y)*side*(6.751+3.1*lane+2.74*bend+face*5.2-shelf*rail*6.9)*d;
float ridge=cap*(7.9*rail+4.3*face-3.88*hinge-4.8*pinch)*lerp(.41,1.,nose);
float up=face*(2.33+crease*3.19+2.87*shelf-6.6*hem);
float deflect=(shelf-.34)*side*(bend*5.48-lane*2.84);
offset.z=(ridge*closure+up+deflect)*d;
// Buckling around the crash box, the bonnet seam and the outer wing.
// Piecewise planar ridges catch the light and leave the far wing intact.
float torn=smoothstep(.367,.771,d)*smoothstep(1.129,1.762,x);
float stress=spine+.12*max(0.,p.z-.62)+.076*max(0.,.47-y);
float splitA=max(0.,1.-abs(stress-2.189)/.086);
float splitB=max(0.,1.-abs(stress-1.972)/.105);
float splitC=max(0.,1.-abs(x-.324*y-1.46)/.06);
float bonnet=max(0.,1.-abs(x-.09*abs(y-.344)-1.525)/.32)*smoothstep(.44,.7,p.z);
float head=smoothstep(.44,.621,y)*smoothstep(.117,.451,p.z)*(1.-smoothstep(.541,.698,p.z));
float fold=splitA*3.271-splitB*4.127+splitC*3.716;
float puncture=1.-smoothstep(.024,.119,abs(p.z-.385-.147*y+.12*abs(y-.761)));
float ripple=max(0.,1.-abs(.917*x+.124*y-.24*p.z-1.682)*18.);
float impact=torn*(.72+.28*corner);
offset.x-=sign(p.x)*impact*(.89*fold+.418*bonnet+4.27*puncture*head+3.23*ripple);
offset.y+=sign(p.y)*impact*(.597*fold+6.07*splitC+4.614*hem-4.85*head*puncture);
offset.z+=impact*(cap*(fold+8.443*bonnet+splitA*1.03)-head*(4.41+4.08*puncture)-hem*(2.31+3.914*ripple));
offset.z+=bonnet*saddle*(1.-smoothstep(.21,.478,y))*3.81;
// The sealed lamp carrier rotates on its inner hinge. It cannot stretch
// along with the adjacent folded sheet. Leave clearance to the tyre at
// the outer corner and flare the lip along the broken arch.
float rimAt=x+.369*y;
float height=p.z-.099*(y-.68);
float bore=smoothstep(1.925,2.099,rimAt)*(1.-smoothstep(2.234,2.391,rimAt))
    *smoothstep(.353,.451,y)*(1.-smoothstep(.891,.985,y))
    *smoothstep(.402,.508,height)*(1.-smoothstep(.624,.703,height))*nose;
float lever=y-.611;
float3 carrier=float3(-18.72+12.7*lever,sign(p.y)*(-8.53-6.21*lever+17.5*(height-.57)),-2.79-17.5*lever);
offset=lerp(offset,carrier*d,bore);
float skirt=smoothstep(.748,.931,y)*smoothstep(.921,1.417,p.x)*(1.-smoothstep(1.731,2.057,p.x))*(1.-smoothstep(.628,.812,p.z));
float lug=smoothstep(.124,.568,d)*skirt*(1.-.816*bore);
offset.x=lerp(offset.x,offset.x*.167,lug);
offset.y=lerp(offset.y,sign(p.y)*d*(2.43+1.87*splitC-.58*hinge),lug);
offset.z+=lug*(.964+1.84*hinge);
return offset;
