#include "RivieraDrive.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/GameUserSettings.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/CommandLine.h"
#include "InputCoreTypes.h"
#include "HAL/IConsoleManager.h"
#include "UnrealClient.h"
using namespace Riviera;

void ARivieraDrive::Paint()
{
    const FColor Bright[]={FColor(6,92,231),FColor(0,169,227),FColor(235,242,255),FColor(187,23,18),FColor(14,23,41)};
    const FColor Dark[]={FColor(4,47,159),FColor(4,24,52),FColor(10,32,86),FColor(20,12,17),FColor(2,5,11)};
    for(auto& B:Body)if(B.Finish&&(B.Surface==TEXT("coach")||B.Surface==TEXT("paint")||B.Surface==TEXT("chrome")))
        B.Finish->SetVectorParameterValue(TEXT("Lacquer"),FLinearColor::FromSRGBColor(B.Surface!=TEXT("paint")?Bright[Finish]:Dark[Finish]));
}
void ARivieraDrive::CrashLook()
{
    for(auto& B:Body)if(B.Finish && B.Hub<0 && !B.bCabin){
        for(int i=0;i<2;i++){
            auto Z=Car.crush[i];
            B.Finish->SetVectorParameterValue(i?TEXT("RightHit"):TEXT("LeftHit"),FLinearColor(float(Z[0]),float(Z[1]),float(Z[2]),0));
        }
    }
}
void ARivieraDrive::ReturnToRoad(bool Rejoin)
{
    Car.Reset(Rejoin);
    CrashLook();
    bHoldView=false;bResetView=true;bBackward=false;
    Orbit=OrbitLift=PanX=PanY=0;Zoom=1;
    Wing=bWing?1.:0.;Airbrake=VelocityFov=0;
    PreviousImpact=PreviousFire=0;BrakeHeat[0]=BrakeHeat[1]=0.;ClearSkids();
    for(auto* Pool:{&SmokePool,&FragmentPool,&SparkPool})
        for(auto& Item:*Pool){Item.Life=0;Item.Mesh->SetVisibility(false);}
}
void ARivieraDrive::TuneQuality()
{
    auto Set=[](const TCHAR* Key,double V){
        if(IConsoleVariable* CVar=IConsoleManager::Get().FindConsoleVariable(Key))CVar->Set(float(V),ECVF_SetByCode);
    };
    bAdaptive=Quality==1;
    if(Mirror)Mirror->ShowFlags.SetDynamicShadows(Quality==2);
    ScaleFrames=OverBudget=QualityVotes=0;ScaleTime=0.;
    ScalePercent=Quality==0?69.:Quality==1?85.:100.;
    Set(TEXT("r.ScreenPercentage"),ScalePercent);
    Set(TEXT("r.SSR.Quality"),Quality==0?0:Quality==1?2:3);
    Set(TEXT("r.Shadow.CSM.MaxCascades"),Quality==0?2:3);
    Set(TEXT("r.Shadow.MaxCSMResolution"),Quality==0?1024:2048);
    Set(TEXT("r.MaxAnisotropy"),Quality==2?16:8);
    Set(TEXT("r.AmbientOcclusionLevels"),Quality==0?0:1);
    Set(TEXT("r.MotionBlurQuality"),bBlur?2:0);
    Set(TEXT("r.Tonemapper.Sharpen"),Quality==0?.83:.56);
    Lens->PostProcessSettings.MotionBlurAmount=bBlur?.18f:0.f;
}
void ARivieraDrive::MenuAction(int Way)
{
    if(Showcase&&(MenuRow==1||(MenuRow>=3&&MenuRow<=5)||MenuRow==10||MenuRow==11))TakeWheel();
    switch(MenuRow)
    {
        case 0:bMenu=false;break;
        case 1:bNight=!bNight;Theme();break;
        case 2:Finish=(Finish+Way+5)%5;Paint();break;
        case 3:Camera=(Camera+Way+4)%4;bResetView=true;break;
        case 4:Car.assist=!Car.assist;break;
        case 5:Car.manual=!Car.manual;Car.selected=FMath::Max(1,Car.gear);break;
        case 6:Quality=(Quality+Way+3)%3;TuneQuality();break;
        case 7:bBlur=!bBlur;TuneQuality();break;
        case 8:bMuted=!bMuted;break;
        case 9:Vibration=(Vibration+3+Way)%3;break;
        case 10:ReturnToRoad(true);bMenu=false;break;
        case 11:ReturnToRoad(false);bMenu=false;break;
        case 12:
            if(bConfirmed)BackToTitle();else bConfirmed=true;
            break;
        case 13:
            if(bConfirmed){UKismetSystemLibrary::QuitGame(this,Cast<APlayerController>(GetController()),EQuitPreference::Quit,false);}
            else bConfirmed=true;
            break;
    }
}

