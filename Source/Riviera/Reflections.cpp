#include "RivieraDrive.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Components/PointLightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Engine/TextureRenderTarget2D.h"
#include "Engine/Texture2D.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Misc/CommandLine.h"
#include "ShowFlags.h"
#include "UnrealClient.h"

namespace RivieraLight
{
constexpr int Size=256,Width=Size*3,Height=Size*2,Grid=200,Bytes=Width*Height*4;
constexpr float StepM=1600.f/Grid;

bool IsReflective(const FString& Name)
{
    return Name==TEXT("coach")||Name==TEXT("paint")||Name==TEXT("weave")||Name==TEXT("carbon")
        ||Name==TEXT("chrome")||Name==TEXT("glass")||Name==TEXT("titanium")||Name==TEXT("lens")
        ||Name==TEXT("BlackSatin")||Name==TEXT("enamel")||Name==TEXT("Billet");
}
}

// Two adjacent sets of four-channel photographs follow the car. Both
// lighting conditions are available before a fade between them begins.
void ARivieraDrive::PrepareReflections()
{
    using namespace RivieraLight;
    if(Run==TEXT("Survey")||FParse::Param(FCommandLine::Get(),TEXT("PlainPaint")))return;
    for(int light=0;light<2;light++)
    {
        FString filename=FPaths::ProjectContentDir()/TEXT("Data")/(light?TEXT("Luna.light"):TEXT("Sole.light"));
        if(!FFileHelper::LoadFileToArray(Probes[light],*filename)||Probes[light].Num()!=Grid*Bytes)
        {
            Probes[light].Empty();
            UE_LOG(LogTemp,Warning,TEXT("Reflection survey missing for %s"),*filename);
        }
    }
    if(Probes[0].IsEmpty()||Probes[1].IsEmpty())return;
    for(int i=0;i<4;i++)
    {
        UTexture2D* Pic=UTexture2D::CreateTransient(Width,Height,PF_B8G8R8A8);
        Pic->Filter=TF_Bilinear;
        Pic->AddressX=TA_Clamp;Pic->AddressY=TA_Clamp;
        Pic->SRGB=false;Pic->NeverStream=true;
        Pic->UpdateResource();
        Panels.Add(Pic);
    }
    for(auto& PartInfo:Body)
    {
        if(!PartInfo.Finish||!IsReflective(PartInfo.Surface))continue;
        Lacquer.Add(PartInfo.Finish);
        PartInfo.Finish->SetTextureParameterValue(TEXT("Even"),Panels[0]);
        PartInfo.Finish->SetTextureParameterValue(TEXT("Odd"),Panels[1]);
        PartInfo.Finish->SetTextureParameterValue(TEXT("MoonEven"),Panels[2]);
        PartInfo.Finish->SetTextureParameterValue(TEXT("MoonOdd"),Panels[3]);
    }
    UpdateReflections();
}

void ARivieraDrive::UpdateReflections()
{
    using namespace RivieraLight;
    if(Panels.Num()!=4)return;
    double t=Car.s/StepM;
    int idx=FMath::Clamp(int(t),0,Grid-1);
    bool valid=!Probes[0].IsEmpty()&&!Probes[1].IsEmpty();
    bool changed=false;
    if(valid)for(int slot=0;slot<2;slot++)
    {
        int sample=(idx+slot)%Grid,bank=sample%2;
        if(ProbeIndex[bank]==sample)continue;
        changed=true;
        ProbeIndex[bank]=sample;
        FVector where=Place(sample*StepM,0.,1.27);
        for(auto* M:Lacquer)M->SetVectorParameterValue(bank?TEXT("AtOdd"):TEXT("AtEven"),FLinearColor(float(where.X),float(where.Y),float(where.Z),1.f));
        for(int light=0;light<2;light++)
        {
            auto* Region=new FUpdateTextureRegion2D(0,0,0,0,Width,Height);
            uint8* Src=static_cast<uint8*>(FMemory::Malloc(Bytes));
            FMemory::Memcpy(Src,Probes[light].GetData()+Bytes*sample,Bytes);
            Panels[bank+light*2]->UpdateTextureRegions(0,1,Region,Width*4,4,Src,
                [](uint8* p,const FUpdateTextureRegion2D* r){FMemory::Free(p);delete r;});
        }
    }
    float f=float(FMath::Clamp(t-idx,0.,1.));
    f=f*f*(3.f-2.f*f);
    FLinearColor state(idx%2?1.f-f:f,valid?1.f:0.f,float(NightMix),1.f);
    if(changed||!LastProbe.Equals(state,0.0001f))
    {
        LastProbe=state;
        for(auto* M:Lacquer)M->SetVectorParameterValue(TEXT("Survey"),state);
    }
}

