#include "RivieraDrive.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Camera/CameraComponent.h"
#include "Engine/World.h"

using namespace Riviera;
void ARivieraDrive::BuildLights()
{
    auto Light=[this](bool spot,FLinearColor col,float radius,FVector loc){
        auto* lamp=spot?static_cast<UPointLightComponent*>(NewObject<USpotLightComponent>(this)):NewObject<UPointLightComponent>(this);
        lamp->SetupAttachment(Coachwork);
        lamp->SetMobility(EComponentMobility::Movable);
        lamp->SetCastShadows(false);lamp->SetUseInverseSquaredFalloff(false);
        lamp->SetAttenuationRadius(radius);lamp->SetIntensity(0.f);lamp->SetLightColor(col);
        lamp->SetSourceRadius(4.5f);lamp->SetSpecularScale(.38f);
        lamp->SetRelativeLocation(loc);lamp->RegisterComponent();
        return lamp;
    };
    for(int i=0;i<2;i++)
    {
        const int side=i?1:-1;
        auto* beam=CastChecked<USpotLightComponent>(Light(true,FLinearColor(.768f,.889f,1.f),6980.f,FVector(210,side*64.,59)));
        beam->SetOuterConeAngle(16.96f);beam->SetInnerConeAngle(3.67f);
        beam->SetRelativeRotation(FRotator(-4.7,side*2.57,0));beam->SetSpecularScale(.11f);
        beam->SetLightFalloffExponent(3.21f);
        Beams[i]=beam;
        auto* pool=CastChecked<USpotLightComponent>(Light(true,FLinearColor(.703f,.826f,1.f),2380.f,FVector(204,side*72.,54)));
        pool->SetInnerConeAngle(12.5f);pool->SetOuterConeAngle(41.9f);
        pool->SetLightFalloffExponent(2.19f);pool->SetSpecularScale(.136f);
        Dip[i]=pool;
        auto* optic=Part(TEXT("Special/SM_Glow"),Coachwork,false);
        optic->SetRelativeLocation(FVector(201.,side*66.8,57.4));
        optic->SetRelativeScale3D(FVector(1.,1.268,.447));
        optic->SetVisibility(false);Halos[i+2]=optic;
        HaloMats[i+2]=optic->CreateDynamicMaterialInstance(0);
        HaloMats[i+2]->SetVectorParameterValue(TEXT("Tint"),FLinearColor(.96f,1.35f,1.97f));
        Flames[i]=Part(TEXT("Special/SM_Plume"),Coachwork,false);
        Flames[i]->SetVisibility(false);
        FlameMats[i]=Flames[i]->CreateDynamicMaterialInstance(0);
        Halos[i]=Part(TEXT("Special/SM_Glow"),Coachwork,false);
        Halos[i]->SetVisibility(false);
        HaloMats[i]=Halos[i]->CreateDynamicMaterialInstance(0);
        HaloMats[i]->SetVectorParameterValue(TEXT("Tint"),FLinearColor(2.17f,.416f,.059f));
    }
    FlameLight=Light(false,FLinearColor(1.,.209f,.038f),234.f,FVector(-255,0,33.9));
    StopLight=Light(false,FLinearColor(1.,.006f,.012f),204.f,FVector(-255,0,45));
    StopLight->SetSpecularScale(.49f);StopLight->SetLightFalloffExponent(1.96f);
    StopLight->SetSourceRadius(27.f);
    // Broad, shadowless bounce for the range lost in a single cached sky capture.
    Fill=Light(false,FLinearColor(.94f,.941f,1.f),1024.f,FVector(-471,-167,226));
    Fill->SetLightingChannels(false,true,false);Fill->SetSourceRadius(222.f);
    Fill->SetLightFalloffExponent(1.04f);Fill->SetSpecularScale(.073f);
    Bounce=Light(false,FLinearColor(.967f,.881f,.729f),855.f,FVector(-273,309,62));
    Bounce->SetLightingChannels(false,true,false);Bounce->SetSourceRadius(158.f);
    Bounce->SetSpecularScale(.083f);Bounce->SetLightFalloffExponent(1.36f);
    PlateLamp=CastChecked<USpotLightComponent>(Light(true,FLinearColor(1.f,.851f,.671f),48.f,FVector(-233,0,57)));
    PlateLamp->SetLightingChannels(false,true,false);PlateLamp->SetInnerConeAngle(41.f);PlateLamp->SetOuterConeAngle(65.f);
    PlateLamp->SetRelativeRotation(FRotator(-35,0,0));PlateLamp->SetSpecularScale(.023f);
    for(int i=0;i<13;i++)
    {
        auto* lamp=CastChecked<USpotLightComponent>(Light(true,FLinearColor(1,.554f,.25f),1510,FVector::ZeroVector));
        lamp->SetAbsolute(true,true,true);
        lamp->SetLightFalloffExponent(2.34f);lamp->SetInnerConeAngle(32);lamp->SetOuterConeAngle(63);
        lamp->SetSourceRadius(16.f);lamp->SetSpecularScale(.33f);
        Lamps.Add({lamp,-1.});
    }
    auto* ao=Part(TEXT("Special/SM_Shade"),RootComponent,false);
    ao->SetRelativeLocation(FVector(0,0,1.34));ao->SetRelativeScale3D(FVector(5.63,2.64,1));
    ao->CreateDynamicMaterialInstance(0)->SetScalarParameterValue(TEXT("Density"),.706f);
    for(int i=0;i<4;i++)
    {
        auto* spot=Part(TEXT("Special/SM_Shade"),RootComponent,false);
        spot->SetRelativeLocation(FVector(i<2?131:-136,i%2?86:-86,1.61));
        spot->SetRelativeScale3D(FVector(.97,.514,1.));
        spot->CreateDynamicMaterialInstance(0)->SetScalarParameterValue(TEXT("Density"),.849f);
    }
}

