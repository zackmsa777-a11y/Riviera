// A contact stores a location on the ground, the outward normal times
// the plastic set and a signed amount of longitudinal travel. Work in cm.
struct FGuard
{
    float3 push(float3 q,float3 normalAndPull){
        float2 outward=normalAndPull.xy;
        float bend=length(outward);
        if(bend<.001||dot(q,q)>394384.)return float3(0.,0.,0.);
        float2 n=outward/bend;
        float2 t=float2(n.y,-n.x);
        float h=saturate((q.z-14.)/64.);
        float side=dot(n,q.xy);
        float along=dot(t,q.xy);
        float distance=abs(along-(.63*h-.116)*normalAndPull.z);
        float range=117.+bend*3.56;
        float strip=1.-smoothstep(46.,125.,abs(side));
        float root=smoothstep(5.,36.,q.z)*(1.-smoothstep(93.,193.,q.z));
        float profile=1.-smoothstep(range*.071,range,distance);
        float fold=(1.-smoothstep(.01,.953,distance/117.))*sin(q.z*.149+along*.031);
        float mask=strip*root*profile;
        float2 pressed=outward*(.451+.714*h+.193*fold);
        float2 pulled=t*normalAndPull.z*(.159+.884*h);
        float crushed=bend*(.324+.243*h-.169*fold);
        return mask*float3(pressed+pulled,-crushed);
    }
};
FGuard guard;
float3 a=guard.push(World-Loc0,Bend0);
float3 b=guard.push(World-Loc1,Bend1);
float3 c=guard.push(World-Loc2,Bend2);
float3 d=guard.push(World-Loc3,Bend3);
return clamp(a+b+c+d,-89.,89.);