// Editor-only light transport bake, with no setup or capture cost in a shipping build.
// Faces are +X,-X,+Y,-Y,+Z,-Z and have an overscan border to avoid sampling seams.
void ARivieraDrive::SurveyRoad()
{
#if WITH_EDITOR
    using namespace RivieraLight;
    constexpr int First=162,Span=Grid+49;
    const bool bInspect=Run==TEXT("ParallaxStudy")||Run==TEXT("GoldenStudy");
    if(Frames<First&&!bInspect)return;
    int theme=(Frames-First)/Span,idx=(Frames-First)%Span;
    if(bInspect){theme=0;idx=49;}
    if(theme>1){FPlatformMisc::RequestExit(false);return;}
    if(!ProbeCamera){
        auto* Buffer=NewObject<UTextureRenderTarget2D>(this);
        Buffer->ClearColor=FLinearColor::Black;
        Buffer->InitCustomFormat(Size,Size,PF_FloatRGBA,true);
        Buffer->UpdateResourceImmediate(true);
        ProbeCamera=NewObject<USceneCaptureComponent2D>(this);
        ProbeCamera->SetupAttachment(RootComponent);
        ProbeCamera->SetAbsolute(true,true,true);
        ProbeCamera->FOVAngle=92.15f;
        ProbeCamera->TextureTarget=Buffer;
        ProbeCamera->CaptureSource=ESceneCaptureSource::SCS_SceneColorSceneDepth;
        ProbeCamera->bCaptureEveryFrame=false;
        ProbeCamera->bCaptureOnMovement=false;
        ProbeCamera->ShowFlags.SetMotionBlur(false);
        ProbeCamera->ShowFlags.SetAmbientOcclusion(false);
        ProbeCamera->ShowFlags.SetScreenSpaceReflections(false);
        ProbeCamera->ShowFlags.SetAntiAliasing(false);
        ProbeCamera->HiddenActors.Add(this);
        ProbeCamera->RegisterComponent();
        Probes[0].SetNumUninitialized(Bytes*Grid);
    }
    if(idx==0){bNight=theme>0;Theme();}
    idx-=49;
    if(idx<0)return;
    static const FRotator Views[6]={{0,0,0},{0,180,0},{0,90,0},{0,-90,0},{90,0,0},{-90,0,0}};
    double station=idx*StepM;
    Car.s=station;
    UpdateLights(0.);
    for(auto* lamp:Beams)lamp->SetVisibility(false);
    for(auto* lamp:Dip)lamp->SetVisibility(false);
    StopLight->SetVisibility(false);Fill->SetVisibility(false);Bounce->SetVisibility(false);PlateLamp->SetVisibility(false);
    TArray<FLinearColor> Color;
    auto* Result=reinterpret_cast<FColor*>(Probes[0].GetData()+idx*Bytes);
    auto* Resource=ProbeCamera->TextureTarget->GameThread_GetRenderTargetResource();
    for(int view=0;view<6;view++){
        ProbeCamera->SetWorldLocationAndRotation(Place(station,0.,1.27),Views[view]);
        ProbeCamera->CaptureScene();
        if(!Resource->ReadLinearColorPixels(Color,FReadSurfaceDataFlags(RCM_MinMax))||Color.Num()!=Size*Size)
        {
            UE_LOG(LogTemp,Error,TEXT("Probe readback failed"));
            FPlatformMisc::RequestExit(false);
            return;
        }
        for(int y=0;y<Size;y++)for(int x=0;x<Size;x++){
            auto v=Color[x+y*Size];
            // Log2 luminance per channel plus inverse radial depth. Near
            // objects get more precision than the distant coastline.
            float u=(x+.5f-Size*.5f)/(.48158f*Size);
            float w=(y+.5f-Size*.5f)/(.48158f*Size);
            float distance=v.A*FMath::Sqrt(1.f+u*u+w*w);
            const float inv=(distance>2.f&&FMath::IsFinite(distance))?FMath::Clamp(100.f/distance,0.f,1.f):0.f;
            const auto pack=[](float value)->uint8{
                value=FMath::Log2(1.f+FMath::Clamp(value,0.f,31.96f)*32.f);
                return uint8(FMath::Clamp(FMath::RoundToInt(value*25.5f),0,255));
            };
            FColor pixel(pack(v.R),pack(v.G),pack(v.B),uint8(FMath::RoundToInt(FMath::Sqrt(inv)*255.f)));
            Result[(y+Size*(view/3))*Width+x+Size*(view%3)]=pixel;
        }
    }
    if(bInspect){
        ProbeIndex[0]=-1;
        StopLight->SetVisibility(true);Fill->SetVisibility(true);Bounce->SetVisibility(true);PlateLamp->SetVisibility(true);
        UpdateLights(0.);
        return;
    }
    if(idx%25==0)UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST survey %d / %d, %d"),idx,Grid,theme);
    if(idx==Grid-1)
    {
        auto path=FPaths::ProjectSavedDir()/(theme?TEXT("Luna.light"):TEXT("Sole.light"));
        bool ok=FFileHelper::SaveArrayToFile(Probes[0],*path);
        UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST survey saved %s %d"),*path,int(ok));
    }
#endif
}