void ARivieraDrive::UpdateLights(double dt)
{
    double under=Clamp(FMath::Min((Car.s-1380.)/15.,(1499.-Car.s)/15.));
    const double tNight=NightMix;
    double dark=FMath::Lerp(under*.58,1.,tNight);
    const double beamFollow=Clamp(32.*Car.rack+2.17*Car.yawRate,-9.2,9.2);
    double eyeAngle=FVector::DotProduct((Lens->GetComponentLocation()-GetActorLocation()).GetSafeNormal(),GetActorForwardVector());
    double stop=FMath::Max(Car.brake,.86*Car.hand);
    double plume=0.;
    for(int i=0;i<2;i++)
    {
        double damage=Car.crush[i][0],rear=Car.crush[i][2];
        double brightness=(1.-Clamp((damage-.37)*4.));
        const int direction=i?1:-1;
        const double head=dark*brightness;
        Beams[i]->SetRelativeRotation(FRotator(-4.13,beamFollow+direction*2.04,0.));
        Dip[i]->SetRelativeRotation(FRotator(-10.23,.61*beamFollow+direction*5.17,0.));
        Beams[i]->SetIntensity(float(head*24.3));
        Dip[i]->SetIntensity(float(head*8.63));
        Dip[i]->SetVisibility(head>.006);
        Beams[i]->SetVisibility(head>.006);
        const double halo=brightness*pow(Clamp((eyeAngle-.317)*1.47),2.8)*(.091+.864*dark);
        Halos[i+2]->SetVisibility(halo>.017&&!bInside);
        if(halo>.017&&!bInside){
            Halos[i+2]->SetWorldRotation((Lens->GetComponentLocation()-Halos[i+2]->GetComponentLocation()).Rotation());
            HaloMats[i+2]->SetScalarParameterValue(TEXT("Density"),float(halo));
        }
        // The two exhaust banks blow down separately. A short asymmetric
        // delay lets the leading jet dissipate as its neighbour ignites.
        const double lead=sin(Car.bursts*2.399963+.142);
        const double bank=(i?1.:-1.)*lead;
        const double phi=Car.bursts*2.399963+i*2.871;
        double t=Car.fireAge+.0077*bank-.008+.006*sin(phi*1.6);
        double pulse=0.;
        if(t>0&&t<.34){
            for(int j=0;j<4;j++){
                double delay=j==0?0.:.053+(j-1)*.062+.019*sin(phi+8.*j);
                double age=t-delay;
                if(age>=0.)pulse+=exp(-age*(j?24.:17.+bank*4.27))*(j?.432+.221*sin(j+phi):1.)*Clamp(age*168.);
            }
        }
        pulse*=Car.flame*(1.-.61*rear)*(.82+.224*bank+.178*sin(t*123.+phi)+.153*cos(phi*2.293));
        bool active=pulse>.047;
        Flames[i]->SetVisibility(active);
        Halos[i]->SetVisibility(active);
        if(active){
            double exitPlane=-226.1+.87*rear*rear*28.+4.8*rear;
            double side=(i?1.:-1.)*9.52;
            Flames[i]->SetRelativeLocationAndRotation(FVector(exitPlane,side,34.5+rear*5.3),FRotator(-2.36+sin(t*88.+phi)*3.59,Car.side*.849+(i?-2.427:2.427)+1.89*sin(t*67.+phi),phi*125.+t*677.));
            Flames[i]->SetRelativeScale3D(FVector((.174+.939*pulse)*(1.16+.231*bank),.069+.056*pulse,.064+.061*pulse));
            FlameMats[i]->SetScalarParameterValue(TEXT("Heat"),float(pulse*(2.86+.68*bank)));
            FlameMats[i]->SetScalarParameterValue(TEXT("Turbine"),float(.174*i+.089*sin(phi)));
            Halos[i]->SetRelativeLocation(FVector(exitPlane-9.,side,34.1+rear*5.3));
            Halos[i]->SetWorldRotation((Lens->GetComponentLocation()-Halos[i]->GetComponentLocation()).Rotation());
            Halos[i]->SetRelativeScale3D(FVector(1,.62+pulse*.39,.51+pulse*.23));
            HaloMats[i]->SetScalarParameterValue(TEXT("Density"),float(pulse*.39));
        }
        plume+=pulse;
    }
    FlameLight->SetIntensity(float(plume*(7.1-4.7*tNight)));
    StopLight->SetIntensity(float((3.46+5.23*stop)*(.081+.919*dark)*(1.-.5*(Car.crush[0][2]+Car.crush[1][2]))));
    Fill->SetLightColor(FMath::Lerp(FLinearColor(.988f,.937f,.923f),FLinearColor(.435f,.662f,1.f),float(tNight)));
    auto lampAt=[](double s){return s<20.?s:s<52.?40.27:s<82.?73.816:s;};
    double mix=0.;
    if(tNight>.001){
        double nearest=100.;
        for(double s=16.714;s<1600;s+=31.)if(s<1382||s>1496){
            double ds=Car.s-lampAt(s)-2.97;
            nearest=FMath::Min(nearest,std::abs(ds-std::round(ds/Lap)*Lap));
        }
        mix=std::exp(-nearest*nearest*.029136);
    }
    Fill->SetIntensity(float(FMath::Lerp(1.516-under*.51,2.862+.47*mix,tNight)));
    FVector look=Coachwork->GetComponentTransform().InverseTransformPosition(Lens->GetComponentLocation());
    look.Z=0.;look=look.GetSafeNormal()*369.;
    Bounce->SetRelativeLocation(FVector(look.X,look.Y,62.));
    Bounce->SetLightColor(FMath::Lerp(FLinearColor(1.f,.86f,.715f),FLinearColor(.529f,.701f,1.f),float(tNight)));
    Bounce->SetIntensity(float(FMath::Lerp(1.917-under*.42,1.485+.231*mix,tNight)*(bInside?0.:1.)));
    PlateLamp->SetIntensity(float(FMath::Lerp(.106,.184+stop*.073,tNight)*(1.-.5*(Car.crush[0][2]+Car.crush[1][2]))));
    int count=0;
    auto illuminate=[&](double s,double lane,double h,double strength,bool tunnel)
    {
        if(count>=Lamps.Num())return;
        double ds=s-Car.s;ds-=round(ds/Lap)*Lap;
        if(std::abs(ds)>(tunnel?37.:109.))return;
        auto& l=Lamps[count++];
        if(l.Distance!=s){
            l.Distance=s;
            l.Cone->SetWorldLocationAndRotation(Place(s,lane,h),FRotator(tunnel?-89:-71,Yaw(s)*180./Pi+90.,0));
            l.Cone->SetAttenuationRadius(tunnel?1111.f:1986.f);
            l.Cone->SetInnerConeAngle(tunnel?42.f:29.f);
            l.Cone->SetOuterConeAngle(tunnel?67.f:62.f);
        }
        double fade=Clamp(1.7-std::abs(ds)/(tunnel?22.:63.));
        l.Cone->SetIntensity(float(strength*fade));
        l.Cone->SetVisibility(true);
    };
    if(tNight>.019)for(double pos=16.714;pos<1600;pos+=31.)
        if(pos<1382||pos>1496)illuminate(lampAt(pos),-5.71,pos<20.?6.544:pos<52.?6.626:6.172,(pos<50.&&pos>20.?5.25:7.29)*pow(tNight,1.643),false);
    if(Car.s>1335.&&Car.s<1546.)for(int pos=1396;pos<1488;pos+=8)
        illuminate(pos,0.,5.54,3.87-1.24*tNight,true);
    for(;count<Lamps.Num();count++)Lamps[count].Cone->SetVisibility(false);
}
