#include "RivieraDrive.h"
#include "Footage.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/World.h"
#include "Engine/TextureCube.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/PlayerController.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Misc/CommandLine.h"
#include "EngineUtils.h"
#include "UnrealClient.h"
#if WITH_EDITOR
#include "ShaderCompiler.h"
#include "AssetCompilingManager.h"
#endif

using namespace Riviera;

ARivieraMode::ARivieraMode()
{
    DefaultPawnClass=ARivieraDrive::StaticClass();
    HUDClass=ARivieraHUD::StaticClass();
    PlayerControllerClass=ARivieraController::StaticClass();
}
ARivieraDrive::ARivieraDrive()
{
    PrimaryActorTick.bCanEverTick=true;
    RootComponent=CreateDefaultSubobject<USceneComponent>(TEXT("RoadContact"));
    Coachwork=CreateDefaultSubobject<USceneComponent>(TEXT("Body"));
    Coachwork->SetupAttachment(RootComponent);
    Lens=CreateDefaultSubobject<UCameraComponent>(TEXT("Lens"));
    Lens->SetupAttachment(RootComponent);
    Lens->SetAbsolute(true,true,true);
    Lens->SetFieldOfView(78.f);
    Lens->bConstrainAspectRatio=false;
    Lens->PostProcessBlendWeight=1;
    auto& P=Lens->PostProcessSettings;
    P.bOverride_AutoExposureMethod=true;P.AutoExposureMethod=AEM_Manual;
    P.bOverride_AutoExposureApplyPhysicalCameraExposure=true;P.AutoExposureApplyPhysicalCameraExposure=false;
    P.bOverride_AutoExposureBias=true;P.AutoExposureBias=-.22f;
    P.bOverride_BloomIntensity=true;P.BloomIntensity=.42f;
    P.bOverride_BloomThreshold=true;P.BloomThreshold=1.12f;
    P.bOverride_MotionBlurAmount=true;P.MotionBlurAmount=.27f;
    P.bOverride_MotionBlurMax=true;P.MotionBlurMax=2.38f;
    P.bOverride_VignetteIntensity=true;P.VignetteIntensity=.24f;
    P.bOverride_AmbientOcclusionIntensity=true;P.AmbientOcclusionIntensity=.913f;
    P.bOverride_AmbientOcclusionRadius=true;P.AmbientOcclusionRadius=62.f;
    P.bOverride_ScreenSpaceReflectionIntensity=true;P.ScreenSpaceReflectionIntensity=85;
    P.bOverride_ScreenSpaceReflectionQuality=true;P.ScreenSpaceReflectionQuality=61;
}
FVector ARivieraDrive::Place(double Distance,double Offset,double Rise)const
{
    double u=Wrap(Distance);
    int i=int(u);double f=u-i,a=Yaw(u);
    if(Road.Num()!=1601)return FVector(0,0,100);
    const auto& L=Road[i];const auto& R=Road[i+1];
    return FVector(L.X+(R.X-L.X)*f-sin(a)*Offset*100,L.Y+(R.Y-L.Y)*f+cos(a)*Offset*100,
        L.Height+(R.Height-L.Height)*f+100*(Rise+Offset*(L.Bank+(R.Bank-L.Bank)*f)));
}
FRotator ARivieraDrive::Align(double Distance,double Angle) const
{
    const auto& T=Road[FMath::Min(1599,int(Wrap(Distance)))];
    double x=T.Slope*cos(Angle)+T.Bank*sin(Angle),y=T.Bank*cos(Angle)-T.Slope*sin(Angle);
    return FRotator(FMath::RadiansToDegrees(atan(x)),FMath::RadiansToDegrees(Yaw(Distance)+Angle),-FMath::RadiansToDegrees(atan(y)));
}
UStaticMeshComponent* ARivieraDrive::Part(const FString& Key,USceneComponent* Parent,bool bShadow)
{
    UStaticMesh* Model=LoadObject<UStaticMesh>(nullptr,*FString::Printf(TEXT("/Game/Drive/%s"),*Key));
    if(!Model)UE_LOG(LogTemp,Error,TEXT("Missing Riviera mesh %s"),*Key);
    auto* Component=NewObject<UStaticMeshComponent>(this);
    Component->SetupAttachment(Parent);
    Component->SetMobility(EComponentMobility::Movable);
    Component->SetStaticMesh(Model);
    Component->SetCastShadow(bShadow);
    Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Component->SetCanEverAffectNavigation(false);
    Component->RegisterComponent();
    return Component;
}
void ARivieraDrive::Assemble()
{
    TArray<FString> Lines;
    FFileHelper::LoadFileToStringArray(Lines,*(FPaths::ProjectContentDir()/TEXT("Data/Assembly.txt")));
    for(auto& Line:Lines)
    {
        TArray<FString> A;
        if(Line.ParseIntoArray(A,TEXT("\t"))<10)continue;
        auto& B=Body.AddDefaulted_GetRef();
        B.Group=A[1];B.Surface=A[2];
        B.Pivot=FVector(FCString::Atod(*A[3]),FCString::Atod(*A[4]),FCString::Atod(*A[5]));
        B.Basis=FQuat(FCString::Atod(*A[6]),FCString::Atod(*A[7]),FCString::Atod(*A[8]),FCString::Atod(*A[9])).GetNormalized();
        B.bRotates=B.Group.StartsWith(TEXT("Hub"));
        if(B.bRotates||B.Group.StartsWith(TEXT("Brake")))B.Hub=FCString::Atoi(*B.Group.Right(1));
        // Keep display and mirror primitives registered. The first view switch
        // should not have to create a render proxy for a live instrument.
        B.bCabin=B.Group==TEXT("Pillars");
        const bool cabinTrim=B.bCabin||B.Group==TEXT("Mirror")||B.Group==TEXT("Cockpit")||B.Group==TEXT("Needle")||B.Group==TEXT("WheelColumn")||A[0].StartsWith(TEXT("Pilot_"));
        B.bOuter=B.Group==TEXT("Outer")||B.Group==TEXT("Helmet")||B.Group==TEXT("Suit")||B.Group.StartsWith(TEXT("Bicep"));
        if(B.Group==TEXT("Helmet"))B.PilotPart=5;
        if(B.Group==TEXT("Suit"))B.PilotPart=4;
        if(B.Group.StartsWith(TEXT("Bicep")))B.PilotPart=B.Group.EndsWith(TEXT("L"))?-3:3;
        if(B.Group.StartsWith(TEXT("Sleeve")))B.PilotPart=B.Group.EndsWith(TEXT("L"))?-2:2;
        if(B.Group.StartsWith(TEXT("Glove")))B.PilotPart=B.Group.EndsWith(TEXT("L"))?-1:1;
        bool shadow=(!cabinTrim||FMath::Abs(B.PilotPart)==1||FMath::Abs(B.PilotPart)==2) && B.Surface!=TEXT("glass") && B.Surface!=TEXT("lens") && B.Surface!=TEXT("led");
        B.Mesh=Part(TEXT("Chiron/SM_")+A[0],Coachwork,shadow);
        B.Mesh->SetRelativeLocationAndRotation(B.Pivot,B.Basis);
        if(!cabinTrim)B.Mesh->SetLightingChannels(true,true,false);
        B.Mesh->SetBoundsScale(1.22f);
        B.Finish=B.Mesh->CreateDynamicMaterialInstance(0);
        if(B.Finish&&B.Surface==TEXT("Leather")){
            float fabric=B.PilotPart?1.f:B.Group==TEXT("WheelColumn")?.52f:0.f;
            B.Finish->SetScalarParameterValue(TEXT("RaceSuit"),fabric);
        }
        if(B.Finish&&B.Surface==TEXT("glass")){
            B.Finish->SetScalarParameterValue(TEXT("Transparency"),.516f);
            B.Mesh->SetTranslucentSortPriority(2);
        }
        B.Mesh->SetVisibility(!B.bCabin&&B.Group!=TEXT("Struts")&&B.Group!=TEXT("Aero"));
    }
    UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST Loaded %d Chiron sections and %d route samples"),Body.Num(),Road.Num());
}
void ARivieraDrive::BeginPlay()
{
    Super::BeginPlay();
    TArray<uint8> Bytes;
    FFileHelper::LoadFileToArray(Bytes,*(FPaths::ProjectContentDir()/TEXT("Data/Terrain.bin")));
    if(Bytes.Num()==sizeof(FRouteSample)*1601){
        Road.SetNumUninitialized(1601);
        FMemory::Memcpy(Road.GetData(),Bytes.GetData(),Bytes.Num());
    }
    else{UE_LOG(LogTemp,Error,TEXT("No terrain samples."));SetActorTickEnabled(false);return;}
    if(APlayerController* PC=Cast<APlayerController>(GetController())){PC->SetInputMode(FInputModeGameOnly());PC->bShowMouseCursor=false;}
    TArray<AActor*> PreviewActors;
    for(TActorIterator<AActor> It(GetWorld());It;++It)
    {
        if(It->ActorHasTag(TEXT("Showroom"))){PreviewActors.Add(*It);continue;}
        if(It->ActorHasTag(TEXT("Sun")))Sun=It->FindComponentByClass<UDirectionalLightComponent>();
        if(It->ActorHasTag(TEXT("Sky")))Sky=It->FindComponentByClass<USkyLightComponent>();
        if(It->ActorHasTag(TEXT("Haze")))Haze=It->FindComponentByClass<UExponentialHeightFogComponent>();
        auto* PartMesh=It->FindComponentByClass<UStaticMeshComponent>();
        if(!PartMesh||!PartMesh->GetMaterial(0))continue;
        FString Surface=PartMesh->GetMaterial(0)->GetName();
        if(It->ActorHasTag(TEXT("Panorama")))Panorama=PartMesh->CreateDynamicMaterialInstance(0);
        if(Surface==TEXT("M_metal")||Surface==TEXT("M_whitePost")||Surface==TEXT("M_zinc")||Surface==TEXT("M_signBlack")||Surface==TEXT("M_guide")){
            if(auto* Shared=Armco.Find(Surface))PartMesh->SetMaterial(0,*Shared);
            else if(auto* MeshMaterial=PartMesh->CreateDynamicMaterialInstance(0)){
                Armco.Add(Surface,MeshMaterial);
                if(Surface==TEXT("M_guide"))Ecology.Add(MeshMaterial);
            }
        }
        if(Surface==TEXT("M_Regatta")||Surface.StartsWith(TEXT("M_Tree"))||Surface.StartsWith(TEXT("M_Canopy"))||Surface==TEXT("M_Limestone")||Surface==TEXT("M_Slabs")||Surface==TEXT("M_Shale")||Surface==TEXT("M_Lime")||Surface==TEXT("M_Shingle")||Surface==TEXT("M_Talus")||Surface==TEXT("M_Pine")||Surface==TEXT("M_PineBark")||Surface==TEXT("M_Maquis")||Surface==TEXT("M_Scarp")||Surface==TEXT("M_Ochre")||Surface==TEXT("M_Shrub")||Surface==TEXT("M_Fescue")||Surface==TEXT("M_Gazania")||Surface==TEXT("M_lit"))Ecology.Add(PartMesh->CreateDynamicMaterialInstance(0));
    }
    for(auto* PreviewActor:PreviewActors)PreviewActor->Destroy();
    Assemble();
    FParse::Value(FCommandLine::Get(),TEXT("RivieraTest="),Run);
    bTunnelReel=Run==TEXT("TunnelCheck")||(Run==TEXT("Reel")&&FParse::Param(FCommandLine::Get(),TEXT("TunnelReel")));
    if(bTunnelReel)TunnelGrid(Car);
    bDriverActive=Run.IsEmpty();
    if(bDriverActive)LoadDriver();
    BuildLights();PrepareCockpit();StartStereo();BeginEffects();PrepareReflections();
    Paint();
    if(!Run.IsEmpty()&&Run!=TEXT("Title")&&!IsInputTest()){bIntro=false;IntroFade=0.;}
    if(Run==TEXT("Photos")){Quality=2;bHide=true;}
    if(FParse::Param(FCommandLine::Get(),TEXT("RivieraHigh")))Quality=2;
    if(FParse::Param(FCommandLine::Get(),TEXT("RivieraFast")))Quality=0;
    if(FParse::Param(FCommandLine::Get(),TEXT("RivieraNight")))bNight=true;
    if(Run==TEXT("Reel")){
#if WITH_EDITOR
        Quality=2;BeginRecording();
#else
        Run.Empty();bIntro=true;IntroFade=1.;
#endif
    }
    if(Sky){
        Gold=LoadObject<UTextureCube>(nullptr,TEXT("/Game/Drive/Textures/Ciel"));
        MidnightSky=LoadObject<UTextureCube>(nullptr,TEXT("/Game/Drive/Textures/Minuit"));
        if(Gold&&MidnightSky)Sky->SourceType=SLS_SpecifiedCubemap;
        else UE_LOG(LogTemp,Warning,TEXT("Riviera HDR sky lighting not found"));
    }
    Theme();TuneQuality();
    UpdateCar(0);UpdateView(0);UpdateLights(0);
}
void ARivieraDrive::Theme()
{
    // Instant in stills and automated inspections. Driving uses a continuous
    // transition with both light probes already resident.
    if(Frames==0||bPhoto||(!Run.IsEmpty()&&!IsInputTest()&&Run!=TEXT("Reel")&&Run!=TEXT("LineCheck")&&Run!=TEXT("Benchmark")))Twilight=bNight?1.:0.;
    UpdateSky(0.);
}
void ARivieraDrive::UpdateSky(double dt)
{
    Twilight=Clamp(Twilight+dt*(bNight?.69:-.86));
    if(LastTwilight==Twilight)return;
    LastTwilight=Twilight;
    const float n=float(Twilight*Twilight*(3.-2.*Twilight));
    NightMix=n;
    if(n==0.f||n==1.f)MirrorTimer=0.;
    const float dusk=4.f*n*(1.f-n);
    Lens->PostProcessSettings.BloomIntensity=.496f+.165f*n;
    Lens->PostProcessSettings.BloomThreshold=.951f-.454f*n;
    if(Panorama)Panorama->SetScalarParameterValue(TEXT("Night"),n);
    for(auto* M:Ecology)if(M)M->SetScalarParameterValue(TEXT("Night"),n);
    for(auto& B:Body)if(B.Finish)B.Finish->SetScalarParameterValue(TEXT("Night"),n);
    if(Sun){
        const float day=12.56f*(1.f-n),moon=1.577f*n,lux=day+moon;
        Sun->SetWorldRotation(FRotator(-12.16+4.96*n,133.18+15.42*n,0.));
        Sun->SetSpecularScale(.345f+.461f*n);
        Sun->SetIntensity(lux);
        FLinearColor color=(FLinearColor(1.f,.711f,.384f)*day+FLinearColor(.417f,.548f,.921f)*moon)*(1.f/lux);
        color.G*=1.f-.163f*dusk;color.B*=1.f-.159f*dusk;
        Sun->SetLightColor(color);
    }
    if(Sky){
        const float day=2.017f*(1.f-n),moon=5.471f*n,total=day+moon;
        Sky->SetIntensity(total);
        Sky->SetLightColor(FLinearColor(.879f+.121f*n,.936f+.048f*n,1.129f-.129f*n));
        if(Gold&&MidnightSky)Sky->SetCubemapBlend(Gold,MidnightSky,moon/total);
    }
    if(Haze){
        Haze->SetFogInscatteringColor(FMath::Lerp(FLinearColor(.486f,.556f,.662f),FLinearColor(.014f,.021f,.046f),n));
        Haze->SetFogDensity(.0087f-.0015f*n+.00054f*dusk);
    }
}
void ARivieraDrive::Capture(FString Name)const
{
    FString Folder=FPaths::ProjectSavedDir()/TEXT("Shots");
    IFileManager::Get().MakeDirectory(*Folder,true);
    FString Filename=FPaths::ConvertRelativePathToFull(Folder/((Run.IsEmpty()?Name:Run+TEXT("_")+Name)+TEXT(".png")));
    FScreenshotRequest::RequestScreenshot(Filename,false,false);
    UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST photo %s"),*Filename);
}