// Menu controls share the canvas' virtual resolution on 16:9 and ultrawide
// viewports. Keep the OS pointer free while browsing, and only capture it
// once the player returns to the driving camera.
void ARivieraDrive::SyncPointer()
{
    if(!Run.IsEmpty())return;
    const bool show=bIntro||bMenu;
    auto* PC=Cast<APlayerController>(GetController());
    if(!PC||PC->bShowMouseCursor==show)return;
    PC->bShowMouseCursor=show;
    if(show){
        FInputModeGameAndUI mode;
        mode.SetHideCursorDuringCapture(false).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
        PC->SetInputMode(mode);
    }else PC->SetInputMode(FInputModeGameOnly());
    PointerX=PointerY=-10000.;HoverButton=-1;
}
int32 ARivieraDrive::ReadPointer(APlayerController* PC,bool press)
{
    if((!bIntro&&!bMenu)||(!Run.IsEmpty()&&Run!=TEXT("Pointer"))){HoverButton=-1;return -1;}
    int32 w=0,h=0;
    PC->GetViewportSize(w,h);
    const double k=FMath::Min(w/1920.,h/1080.);
    float mx=0,my=0;
    if(k<.05){HoverButton=-1;return -1;}
    if(Run==TEXT("Pointer")){mx=TestPointer.X*k;my=TestPointer.Y*k;}
    else if(!PC->GetMousePosition(mx,my)){HoverButton=-1;return -1;}
    const double x=mx/k,y=my/k,H=h/k;
    bool motion=std::abs(x-PointerX)+std::abs(y-PointerY)>1.;
    if(motion){
        if(PointerX>-9999.)bPad=false;
        PointerX=x;PointerY=y;
    }
    if(press)bPad=false;
    int32 index=-1;
    if(bMenu){
        const double fromTop=y-((H-1016.)*.5+Riviera::Menu::Top);
        int32 row=FMath::RoundToInt(fromTop/Riviera::Menu::Pitch);
        if(x>=72.&&x<736.&&row>=0&&row<Riviera::Menu::Size(bIntro)&&std::abs(fromTop-Riviera::Menu::Pitch*row)<=23.)index=Riviera::Menu::Item(row,bIntro);
        if(index>=0&&MenuRow!=index&&(motion||press)){MenuRow=index;bConfirmed=false;}
    }else if(std::abs(y-(H-175.))<=34.){
        const double slide=FMath::Max(0.,1.-IntroTime*1.5);
        const double u=x-(111.-25.*slide*slide);
        if(u>=-6.&&u<275.)index=0;
        if(u>=300.&&u<522.)index=1;
        if(u>=536.&&u<758.)index=2;
        if(u>=772.&&u<994.)index=3;
    }
    HoverButton=index;
    return press?index:-1;
}

