#include "RivieraDrive.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Camera/CameraComponent.h"
#include "ProceduralMeshComponent.h"

using namespace Riviera;
namespace {constexpr int32 RibbonCount=976;}
void ARivieraDrive::BeginEffects()
{
    auto prepare=[this](TArray<FDeliveryFX>& Pool,const FString& Key,int n){
        Pool.Reserve(n);
        for(int i=0;i<n;i++){
            auto& S=Pool.AddDefaulted_GetRef();
            S.Mesh=Part(TEXT("Special/SM_")+Key,RootComponent,false);
            S.Mesh->SetAbsolute(true,true,true);
            S.Mesh->SetVisibility(false);
            if(Key==TEXT("Vapour"))S.Surface=S.Mesh->CreateDynamicMaterialInstance(0);
        }
    };
    prepare(SmokePool,TEXT("Vapour"),152);
    prepare(SparkPool,TEXT("Spark"),42);
    prepare(FragmentPool,TEXT("Shard"),21);
    Rubber=NewObject<UProceduralMeshComponent>(this);
    Rubber->SetupAttachment(RootComponent);Rubber->SetAbsolute(true,true,true);
    Rubber->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Rubber->SetCanEverAffectNavigation(false);Rubber->SetCastShadow(false);
    Rubber->RegisterComponent();
    Strip.Init(FVector::ZeroVector,4*RibbonCount);PrintColor.Init(FColor::Black,4*RibbonCount);
    TArray<FVector2D> UV;
    TArray<int> I;
    for(int j=0;j<RibbonCount;j++){
        int k=4*j;
        I.Append({k,k+2,k+1,k+1,k+2,k+3});
        UV.Append({FVector2D(0,0),FVector2D(1,0),FVector2D(0,1),FVector2D(1,1)});
    }
    Rubber->CreateMeshSection(0,Strip,I,{},UV,PrintColor,{},false);
    Rubber->SetMaterial(0,LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Drive/Surfaces/M_Rubber")));
}
void ARivieraDrive::UpdateRail()
{
    // Position, drag and springback come from the same four deformable
    // spans that displace the tyre and body contact limits in the solver.
    for(int slot=0;slot<4;slot++){
        const auto& p=Car.body.rail[slot];
        if(p.edge==0||std::abs(p.deformation-GuardDepth[slot])<.00052)continue;
        GuardDepth[slot]=p.deformation;
        auto center=Place(p.at,p.edge*8.23,0.);
        double a=Yaw(p.at),amount=p.deformation*100.;
        FLinearColor loc(float(center.X),float(center.Y),float(center.Z),1.f);
        FLinearColor depth(float(-sin(a)*p.edge*amount),float(cos(a)*p.edge*amount),float(p.stretch*amount),1.f);
        const FName l(*FString::Printf(TEXT("GuardLoc%d"),slot)),d(*FString::Printf(TEXT("GuardBend%d"),slot));
        for(auto& Surface:Armco){
            Surface.Value->SetVectorParameterValue(l,loc);
            Surface.Value->SetVectorParameterValue(d,depth);
        }
    }
}
void ARivieraDrive::StraightenGuard()
{
    for(int i=0;i<4;i++)if(GuardDepth[i]>0.){
        GuardDepth[i]=0.;
        const FName name(*FString::Printf(TEXT("GuardBend%d"),i));
        for(auto& Surface:Armco)Surface.Value->SetVectorParameterValue(name,FLinearColor::Black);
    }
}
void ARivieraDrive::ClearSkids()
{
    StraightenGuard();
    MarkHead=0;for(bool& state:HasPrint)state=false;
    if(Rubber){
        PrintColor.Init(FColor::Black,4*RibbonCount);
        Rubber->UpdateMeshSection(0,Strip,{},{},PrintColor,{});
    }
}

void ARivieraDrive::MarkRoad(double dt)
{
    bool update=false;
    for(int j=0;j<4;j++)
    {
        const auto& tyre=Car.patches[j];
        double drag=Clamp((tyre.trail-.219)*1.86)*Clamp((std::abs(Car.speed)-2.)/5.);
        if(drag<.045||tyre.normal<=0.){HasPrint[j]=false;continue;}
        FVector p=GetActorTransform().TransformPosition(FVector((j<2?135.:-136.3),tyre.edge*86.,1.29));
        if(HasPrint[j]&&FVector::DistSquared(p,LastPrint[j])>294.)
        {
            int32 id=MarkHead*4;MarkHead=(MarkHead+1)%RibbonCount;
            auto delta=(p-LastPrint[j]).GetSafeNormal();
            auto axle=FVector::CrossProduct(GetActorUpVector(),delta).GetSafeNormal()*(j<2?13.9:17.43);
            if((LastAcross[j]|axle)<0)axle=-axle;
            const auto before=LastAcross[j].IsNearlyZero()?axle:LastAcross[j];
            Strip[id]=LastPrint[j]-before-delta;Strip[id+1]=LastPrint[j]+before-delta;
            Strip[id+2]=p-axle+delta;Strip[id+3]=p+axle+delta;
            for(int i=0;i<4;i++)PrintColor[id+i]=FColor(uint8(drag*(j<2?158:216)),0,0,255);
            LastPrint[j]=p;LastAcross[j]=axle;update=true;
        }
        if(!HasPrint[j]){HasPrint[j]=true;LastPrint[j]=p;LastAcross[j]=FVector::ZeroVector;}
    }
    if(update)Rubber->UpdateMeshSection(0,Strip,{},{},PrintColor,{});
}
void ARivieraDrive::UpdateEffects(double dt)
{
    // A frozen plume still has to face a moving lens.
    if(bPhoto){
        FVector view=Lens->GetComponentLocation();
        for(auto& P:SmokePool)if(P.Life>0){
            float age=1.f-P.Life/P.Total;
            FRotator look=(view-P.Point).Rotation();look.Roll=P.Roll+65.*age;
            P.Mesh->SetWorldRotation(look);
            float fade=float(Clamp((FVector::Dist(P.Point,view)-65.)/159.));
            P.Surface->SetScalarParameterValue(TEXT("Density"),P.Power*(1.f-age)*(1.f-age)*fade);
        }
        return;
    }
    auto unused=[](TArray<FDeliveryFX>& Pool)->FDeliveryFX&{
        auto* free=&Pool[0];
        for(auto& P:Pool){if(P.Life<=0)return P;if(P.Life<free->Life)free=&P;}
        return *free;
    };
    auto jitter=[this](){return Random.FRand()*2.f-1.f;};
    auto puff=[&](int kind,FVector at,FVector velocity,float size,float life,float density,FLinearColor tint){
        auto& P=unused(SmokePool);
        P.Mesh->SetVisibility(true);P.Kind=kind;P.Life=P.Total=life;
        P.Roll=jitter()*180.f;P.Point=at;P.Speed=velocity;
        P.Size=size;P.Power=density;P.Surface->SetVectorParameterValue(TEXT("Tint"),tint);
    };
    const auto space=GetActorTransform();
    FVector right=GetActorRightVector(),nose=GetActorForwardVector();
    double v=std::abs(Car.speed);
    double gallery=Clamp(FMath::Min((Car.s-1389.)*.12,(1491.-Car.s)*.12));
    double atLamp=(Car.s-14.)/31.;atLamp-=round(atLamp);
    float energy=float(exp(-atLamp*atLamp*28.));
    auto vapor=FMath::Lerp(FLinearColor(.114f,.134f,.176f),FLinearColor(.334f,.283f,.243f),energy);
    FLinearColor cloud=FMath::Lerp(FLinearColor(.567f,.584f,.617f)*float(1.-gallery*.47),vapor,float(NightMix));
    SmokeTimer-=dt;SteamTimer-=dt;LastGrind-=dt;
    if(SmokeTimer<=0.&&v>3.5){
        double peak=0.;
        for(int i=0;i<4;i++)
        {
            const auto& tyre=Car.patches[i];
            const int side=tyre.edge>0?1:-1;
            const bool rear=i>=2;
            const double energyLoss=Clamp((tyre.trail-(rear?.314:.452))*(rear?1.49:1.92));
            // Load transfer and the cross-flow around the body decide which rear
            // contact patch makes the dense, low part of the smoke trail.
            const double loadBias=Clamp((tyre.load-.237)*3.72,-.487,.453);
            const double wake=Clamp(side*(Car.side-Car.yawRate*1.49)*.079,-1.,1.);
            const double smoke=energyLoss*Clamp((v-3.5)/8.7)*(rear?1.:.52)*(.939+loadBias+.168*wake);
            if(smoke<.045||tyre.normal<=0.)continue;
            peak=FMath::Max(peak,Clamp(smoke));
            int n=FMath::Clamp(int(v*dt*(rear?1.45:.928))+1,1,rear?3:2);
            for(int j=0;j<n;j++){
                double x=rear?-149.:124.;
                FVector pos=space.TransformPosition(FVector(x+jitter()*6.,side*88.+jitter()*7.,10.9+4.*jitter()));
                pos-=(nose*Car.speed+right*Car.side)*(dt*100.*j/n);
                const double scatter=sin(Simulated*25.+side*4.6)*.52+.29*cos(Simulated*57.)+.19*jitter();
                auto vel=nose*(79.+jitter()*169.+Car.speed*(11.7+8.49*wake))+right*(side*116.+jitter()*157.+Car.side*31.+231.*scatter)+FVector(0,0,124.+99.*jitter()+77.*scatter+47.*wake);
                vel+=FVector(-133.,162.,3.)*(.547+.321*cos(Simulated*.77));
                const double rate=Clamp(dt*65./n,.45,1.1);
                float power=float(smoke*(.131+.054*jitter()+.059*scatter)*rate);
                const auto colour=FMath::Lerp(cloud,cloud*FLinearColor(1.084f,.734f,.463f),float(tyre.grit));
                puff(0,pos,vel,43.f+jitter()*13.f,.792f+jitter()*.196f+float(.118*wake),power,colour);
                if(j==0){
                    FVector curl=right*(side*47.+Car.side*73.+93.*scatter)+nose*(Car.speed*48.+76.*jitter())+FVector(0,0,122.);
                    puff(0,pos+right*side*3.,curl,35.f+jitter()*9.f,.275f,power*1.481f,colour*.926f);
                }
                if(j==0&&rear&&jitter()>.58f){
                    FVector eddy=right*(side*278.+Car.side*28.)+nose*(158.*jitter())+FVector(0,0,204.+94.*jitter());
                    puff(0,pos+right*side*16.,eddy,41.f+jitter()*16.f,.683f+jitter()*.149f,power*1.28f,colour*1.094f);
                }
            }
        }
        if(peak>0.)SmokeTimer=.009+(.011*(1.-peak));
    }
    if(Car.steam>.014&&SteamTimer<0.){
        auto p=space.TransformPosition(FVector(158.+jitter()*22.,Clamp(Car.leakSide*1.315,-1.,1.)*51.+jitter()*12.,71.));
        puff(1,p,FVector(0,0,127.+jitter()*26.)+nose*(-32.+Car.speed*52.)+right*(jitter()*27.+28.*Car.leakSide),39,.824f,float(Car.steam)*.519f,cloud*1.34f);
        SteamTimer=.028;
    }
    UpdateRail();
    bool impact=Car.hits!=PreviousImpact&&Car.hits>0;
    if(impact||(Car.grind>.3&&LastGrind<0.)){
        int edge=impact?Car.hitSide:(Car.lane>0?1:-1);
        FVector contact=Place(impact?Car.hitStation:Car.contactS,edge*8.09,.51);
        FVector inward=FRotator(0,Yaw(Car.s)*180./Pi,0).RotateVector(FVector(0,-edge,0));
        float power=float(impact?Clamp((Car.closing-.8)/14.):.21*Car.grind);
        if(impact)for(int j=0;j<4+int(12*power);j++)
        {
            FVector spray=inward*(198.+jitter()*136.)+nose*jitter()*288.+FVector(0,0,103.+jitter()*86.);
            puff(2,contact+spray*.063,spray,90.f,.6f+.19f*jitter(),.37f*power,edge>0?cloud:cloud*FLinearColor(.93f,.72f,.49f));
        }
        for(int kind:{0,1}){
            auto& pool=kind?FragmentPool:SparkPool;
            int n=kind?(impact?int(2+19*power):0):int(2+power*(edge>0?40:17));
            for(int i=0;i<n;i++){
                auto& P=unused(pool);
                P.Kind=kind;P.Point=contact+inward*3.;P.Life=P.Total=kind?1.18f+.3f*jitter():.315f+.18f*jitter();
                P.Speed=inward*(410.+jitter()*279.)+nose*(jitter()*516.-196.)+FVector(0,0,227.+jitter()*331.);
                P.Speed*=double(power+.43f)*(kind?.81:1.36);
                P.Speed+=nose*(Car.contactV*(kind?27.:11.)*(.723+.448*jitter()));
                P.Roll=jitter()*180.f;P.Size=kind?.052f+.041f*jitter():.084f+.049f*jitter();
                P.Mesh->SetVisibility(true);
            }
        }
        LastGrind=.04;
    }
    if(impact)PreviousImpact=Car.hits;
    const FVector eyePoint=Lens->GetComponentLocation();
    for(auto& P:SmokePool)if(P.Life>0){
        P.Life-=float(dt);
        if(P.Life<=0.){P.Mesh->SetVisibility(false);continue;}
        float age=1.f-P.Life/P.Total;
        if(P.Kind==0){
            // Shed vortices break up the two parallel trails after they leave the arches.
            const double phase=P.Point.X*.0097+P.Point.Y*.014+Simulated*3.719;
            P.Speed+=FVector(-73.+147.*sin(phase),99.+146.*cos(phase),97.*sin(phase*.83))*dt;
        }
        P.Speed*=exp(-dt*(P.Kind==2?3.:1.16));P.Speed.Z+=dt*44.;P.Point+=P.Speed*dt;
        float size=P.Size*((P.Kind==0?.74f:.92f)+age*4.17f)/100.f;
        FRotator look=(eyePoint-P.Point).Rotation();look.Roll=P.Roll+65.*age;
        P.Mesh->SetWorldLocationAndRotation(P.Point,look);
        P.Mesh->SetWorldScale3D(FVector(1.,size*(P.Kind==0?1.19:1.),size*(P.Kind==0?.749:.86)));
        float fade=float(Clamp((FVector::Dist(P.Point,eyePoint)-65.)/159.));
        P.Surface->SetScalarParameterValue(TEXT("Density"),P.Power*(1.f-age)*(1.f-age)*fade);
    }
    for(auto* pool:{&FragmentPool,&SparkPool})for(auto& P:*pool)if(P.Life>0.){
        P.Life-=float(dt);
        if(P.Life<=0.){P.Mesh->SetVisibility(false);continue;}
        P.Point+=P.Speed*dt;P.Speed.Z-=981.*dt;
        if(P.Point.Z<GetActorLocation().Z){P.Point.Z=GetActorLocation().Z+1.8;P.Speed.Z=std::abs(P.Speed.Z)*.38;P.Speed*=.78;}
        P.Roll+=510.f*float(dt);
        if(P.Kind){
            P.Mesh->SetWorldLocationAndRotation(P.Point,FRotator(P.Roll*.68,P.Roll*1.2,P.Roll));
            P.Mesh->SetWorldScale3D(FVector(P.Size,P.Size*.73,P.Size*.35));
        }else{
            P.Mesh->SetWorldLocationAndRotation(P.Point,P.Speed.Rotation());
            P.Mesh->SetWorldScale3D(FVector(P.Size*(.33+P.Life/P.Total),.32,.32));
        }
    }
    MarkRoad(dt);
}