void ARivieraDrive::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
#if WITH_EDITOR
    if(Frames==22 && !Run.IsEmpty()){
        // A cold material cache may still be compiling when the viewport opens.
        // Finish the work before the exposure ramp and video pre-roll end.
        FAssetCompilingManager::Get().FinishAllCompilation();
        if(GShaderCompilingManager)GShaderCompilingManager->FinishAllCompilation();
        UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST capture shaders ready"));
    }
#endif
    double dt=FMath::Min(.10,double(DeltaSeconds));
    Frames++;
    if(!Run.IsEmpty()&&Run!=TEXT("Benchmark"))dt=1./60.;
    if(!bMenu&&!bPhoto)Seconds+=dt;
    if(PhotoSkip>0)PhotoSkip--;
    PhotoTime=FMath::Max(0.,PhotoTime-dt);
    if(Run!=TEXT("Title"))UpdateDrive(dt);else IntroTime+=dt;
    SyncPointer();
    UpdateSky(dt);
    if(bPhoto){UpdateCar(0);UpdateView(0);UpdateLights(0);UpdateEffects(0);UpdateCockpit(dt);}
    else if(!bMenu){UpdateCar(dt);UpdateView(dt);UpdateLights(dt);}
    else {
        // Keep the reflected image and physical lamps in sync with a paused
        // lighting change while all controls and suspension remain frozen.
        if(LastCamera!=Camera){UpdateCar(0);UpdateView(0);}
        UpdateLights(0);UpdateCockpit(dt);
    }
    if(!bMenu&&!bPhoto){UpdateEffects(dt);UpdateCockpit(dt);}
    UpdateFeedback(dt);CheckDriver(dt);
    if(IsInputTest())CheckInputs();
    UpdateStereo(dt);
    if(Run==TEXT("Survey"))SurveyRoad();else UpdateReflections();
    if(Frames==96&&Sky&&!Gold)Sky->RecaptureSky();
    AdaptLight(dt);
    FrameRate+=(1./FMath::Max(.001,double(DeltaSeconds))-FrameRate)*Damp(3.,dt);
    if(Frames>190&&Frames<14000&&DeltaSeconds>0){
        TotalFrameTime+=DeltaSeconds;FrameTotal++;
        MaxFrameTime=FMath::Max(MaxFrameTime,double(DeltaSeconds));
    }
    if(bAdaptive&&!bMenu&&!bPhoto&&(Run.IsEmpty()||Run==TEXT("Benchmark"))&&Frames>115){
        // Fast downshift under sustained load. Isolated I/O stalls have
        // limited weight, and improving resolution takes four good windows.
        ScaleTime+=FMath::Min(.034,double(DeltaSeconds));ScaleFrames++;
        if(DeltaSeconds>.01845f)++OverBudget;
        if(ScaleTime>=.55){
            double hz=ScaleFrames/ScaleTime,old=ScalePercent;
            QualityVotes=(hz>=70.&&OverBudget*10<ScaleFrames)?QualityVotes+1:0;
            if(hz<60.8||OverBudget*4>ScaleFrames){
                const double amount=hz<51.?10.:hz<56.7?7.:4.;
                ScalePercent=FMath::Max(63.,ScalePercent-amount);
                QualityVotes=0;
            }
            if(QualityVotes>=4){ScalePercent=FMath::Min(100.,ScalePercent+4.);QualityVotes=0;}
            OverBudget=0;
            if(old!=ScalePercent)if(auto* C=IConsoleManager::Get().FindConsoleVariable(TEXT("r.ScreenPercentage")))C->Set(float(ScalePercent),ECVF_SetByCode);
            ScaleTime=0;ScaleFrames=0;
        }
    }
    if(Run==TEXT("Benchmark"))CheckTiming();
    if(Run==TEXT("Reel"))QueueFrame();
    if(Run==TEXT("Studio")&&Frames==1126)Capture(TEXT("Menu"));
    if(Run==TEXT("Studio")&&Frames==1142)FPlatformMisc::RequestExit(false);
    if(Run==TEXT("Title")){
        if(Frames==198)Capture(TEXT("intro"));
        if(Frames==220)FPlatformMisc::RequestExit(false);
    }
    // Material tests compare direct light, coat, base and the local HDR sources
    // under identical world and camera transforms. These flags never affect play.
