// High-dynamic-range reflections of the immediate surroundings. Overscanned
// faces include a border of the adjoining panorama to avoid filter seams.
struct FSurveyUV
{
    float2 atlas(float3 d){
        float3 a=abs(d);
        float face;
        float2 uv;
        if(a.x>=max(a.y,a.z)){
            face=d.x>=0.?0.:1.;
            uv=float2(d.y*sign(d.x),-d.z)/max(.0001,a.x);
        }else if(a.y>=a.z){
            face=d.y>=0.?2.:3.;
            uv=float2(-d.x*sign(d.y),-d.z)/max(.0001,a.y);
        }else{
            face=d.z>=0.?4.:5.;
            uv=float2(d.y,d.x*sign(d.z))/max(.0001,a.z);
        }
        return (uv*.48158+.5+float2(fmod(face,3.),floor(face/3.)))/float2(3.,2.);
    }
    float3 decode(float3 data){
        return (exp2(data*10.)-1.)*.03125;
    }
};
FSurveyUV cube;
if(Survey.y<.5)return float4(0.,0.,0.,0.);
float3 rd=normalize(Direction);
float2 coord=cube.atlas(rd);
float depth0=Texture2DSampleLevel(First,FirstSampler,coord,0.).a;
float depth1=Texture2DSampleLevel(Second,SecondSampler,coord,0.).a;
float3 offset0=clamp((XYZ-Pos0)*.01,-10.,10.);
float3 offset1=clamp((XYZ-Pos1)*.01,-10.,10.);
// Project the local reflection back towards the nearest sampled surface.
float3 delta0=offset0-dot(offset0,rd)*rd;
float3 delta1=offset1-dot(offset1,rd)*rd;
float sidePanel=smoothstep(74.,91.,abs(Panel.y))*(1.-smoothstep(181.,222.,abs(Panel.x)))
  *smoothstep(29.,47.,Panel.z)*(1.-smoothstep(83.,101.,Panel.z));
float3 ray0=rd+delta0*min(depth0*depth0,.237)*(.872-.501*sidePanel);
float3 ray1=rd+delta1*min(depth1*depth1,.237)*(.872-.501*sidePanel);
float2 coord0=cube.atlas(ray0),coord1=cube.atlas(ray1);
float4 texel0=Texture2DSampleLevel(First,FirstSampler,coord0,0.);
float4 texel1=Texture2DSampleLevel(Second,SecondSampler,coord1,0.);
float3 A=cube.decode(texel0.rgb);
float3 B=cube.decode(texel1.rgb);
// A horizon sample sees the sky radiance, while a pine a few metres
// from the panel obscures both the diffuse hemisphere and the highlight.
float2 distMask=smoothstep(.138,.236,float2(texel0.a,texel1.a));
float3 luma=float3(.222,.634,.144);
float2 blocked=distMask*(1.-smoothstep(.175,.426,float2(dot(A,luma),dot(B,luma))))*smoothstep(.038,.284,rd.z);
// The side intake is strongly convex. Sample a finite cone of
// environment radiance to preserve the smooth line through the door,
// including when a thin encoded depth edge crosses the eye ray.
float flank=sidePanel;
float haze=flank*(1.-Survey.z);
[branch] if(haze>.008){
    const float2 tangent=float2(.00316,.00113);
    const float2 across=float2(-.00163,.00481);
    float3 aBlur=Texture2DSampleLevel(First,FirstSampler,coord0+tangent,0.).rgb
               + Texture2DSampleLevel(First,FirstSampler,coord0-tangent,0.).rgb
               + Texture2DSampleLevel(First,FirstSampler,coord0+across,0.).rgb
               + Texture2DSampleLevel(First,FirstSampler,coord0-across,0.).rgb;
    float3 bBlur=Texture2DSampleLevel(Second,SecondSampler,coord1+tangent,0.).rgb
               + Texture2DSampleLevel(Second,SecondSampler,coord1-tangent,0.).rgb
               + Texture2DSampleLevel(Second,SecondSampler,coord1+across,0.).rgb
               + Texture2DSampleLevel(Second,SecondSampler,coord1-across,0.).rgb;
    A=lerp(A,cube.decode(aBlur*.25),haze*.773);
    B=lerp(B,cube.decode(bBlur*.25),haze*.773);
}
float3 scene=lerp(A*(1.-.552*blocked.x),B*(1.-.552*blocked.y),Survey.x);
if(Survey.z>.0001){
    float3 C=cube.decode(Texture2DSampleLevel(AfterA,AfterASampler,coord0,0.).rgb);
    float3 D=cube.decode(Texture2DSampleLevel(AfterB,AfterBSampler,coord1,0.).rgb);
    scene=lerp(scene,lerp(C,D,Survey.x),Survey.z);
}
float cosi=saturate(abs(dot(normalize(N),View)));
float fresnel=pow(1.-cosi,4.25);
float3 reflection=scene/(1.+scene*.062);
float3 tone=lerp(float3(1.,.972,.912),float3(.86,.949,1.),Survey.z);
float mask=lerp(.926,1.,smoothstep(.04,.41,N.z));
float weight=lerp(blocked.x,blocked.y,Survey.x);
float3 response=reflection*tone*TintStrength.rgb*mask*(.32+1.263*fresnel)*(1.+.821*Survey.z);
return float4(response,weight);