void ARivieraDrive::UpdateDrive(double dt)
{
    auto* PC=Cast<APlayerController>(GetController());if(!PC)return;
    auto Down=[PC](FKey k){return PC->IsInputKeyDown(k);};
    auto Tap=[PC](FKey k){return PC->WasInputKeyJustPressed(k);};
    auto Axis=[PC](FKey k){double f=PC->GetInputAnalogKeyState(k);return Sign(f)*Clamp((std::abs(f)-.095)/.905);};
    bool accept=Tap(EKeys::Enter)||Tap(EKeys::Gamepad_FaceButton_Bottom);
    double analog=Axis(EKeys::Gamepad_LeftX);
    Input.gas=Down(EKeys::W)||Down(EKeys::Up)?1.:FMath::Max(0.,Axis(EKeys::Gamepad_RightTriggerAxis));
    Input.brake=Down(EKeys::S)||Down(EKeys::Down)?1.:FMath::Max(0.,Axis(EKeys::Gamepad_LeftTriggerAxis));
    Input.steering=double(Down(EKeys::D)||Down(EKeys::Right))-double(Down(EKeys::A)||Down(EKeys::Left));
    if(!Input.steering)Input.steering=analog*(.63+.37*std::abs(analog));
    Input.hand=Down(EKeys::SpaceBar)||Down(EKeys::Gamepad_FaceButton_Bottom);
    if(analog||Axis(EKeys::Gamepad_RightTriggerAxis)||Axis(EKeys::Gamepad_LeftTriggerAxis)||Down(EKeys::Gamepad_FaceButton_Bottom)||
       Tap(EKeys::Gamepad_Special_Right)||Tap(EKeys::Gamepad_FaceButton_Left)||Tap(EKeys::Gamepad_FaceButton_Top)||
       Tap(EKeys::Gamepad_DPad_Right)||Tap(EKeys::Gamepad_DPad_Left)||Tap(EKeys::Gamepad_RightThumbstick))bPad=true;
    if(Down(EKeys::W)||Down(EKeys::SpaceBar)||Tap(EKeys::Enter)||Tap(EKeys::Escape))bPad=false;
    if(Tap(EKeys::F)&&GEngine&&GEngine->GameViewport)GEngine->GameViewport->HandleToggleFullscreenCommand();
    if(!bMenu&&(bPhoto||Tap(EKeys::Tab)||Tap(EKeys::Gamepad_LeftThumbstick))){
        if(bPhoto&&(Tap(EKeys::Tab)||Tap(EKeys::Gamepad_LeftThumbstick))){ClosePhoto();return;}
        if(!bPhoto){
            bPhoto=true;RestoreCamera=Camera;Camera=0;bPhotoUI=true;bIntro=false;IntroFade=0.;
            OrbitHold=.21;EV=0;bBackward=false;FocusShift=0;Aperture=0;
            if(auto* C=IConsoleManager::Get().FindConsoleVariable(TEXT("r.ScreenPercentage")))C->Set(100.f,ECVF_SetByCode);
            Lens->PostProcessSettings.MotionBlurAmount=0.f;
        }
        PhotoInput(PC,dt);
        return;
    }
    if(Tap(EKeys::F12)&&!bMenu){
        SavePhoto();
    }
    if(Tap(EKeys::Escape)||Tap(EKeys::Gamepad_Special_Right))
    {
        bMenu=!bMenu;MenuRow=0;bConfirmed=false;MenuTime=0;
    }
    const bool menuClick=Tap(EKeys::LeftMouseButton),reverseClick=Tap(EKeys::RightMouseButton);
    if(!Down(EKeys::LeftMouseButton))bMouseLatch=false;
    const int32 clicked=ReadPointer(PC,menuClick||(bMenu&&reverseClick));
    if(menuClick&&clicked>=0)bMouseLatch=true;
    bool Tests=!Run.IsEmpty()&&!IsInputTest();
    if(bMenu){
        MenuTime+=dt;
        bool next=Tap(EKeys::Down)||Tap(EKeys::S)||Tap(EKeys::Gamepad_DPad_Down);
        bool prev=Tap(EKeys::Up)||Tap(EKeys::W)||Tap(EKeys::Gamepad_DPad_Up);
        if(next||prev){MenuRow=Riviera::Menu::StepBy(MenuRow,int(next)-int(prev),bIntro);bConfirmed=false;}
        if(Tap(EKeys::Gamepad_FaceButton_Right)||Tap(EKeys::BackSpace))bMenu=false;
        if(clicked>=0){
            if(!reverseClick)MenuAction(1);
            else if(clicked>0&&clicked<Riviera::Menu::SettingCount)MenuAction(-1);
        }else if(accept)MenuAction(1);
        else if(MenuRow>0&&MenuRow<Riviera::Menu::SettingCount){
            if(Tap(EKeys::Right)||Tap(EKeys::D)||Tap(EKeys::Gamepad_DPad_Right))MenuAction(1);
            if(Tap(EKeys::Left)||Tap(EKeys::A)||Tap(EKeys::Gamepad_DPad_Left))MenuAction(-1);
        }
        return;
    }
    if(bIntro&&!Tests){
        const bool coast=clicked==1||Tap(EKeys::One)||Tap(EKeys::Gamepad_DPad_Left);
        const bool impact=clicked==2||Tap(EKeys::Two)||Tap(EKeys::Gamepad_DPad_Right);
        const bool tunnel=clicked==3||Tap(EKeys::Three)||Tap(EKeys::Gamepad_DPad_Up);
        if(coast||impact||tunnel){
            if(Tap(EKeys::One)||Tap(EKeys::Two)||Tap(EKeys::Three))bPad=false;
            if(Tap(EKeys::Gamepad_DPad_Up))bPad=true;
            StartShowcase(tunnel?3:impact?2:1);AdvanceShowcase(dt);return;
        }
    }
    if(Showcase){
        const bool go=Input.gas>.01||Input.brake>.01||Input.hand||std::abs(Input.steering)>.012||accept;
        const bool change=Tap(EKeys::N)||Tap(EKeys::G)||Tap(EKeys::V)||Tap(EKeys::C)||Tap(EKeys::Y)||Tap(EKeys::BackSpace)||Tap(EKeys::R)||Down(EKeys::Q)
             ||Tap(EKeys::Gamepad_FaceButton_Right)||Tap(EKeys::Gamepad_FaceButton_Left)||Tap(EKeys::Gamepad_FaceButton_Top)
             ||Tap(EKeys::Gamepad_RightShoulder)||Tap(EKeys::Gamepad_DPad_Down)||Tap(EKeys::Gamepad_Special_Left)||Down(EKeys::Gamepad_LeftShoulder);
        if(go||change)TakeWheel();
    }
    if(Tap(EKeys::N)||Tap(EKeys::Gamepad_FaceButton_Left)){bNight=!bNight;Theme();}
    if(Tap(EKeys::P)||Tap(EKeys::Gamepad_RightThumbstick)){Finish=(Finish+1)%5;Paint();}
    if(Tap(EKeys::M))bMuted=!bMuted;
    if(Tap(EKeys::H))bHide=!bHide;
    if(Tap(EKeys::B)){bBlur=!bBlur;TuneQuality();}
    if(Tap(EKeys::Y))bWing=!bWing;
    if(Tap(EKeys::V)||Tap(EKeys::Gamepad_DPad_Down))Car.assist=!Car.assist;
    if(Tap(EKeys::T)||Tap(EKeys::Gamepad_DPad_Up))bInfo=!bInfo;
    if(Tap(EKeys::G)||Tap(EKeys::Gamepad_RightShoulder)){Car.manual=!Car.manual;Car.selected=FMath::Max(1,Car.gear);}
    if(Tap(EKeys::E)||Tap(EKeys::Gamepad_DPad_Right))Car.Select(1);
    if(Tap(EKeys::X)||Tap(EKeys::Gamepad_DPad_Left))Car.Select(-1);
    if(Tap(EKeys::BackSpace)||Tap(EKeys::Gamepad_Special_Left))ReturnToRoad(true);
    if(Tap(EKeys::R)||Tap(EKeys::Gamepad_FaceButton_Right))ReturnToRoad(false);
    bool viewKey=Tap(EKeys::C)||Tap(EKeys::Gamepad_FaceButton_Top);
    if(viewKey){Camera=(Camera+1)%4;bResetView=true;Orbit=OrbitLift=PanX=PanY=0.;Zoom=1.;bHoldView=false;}
    if(Showcase){AdvanceShowcase(dt);return;}
    if(bIntro){
        IntroTime+=dt;
        if(accept||viewKey||Input.gas>.06||Input.brake>.06||clicked==0||Tap(EKeys::SpaceBar)||Tests){
            bIntro=false;
            if(Tests)IntroFade=0.;
        }else{Input={};return;}
    }
    IntroFade=FMath::Max(0.,IntroFade-dt*(Input.gas>0.?1.56:1.04));
    bBackward=Down(EKeys::Q)||Down(EKeys::Gamepad_LeftShoulder);
    double dx=0,dy=0;
    PC->GetInputMouseDelta(dx,dy);
    bool stopped=Car.Kmh()<2.;
    bool mouse=!bMouseLatch&&Down(EKeys::LeftMouseButton);
    double ax=Axis(EKeys::Gamepad_RightX),ay=Axis(EKeys::Gamepad_RightY);
    bOrbiting=mouse||std::abs(ax)>.015||std::abs(ay)>.015;
    if(bOrbiting){
        Orbit=Arc(Orbit-(mouse?dx*.0053:0.)+ax*dt*2.85);
        OrbitLift=Clamp(OrbitLift-(mouse?dy*.0108:0.)+ay*dt*2.9,-1.32,5.15);
        OrbitHold=.28;
    }
    OrbitHold-=dt;
    if(stopped){
        double scroll=PC->GetInputAnalogKeyState(EKeys::MouseWheelAxis);
        if(scroll==0.)scroll=double(Tap(EKeys::MouseScrollUp))-double(Tap(EKeys::MouseScrollDown));
        Zoom=Clamp(Zoom*exp(scroll*.172),.85,7.25);
        bHoldView=Zoom>1.025||Zoom<.98;
        if(Down(EKeys::RightMouseButton)&&bHoldView){PanX=Clamp(PanX-dx*.004/Zoom,-2.55,2.55);PanY=Clamp(PanY-dy*.004/Zoom,-1.34,1.34);}
    }
    if(!stopped||Tap(EKeys::MiddleMouseButton)){Zoom=1.;bHoldView=false;PanX=PanY=0.;}
    if(!bOrbiting&&!bHoldView&&OrbitHold<0.){Orbit*=exp(-5.9*dt);OrbitLift*=exp(-6.*dt);}
    if(Tests)HandleTest(dt);
    Accumulator+=dt;
    while(Accumulator+1.e-10>=Step){Car.Update(Input);Accumulator-=Step;Simulated+=Step;}
}
void ARivieraDrive::UpdateCar(double dt)
{
    SetActorLocationAndRotation(Place(Car.s,Car.lane,.011),Align(Car.s,Car.heading));
    auto& H=Car.patches;
    double f=H[0].sag+H[1].sag,r=H[2].sag+H[3].sag;
    double shake=Car.hitLevel*sin(Car.hitTime*34.)*.014;
    FRotator attitude(FMath::RadiansToDegrees(Car.pitch+Car.body.pitch+(r-f)*.184+shake),0,FMath::RadiansToDegrees(-Car.roll-Car.body.roll+(H[1].sag+H[3].sag-H[0].sag-H[2].sag)*.29));
    Coachwork->SetRelativeLocationAndRotation(FVector(0,0,100.*Car.body.rise-25.*(f+r)),attitude);
    double v=std::abs(Car.speed);
    // Integrate brake work separately at each axle. Ventilation increases with speed.
    for(int axle=0;axle<2;axle++){
        double energy=(axle==0?.61:.39)*Car.brake*Clamp(v/50.)+.134*(axle?Car.hand:0.)*Clamp(v/35.);
        BrakeHeat[axle]=Clamp(BrakeHeat[axle]*exp(-dt*(.045+.0009*v))+energy*dt*.34,0.,1.4);
    }
    double target=bWing?1.:FMath::Max(Clamp((v-9.)/15.)*(1.-.63*Clamp((v-73.)/31.)),Car.brake*Clamp((v-6.)/10.));
    Wing+=(target-Wing)*Damp(target>Wing?(Car.brake>.4?8.3:4.25):2.79,dt);
    Airbrake+=((.052*Wing+Clamp((v-6.)/38.)*Car.brake*.652)-Airbrake)*Damp(8.,dt);
    bool cabin=Camera==3&&!bIntro&&!bBackward&&!bOrbiting&&!bHoldView&&std::abs(Orbit)<.09;
    const double slipAim=atan2(Car.side,FMath::Max(7.,v))*19.;
    if(PreviousImpact!=Car.hits||(Car.grind>.11&&Frames%11==0))CrashLook();
    for(auto& B:Body)
    {
        if(B.bCabin)B.Mesh->SetVisibility(cabin);
        if(B.bOuter)B.Mesh->SetVisibility(!cabin);
        if(B.Surface==TEXT("glass")&&B.Finish&&cabin!=bInside)B.Finish->SetScalarParameterValue(TEXT("Transparency"),cabin?.038f:.516f);
        if(B.Hub>=0){
            if(B.Surface==TEXT("Disc")&&B.Finish)B.Finish->SetScalarParameterValue(TEXT("Temperature"),float(BrakeHeat[B.Hub>=2?1:0]));
            auto& h=H[B.Hub];double toe=h.edge*h.wear;
            FVector dest=B.Pivot+FVector(-h.axle*h.wear*7.2,-toe*5.4,h.clearance*100.-h.flat*2.14);
            dest=attitude.UnrotateVector(dest-Coachwork->GetRelativeLocation());
            FRotator pose(B.bRotates?-FMath::RadiansToDegrees(h.spin):0.,FMath::RadiansToDegrees(h.turn+toe*.092*h.axle),FMath::RadiansToDegrees(toe*(.19+.025*sin(h.spin))-Car.body.roll*Clamp(h.clearance*12.)));
            FQuat spin=FRotator(0,pose.Yaw,pose.Roll).Quaternion()*FRotator(pose.Pitch,0,0).Quaternion();
            B.Mesh->SetRelativeLocationAndRotation(dest,attitude.Quaternion().Inverse()*spin);
            if(h.flat>0.||B.Mesh->GetRelativeScale3D().Z<.999)B.Mesh->SetRelativeScale3D(FVector(1.-.056*h.flat,1.+.042*h.flat,1.-.056*h.flat));
        }
        if(B.Group==TEXT("Aero")||B.Group==TEXT("Struts")){
            B.Mesh->SetVisibility(Wing>.019);
            B.Mesh->SetRelativeLocationAndRotation(B.Pivot+FVector(23.2*(1.-Wing),0,-26.5*(1.-Wing)),FRotator(B.Group==TEXT("Aero")?-FMath::RadiansToDegrees(Airbrake):0.,0,0));
        }
        if(B.Surface==TEXT("tail")&&B.Finish){
            B.Finish->SetScalarParameterValue(TEXT("Brake"),float(FMath::Max(Car.brake,Car.hand)));
            B.Finish->SetScalarParameterValue(TEXT("Reverse"),Car.gear<0?1.f:0.f);
        }
        if(B.Group==TEXT("WheelColumn"))
            B.Mesh->SetRelativeRotation(B.Basis*FRotator(0,0,Clamp(Car.rack*408.,-181.,181.)).Quaternion());
        if(B.PilotPart){
            // A shoulder, elbow and wrist triangle for each side. The glove follows
            // the rim exactly through normal steering angles. Palm-feed at full lock.
            const double side=B.PilotPart<0?-1.:1.;
            const int piece=FMath::Abs(B.PilotPart);
            const double wheel=Clamp(Car.rack*408.,-181.,181.);
            const double limit=side*wheel>0.?77.:64.;
            const double grip=Sign(wheel)*(FMath::Min(std::abs(wheel),limit)+
                (side*wheel>0.?25.:21.)*(1.-exp(-FMath::Max(0.,std::abs(wheel)-limit)/29.)));
            const double heave=sin(Seconds*2.84)*.135;
            const FVector shift(2.8*Car.brake+Car.hitLevel*3.4,Car.roll*43.+Car.hitSide*Car.hitLevel*3.,heave);
            if(piece==4||piece==5){
                const double turn=Car.rack*18.+Car.yawRate*4.+slipAim;
                const FRotator head(FMath::Clamp(Car.pitch*46.-Car.brake*3.8+heave*3.,-9.,6.),Clamp(turn,-26.,26.),-Car.roll*62.);
                B.Mesh->SetRelativeLocationAndRotation(B.Pivot+shift*(piece==5?1.4:.83),piece==5?head.Quaternion():B.Basis);
            }else{
                const FQuat hand=FQuat(0.,.14201821598407524,0.,.9898640443660435)*FRotator(0.,0.,grip).Quaternion();
                const FVector column(53.1,-36.5,71.6);
                const FVector wrist=column+hand.RotateVector(FVector(-11.52,side*21.57,2.612));
                const FVector shoulder=FVector(1.5,-36.5+side*16.4,73.)+shift*.83;
                const FVector reach=wrist-shoulder;
                const double length=FMath::Max(4.,reach.Size());
                const double upper=29.,lower=26.8;
                const double along=(upper*upper-lower*lower+length*length)*.5/length;
                const double bent=sqrt(FMath::Max(0.,upper*upper-along*along));
                const FVector axis=reach/length;
                const FVector out=FVector::VectorPlaneProject(FVector(-.47,side*.32,-1.),axis).GetSafeNormal();
                const FVector elbow=shoulder+axis*along+out*bent;
                if(piece==1)B.Mesh->SetRelativeLocationAndRotation(column,hand);
                else{
                    const FVector start=piece==2?elbow:shoulder;
                    const FVector segment=(piece==2?wrist:elbow)-start;
                    B.Mesh->SetRelativeLocationAndRotation(start,segment.Rotation());
                    B.Mesh->SetRelativeScale3D(FVector(segment.Size()*.01,1.,1.));
                }
            }
        }
        if(B.Group==TEXT("Needle"))B.Mesh->SetRelativeRotation(B.Basis*FRotator(0,0,180.*(.742+1.515*Car.Kmh()/500.)).Quaternion());
    }
    if(cabin!=bInside){
        MirrorTimer=0.;bPanelDue=cabin;
        for(auto& section:Body)if(section.Surface==TEXT("doorMirror")&&section.Finish)
            section.Finish->SetScalarParameterValue(TEXT("ThroughGlass"),cabin?.819f:.218f);
    }
    bInside=cabin;
}

