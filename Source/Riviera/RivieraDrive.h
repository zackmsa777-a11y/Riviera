#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/PlayerController.h"
#include "DriveModel.h"
#include "ChironMix.h"
#include "DriverFeedback.h"
#include "HAL/PlatformProcess.h"
#include "RivieraDrive.generated.h"

class UCameraComponent;
class UTexture2D;
class UTextureCube;
class UProceduralMeshComponent;
class UStaticMeshComponent;
class UMaterialInstanceDynamic;
class UDirectionalLightComponent;
class USkyLightComponent;
class UExponentialHeightFogComponent;
class USpotLightComponent;
class UPointLightComponent;
class USceneCaptureComponent2D;
class UCanvasRenderTarget2D;
class UAudioComponent;
class URivieraEngineWave;

UCLASS()
class RIVIERA_API ARivieraMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    ARivieraMode();
};

UCLASS()
class RIVIERA_API ARivieraController : public APlayerController
{
    GENERATED_BODY()
public:
    virtual void PreProcessInput(const float DeltaTime, const bool bGamePaused) override;
};

UCLASS()
class RIVIERA_API ARivieraHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};

struct FCarSection
{
    UStaticMeshComponent* Mesh=nullptr;
    UMaterialInstanceDynamic* Finish=nullptr;
    FString Group,Surface;
    FQuat Basis;
    FVector Pivot;
    int32 Hub=-1;
    int32 PilotPart=0;
    bool bRotates=false,bCabin=false,bOuter=false;
};
struct FDeliveryFX
{
    UStaticMeshComponent* Mesh=nullptr;
    UMaterialInstanceDynamic* Surface=nullptr;
    FVector Point=FVector::ZeroVector,Speed=FVector::ZeroVector;
    float Life=0,Total=1,Size=1,Power=0,Roll=0;
    int Kind=0;
};
struct FStreetLamp
{
    USpotLightComponent* Cone=nullptr;
    double Distance=0;
};
struct FRouteSample
{
    float X,Y,UnusedZ,Angle,Height,Slope,Bank;
};
UCLASS()
class RIVIERA_API ARivieraDrive : public APawn
{
    GENERATED_BODY()
public:
    ARivieraDrive();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Lens;
    UPROPERTY(VisibleAnywhere) TObjectPtr<USceneComponent> Coachwork;
    TArray<FCarSection> Body;
    TArray<FRouteSample> Road;
    UDirectionalLightComponent* Sun=nullptr;
    USkyLightComponent* Sky=nullptr;
    UExponentialHeightFogComponent* Haze=nullptr;
    UMaterialInstanceDynamic* Panorama=nullptr;
    TArray<UMaterialInstanceDynamic*> Ecology;
    TMap<FString,UMaterialInstanceDynamic*> Armco;
    double GuardDepth[4]{};
    void UpdateRail();
    void StraightenGuard();
    Riviera::CarState Car;
    Riviera::Controls Input;
    Riviera::FeedbackState Feedback;
    uint64 RumbleHandle[2]{};
    int32 Vibration=2;
    double SaveTimer=0.;
    FString LastDriver;
    bool bDriverActive=false;
    void UpdateFeedback(double dt,bool end=false);
    FString DriverPath()const;
    FString DriverValues()const;
    bool LoadDriver();
    bool SaveDriver();
    void CheckDriver(double dt);
    Riviera::ChironMix Preview;
    TArray<int16> Track;
    double Accumulator=0,Seconds=0,CameraYaw=0,Orbit=0,OrbitLift=0,Zoom=1,Wing=0,Airbrake=0,VelocityFov=0,FrameRate=60;
    int32 Camera=0,Finish=0,Frames=0;
    bool bNight=false,bMenu=false,bMuted=false,bInfo=false,bHide=false,bWing=false,bBackward=false,bOrbiting=false,bBlur=true;
    FString Run;
    bool bPhoto=false,bPhotoUI=true;
    int32 RestoreCamera=0,PhotoSkip=0;
    double EV=0,PhotoTime=0,FocusShift=0;
    int32 Aperture=0;
    void SavePhoto();
    FString TestNotes;
    void PhotoInput(APlayerController* PC,double dt);
    void ClosePhoto();
    void CheckInputs();
    bool IsInputTest() const {return Run==TEXT("Keys")||Run==TEXT("Pad")||Run==TEXT("Replay")||Run==TEXT("Pointer");}
    int32 MenuRow=0,Quality=1,PreviousImpact=0,PreviousFire=0,FrameMark=0,LastCamera=-1;
    bool bIntro=true,bInside=false,bResetView=true,bHoldView=false,bPad=false,bAdaptive=true,bConfirmed=false;
    bool bPanelDue=false;
    double InertialView=0.;
    double MenuTime=0,IntroTime=0,IntroFade=1,PanX=0,PanY=0,Blur=0,OrbitHold=0,MirrorTimer=0,Simulated=0,SmokeTimer=0,SteamTimer=0,LastGrind=0;
    double TotalFrameTime=0,MaxFrameTime=0,ScaleTime=0,ScalePercent=85,TimeSinceQuality=0,ReadyTime=0;
    int32 FrameTotal=0,ScaleFrames=0,OverBudget=0,QualityVotes=0;
    USpotLightComponent* Beams[2]{};
    USpotLightComponent* Dip[2]{};
    double BrakeHeat[2]{};
    UPointLightComponent* FlameLight=nullptr;
    UPointLightComponent* StopLight=nullptr;
    UPointLightComponent* Fill=nullptr;
    UPointLightComponent* Bounce=nullptr;
    USpotLightComponent* PlateLamp=nullptr;
    UStaticMeshComponent* Flames[2]{};
    UMaterialInstanceDynamic* FlameMats[2]{};
    UStaticMeshComponent* Halos[4]{};
    UMaterialInstanceDynamic* HaloMats[4]{};
    TArray<FStreetLamp> Lamps;
    TArray<FDeliveryFX> SmokePool,FragmentPool,SparkPool;
    UProceduralMeshComponent* Rubber=nullptr;
    int32 MarkHead=0;
    FVector LastPrint[4]{},LastAcross[4]{};
    bool HasPrint[4]{};
    TArray<FVector> Strip;
    TArray<FColor> PrintColor;
    void ClearSkids();
    void MarkRoad(double dt);
    FRandomStream Random{7129};
    USceneCaptureComponent2D* Mirror=nullptr;
    UPROPERTY(Transient) TObjectPtr<UCanvasRenderTarget2D> Cluster=nullptr;
    UPROPERTY(Transient) TObjectPtr<UAudioComponent> SoundPlayer=nullptr;
    UPROPERTY(Transient) TObjectPtr<URivieraEngineWave> SoundWave=nullptr;
    UPROPERTY(Transient) TArray<TObjectPtr<UTexture2D>> Panels;
    TArray<UMaterialInstanceDynamic*> Lacquer;
    TArray<uint8> Probes[2];
    int32 ProbeIndex[2]{-1,-1};
    FLinearColor LastProbe=FLinearColor::Black;
    USceneCaptureComponent2D* ProbeCamera=nullptr;
    void PrepareReflections();
    void UpdateReflections();
    void SurveyRoad();
    void BuildLights();
    void UpdateLights(double dt);
    void Paint();
    void CrashLook();
    void ReturnToRoad(bool bRejoin);
    void MenuAction(int Direction);
    void TuneQuality();
    void HandleTest(double dt);
    double LastFrameClock=0.,TunnelEV=0.;
    FString TimingData;
    // The native recorder is enabled in standalone editor runs only.
    FArchive* Output=nullptr;
#if WITH_EDITOR
    FProcHandle Encoder;
    void* ReelPipe=nullptr;
    bool bPipeReel=false;
    int64 TakeBytes=0;
#endif
    int32 TakeFirst=180,TakeLength=1800,TakeCount=0;
    FString Telemetry;
    void BeginRecording();
    void DriveTake();
    void DirectorFrame(int32 Frame, int32 Selection);
    bool bTunnelReel=false;
    int32 Showcase=0,ShowStep=0,SavedCamera=0;
    bool SavedManual=false,SavedAssist=true,SavedNight=false,SavedWing=false;
    void StartShowcase(int32 Selection);
    void AdvanceShowcase(double dt);
    void TakeWheel();
    void BackToTitle();
    void QueueFrame();
    void ReceiveFrame(int32 Width,int32 Height,const TArray<FColor>& Pixels);
    void EndRecording();
    void TestRoute(double dt);
    void CheckTiming();
    void AdaptLight(double dt);
    void BeginEffects();
    void UpdateEffects(double dt);
    void StartStereo();
    void UpdateStereo(double dt);
    void PrepareCockpit();
    void CanopyStudy();
    void GoldenStudy();
    void UpdateCockpit(double dt);
    UFUNCTION() void DrawCluster(UCanvas* Panel,int32 Width,int32 Height);

    FVector Place(double Distance,double Offset=0,double Rise=0) const;
    FRotator Align(double Distance,double Angle) const;
    void Assemble();
    void Theme();
    void UpdateSky(double dt);
    double Twilight=0,LastTwilight=-1,NightMix=0;
    UPROPERTY(Transient) TObjectPtr<UTextureCube> Gold;
    UPROPERTY(Transient) TObjectPtr<UTextureCube> MidnightSky;
    void UpdateCar(double dt);
    void UpdateView(double dt);
    void Capture(FString Name) const;
    void SyncPointer();
    int32 ReadPointer(APlayerController* PC,bool press);
    double PointerX=-10000.,PointerY=-10000.;
    int32 HoverButton=-1;
    FVector2D TestPointer=FVector2D::ZeroVector;
    bool bMouseLatch=false;
    void UpdateDrive(double dt);
    UStaticMeshComponent* Part(const FString& Key,USceneComponent* Parent,bool bShadow=true);
};