#if WITH_EDITOR
    if(Run==TEXT("GoldenStudy"))GoldenStudy();
    if(Run==TEXT("CanopyStudy")||Run==TEXT("ParallaxStudy"))CanopyStudy();
    if(Run==TEXT("FinishStudy")&&Frames>=103){
        constexpr int hold=29;
        const int idx=(Frames-103)/hold;
        if(idx>=12){FPlatformMisc::RequestExit(false);return;}
        if((Frames-103)%hold==1){
            static constexpr double Coat[12][3]={
                {1,1,0.5},
                {0,0,0.029},
                {0,0.64,0.132},
                {0.14,0.61,0.122},
                {0.303,0.716,0.078},
                {0.436,0.261,0.091},
                {0.135,0.321,0.237},
                {0.226,0.586,0.117},
                {0.402,0.845,0.326},
                {0.274,0.541,0.339},
                {0.201,0.919,0.169},
                {0.027,0.344,0.37}
            };
            FLinearColor test{float(Coat[idx][0]),float(Coat[idx][1]),float(Coat[idx][2]),1.f};
            FLinearColor tune{.723f,1.073f,.439f,1.f};
            for(auto& B:Body)if(B.Finish&&(B.Surface==TEXT("coach")||B.Surface==TEXT("paint"))){
                B.Finish->SetVectorParameterValue(TEXT("SkyCoat"),test);
                B.Finish->SetVectorParameterValue(TEXT("DepthTuning"),tune);
            }
        }
        if((Frames-103)%hold==hold-2)Capture(FString::Printf(TEXT("%02d"),idx));
    }
