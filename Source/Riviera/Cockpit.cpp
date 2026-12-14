#include "RivieraDrive.h"
#include "Engine/CanvasRenderTarget2D.h"
#include "Engine/TextureRenderTarget2D.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "CanvasItem.h"
#include "Styling/CoreStyle.h"
#include "ShowFlags.h"
using namespace Riviera;

void ARivieraDrive::PrepareCockpit()
{
    Cluster=UCanvasRenderTarget2D::CreateCanvasRenderTarget2D(this,UCanvasRenderTarget2D::StaticClass(),1024,384);
    if(Cluster){
        Cluster->ClearColor=FLinearColor(.003f,.005f,.012f,1);
        Cluster->OnCanvasRenderTargetUpdate.AddDynamic(this,&ARivieraDrive::DrawCluster);
        Cluster->UpdateResource();
    }
    auto* Surface=NewObject<UTextureRenderTarget2D>(this);
    Surface->ClearColor=FLinearColor(.02f,.035f,.061f);
    Surface->InitCustomFormat(640,200,PF_FloatRGBA,true);
    Surface->UpdateResourceImmediate(true);
    Mirror=NewObject<USceneCaptureComponent2D>(this);
    Mirror->SetupAttachment(RootComponent);
    Mirror->SetRelativeLocationAndRotation(FVector(-183,0,133),FRotator(.91,180,0));
    Mirror->TextureTarget=Surface;
    Mirror->FOVAngle=87.f;Mirror->CaptureSource=ESceneCaptureSource::SCS_SceneColorHDR;
    Mirror->bCaptureEveryFrame=false;Mirror->bCaptureOnMovement=false;
    Mirror->LODDistanceFactor=3.18f;
    Mirror->ShowFlags.SetMotionBlur(false);
    Mirror->ShowFlags.SetDynamicShadows(Quality==2);
    Mirror->ShowFlags.SetAmbientOcclusion(false);
    Mirror->ShowFlags.SetScreenSpaceReflections(false);
    Mirror->ShowFlags.SetAntiAliasing(false);
    Mirror->ShowFlags.SetSeparateTranslucency(false);
    Mirror->HiddenActors.Add(this);
    Mirror->RegisterComponent();
    for(auto& B:Body)if(B.Finish){
        if(B.Surface==TEXT("LCD")&&Cluster)B.Finish->SetTextureParameterValue(TEXT("Cluster"),Cluster);
        if(B.Surface==TEXT("RearView")||B.Surface==TEXT("doorMirror")){
            B.Finish->SetTextureParameterValue(TEXT("LiveMirror"),Surface);
            B.Finish->SetScalarParameterValue(TEXT("MirrorOn"),1.f);
            B.Finish->SetScalarParameterValue(TEXT("ThroughGlass"),B.Surface==TEXT("doorMirror")?.218f:.746f);
        }
    }
}
void ARivieraDrive::UpdateCockpit(double dt)
{
    MirrorTimer-=dt;
    // The instrument redraw includes Slate glyphs. Avoid submitting it on the
    // same frame as the rear-view scene. Keep the panel current if the
    // display rate falls below the requested mirror refresh.
    if(!bInside)bPanelDue=false;
    if(bPanelDue&&Cluster){Cluster->FastUpdateResource();bPanelDue=false;}
    else if(MirrorTimer<=.000001||Frames==46){
        if(Mirror&&(!bIntro||Frames==46))Mirror->CaptureScene();
        MirrorTimer=bInside?1./(Quality==0?18.:28.):.44;
        bPanelDue=Cluster&&bInside;
    }
}
void ARivieraDrive::DrawCluster(UCanvas* Panel,int32 Width,int32 Height)
{
    if(!Panel)return;
    auto ink=[&](const FString& Text,double X,double Y,float Size,FLinearColor Color,bool bBold=false){
        auto face=FCoreStyle::GetDefaultFontStyle(bBold?TEXT("Bold"):TEXT("Regular"),FMath::RoundToInt(Size));
        FCanvasTextItem Label(FVector2D(X,Y),FText::FromString(Text),face,Color);
        Label.Font=GEngine->GetMediumFont();
        Label.bCentreX=true;Label.bCentreY=true;
        Panel->DrawItem(Label);
    };
    FLinearColor Blue(.293f,.661f,1.f,1.f),Cool(.723f,.856f,1.f,1.f);
    float dim=bNight?.79f:1.f;
    const auto white=FLinearColor::White*dim;
    for(int i=0;i<16;i++){
        double y=12.+i*24.;
        float a=float(15-i)/15.f;
        Panel->K2_DrawLine(FVector2D(0,y),FVector2D(Width,y),26.f,FLinearColor(.002f+.013f*a,.004f+.022f*a,.009f+.04f*a,1.f));
    }
    ink(TEXT("W 1 6"),783,107,18,Cool,true);
    ink(FString::Printf(TEXT("%d   RPM"),FMath::RoundToInt(float(Car.rpm*.01))*100),236,107,18,Cool);
    auto Gear=Car.gear<0?FString(TEXT("R")):Car.gear?FString::FromInt(Car.gear):FString(TEXT("N"));
    ink(Gear,235,204,73,white,true);
    ink(Car.manual?TEXT("MANUAL"):TEXT("AUTO"),235,276,14,Blue,true);
    ink(FString::FromInt(FMath::RoundToInt(Car.Kmh())),782,204,61,white,true);
    ink(TEXT("km/h"),782,276,19,Blue);
    for(int i=0;i<22;i++){
        FLinearColor c=(i<Car.rpm*.00275?(i>18?FLinearColor(1,.092f,.012f):Blue):FLinearColor(.019f,.036f,.065f));
        double q=96.+i*10.4;
        Panel->K2_DrawLine(FVector2D(q,313),FVector2D(q,328),7.f,c);
        Panel->K2_DrawLine(FVector2D(1024-q,313),FVector2D(1024-q,328),7.f,i<22*Car.boost?Blue:FLinearColor(.019f,.036f,.065f));
    }
}