#endif
    if(Run==TEXT("Photos"))
    {
        
        if(Frames==137||Frames==237||Frames==337||Frames==437||Frames==536)Capture(FString::FromInt(Frames));
        if(Frames==445){bNight=true;Theme();}
        if(Frames==565)FPlatformMisc::RequestExit(false);
    }
}
void ARivieraDrive::EndPlay(const EEndPlayReason::Type Reason)
{
    UpdateFeedback(0.,true);
    if(bDriverActive)SaveDriver();
    EndRecording();
    if(Track.Num()>0)FFileHelper::SaveArrayToFile(TArrayView<const uint8>(reinterpret_cast<const uint8*>(Track.GetData()),Track.Num()*2),*(FPaths::ProjectSavedDir()/(Run+TEXT("_Stereo.pcm"))));
    if(FrameTotal>0)UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST Rendered %d fps %.2f worst %.2f ms"),FrameTotal,FrameTotal/TotalFrameTime,MaxFrameTime*1000.);
    Super::EndPlay(Reason);
}


void ARivieraDrive::HandleTest(double dt)
{
    Input={};
    if(Run==TEXT("Photos")&&Frames==350){Car.s=17.6;bResetView=true;}
    if(Run==TEXT("PortraitStudy")||Run==TEXT("Driver")||Run==TEXT("Tour")||Run==TEXT("Framing")||Run==TEXT("Benchmark")||Run==TEXT("Studio"))TestRoute(dt);
    if(Run==TEXT("Reel"))DriveTake();
    if(Run==TEXT("LineCheck")||Run==TEXT("ImpactCheck")||Run==TEXT("TunnelCheck")){
        int f=Frames-TakeFirst;
        const bool contact=Run==TEXT("ImpactCheck");
        if(f<0)return;
        if(f>=(contact?1200:1800)){FPlatformMisc::RequestExit(false);return;}
        DriveTake();
        constexpr int lap[]={5,72,75,79,81,153,239,261,282,292,303,315,319,327,337,349,382,459,493,543,582,638,678,702,703,704,705,706,709,717,740,822,915,992,1038,1093,1132,1224,1301,1413,1475,1498,1525,1612,1724,1799};
        constexpr int hit[]={0,76,135,164,171,175,178,182,193,213,266,318,386,508,629,647,673,746,777,797,815,831,837,840,841,842,845,849,852,857,862,873,880,890,899,900,906,915,926,938,949,958,982,994,996,1009,1031,1059,1101,1138,1166,1190};
        auto MaybeCapture=[&](int pick){
            if(pick==f)Capture(FString::Printf(TEXT("%04d"),pick));
        };
        constexpr int sun[]={0,45,120,158,227,265,302,339,360,374,386,397,409,437,457,468,480,493,498,502,505,508,514,523,533,547,575,601,621,645,662,685,723,741,763,777,791,800,819,831,866,921,1028,1131,1260,1375,1425,1542,1639,1734,1799};
        if(bTunnelReel){for(int x:sun)MaybeCapture(x);}
        else if(contact){for(int x:hit)MaybeCapture(x);}
        else{for(int x:lap)MaybeCapture(x);}
    }
    if(Run==TEXT("Dynamic"))
    {
        if(Frames==126)Capture(TEXT("00_Sun"));
        if(Frames==143){bNight=true;Theme();}
        if(Frames==203)Capture(TEXT("01_Night"));
        if(Frames>=214&&Frames<290){Input.hand=true;Input.gas=Frames<279?1.:0.;}
        if(Frames==281||Frames==284)Capture(FString::FromInt(Frames));
        if(Frames==304){bNight=false;Theme();ReturnToRoad(false);}
        if(Frames>=344&&Frames<640)
        {
            double t=(Frames-344)/60.;
            Input.gas=1.;Input.hand=t>=2.35&&t<2.85;
            Input.steering=t>=1.98&&t<2.85?1.:t>=2.85&&t<3.32?-1.:0.;
            if(Frames==477||Frames==491||Frames==503||Frames==514||Frames==522||Frames==529||Frames==536||Frames==545||Frames==592)Capture(FString::FromInt(Frames));
        }
        if(Frames==644){ReturnToRoad(false);Car.s=1352;Car.speed=24;Camera=3;bResetView=true;}
        if(Frames==668||Frames==810)Capture(FString::FromInt(Frames));
        if(Frames==826){Camera=0;bResetView=true;}
        if(Frames==839)Capture(TEXT("Gallery"));
        if(Frames==894){ReturnToRoad(false);Car.s=55;Car.speed=55;Car.heading=.94;bResetView=true;}
        if(Frames==910||Frames==921||Frames==956||Frames==1006)Capture(FString::FromInt(Frames));
        if(Frames%30==0){
            UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST f %d s %.2f kmh %.2f steer %.3f slip %.2f g %d hits %d damage %.2f"),Frames,Car.s,Car.Kmh(),Car.rack,Car.Slip()*180./Pi,Car.gear,Car.hits,Car.strain);
        }
        if(Frames==1040)FPlatformMisc::RequestExit(false);
    }
}

