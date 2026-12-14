#include "RivieraDrive.h"
#include "Camera/CameraComponent.h"
#include "HAL/IConsoleManager.h"
#include "Misc/DateTime.h"
#include "InputCoreTypes.h"
using namespace Riviera;

void ARivieraDrive::SavePhoto()
{
    Capture(TEXT("Photo_")+FDateTime::Now().ToString(TEXT("%Y%m%d_%H%M%S_%s")));
    PhotoSkip=1;PhotoTime=2.1;
}
void ARivieraDrive::ClosePhoto()
{
    Camera=RestoreCamera;
    bPhoto=bOrbiting=bBackward=bHoldView=false;
    bResetView=true;
    OrbitHold=Orbit=OrbitLift=PanX=PanY=EV=0.;
    Zoom=1.;
    auto& P=Lens->PostProcessSettings;
    P.MotionBlurAmount=bBlur?.18f:0.f;
    P.DepthOfFieldFocalDistance=0.f;
    P.bOverride_DepthOfFieldFocalDistance=P.bOverride_DepthOfFieldFstop=P.bOverride_DepthOfFieldSensorWidth=false;
    if(auto* C=IConsoleManager::Get().FindConsoleVariable(TEXT("r.ScreenPercentage")))C->Set(float(ScalePercent),ECVF_SetByCode);
}
void ARivieraDrive::PhotoInput(APlayerController* PC,double dt)
{
    auto held=[PC](FKey k){return PC->IsInputKeyDown(k);};
    auto tap=[PC](FKey k){return PC->WasInputKeyJustPressed(k);};
    auto axis=[PC](FKey k){double a=PC->GetInputAnalogKeyState(k);return Sign(a)*Clamp((std::abs(a)-.14)/.86);};
    if(tap(EKeys::Escape)||tap(EKeys::Gamepad_FaceButton_Right)){ClosePhoto();return;}
    double dx=0.,dy=0.;PC->GetInputMouseDelta(dx,dy);
    const bool drag=held(EKeys::LeftMouseButton),pan=held(EKeys::RightMouseButton);
    double speed=(held(EKeys::LeftShift)?.29:1.)/sqrt(Zoom);
    double yaw=int(held(EKeys::Right)||held(EKeys::D))-int(held(EKeys::Left)||held(EKeys::A))+axis(EKeys::Gamepad_RightX);
    double lift=int(held(EKeys::Up))-int(held(EKeys::Down))+axis(EKeys::Gamepad_RightY);
    Orbit=Arc(Orbit+speed*(yaw*dt*1.42-(drag?dx*.0048:0.)));
    OrbitLift=Clamp(OrbitLift+speed*(lift*dt*1.89-(drag?dy*.0102:0.)),-1.29,5.17);
    PanX=Clamp(PanX+(axis(EKeys::Gamepad_LeftX)*dt*1.2-(pan?dx*.004:0.))/Zoom,-2.58,2.58);
    PanY=Clamp(PanY+(axis(EKeys::Gamepad_LeftY)*dt*1.2-(pan?dy*.004:0.))/Zoom,-1.24,1.37);
    double scroll=PC->GetInputAnalogKeyState(EKeys::MouseWheelAxis);
    if(!scroll)scroll=int(tap(EKeys::MouseScrollUp))-int(tap(EKeys::MouseScrollDown));
    double tele=int(held(EKeys::W))-int(held(EKeys::S))+axis(EKeys::Gamepad_RightTriggerAxis)-axis(EKeys::Gamepad_LeftTriggerAxis);
    Zoom=Clamp(Zoom*exp(.114*scroll+dt*tele*.828),.71,7.12);
    EV=Clamp(EV+dt*1.46*(int(held(EKeys::E)||held(EKeys::Gamepad_DPad_Up))-int(held(EKeys::X)||held(EKeys::Gamepad_DPad_Down))),-2.,2.);
    if(tap(EKeys::B)||tap(EKeys::Gamepad_RightShoulder))Aperture=(Aperture+1)%3;
    if(Aperture)FocusShift=Clamp(FocusShift+dt*1.58*(int(held(EKeys::V)||held(EKeys::Gamepad_DPad_Right))-int(held(EKeys::Z)||held(EKeys::Gamepad_DPad_Left))),-2.8,10.);
    if(tap(EKeys::MiddleMouseButton)||tap(EKeys::R)||tap(EKeys::Gamepad_LeftShoulder)){
        Orbit=OrbitLift=PanX=PanY=EV=FocusShift=0.;Zoom=1.;Aperture=0;
    }
    if(tap(EKeys::N)||tap(EKeys::Gamepad_FaceButton_Left)){bNight=!bNight;Theme();}
    if(tap(EKeys::P)||tap(EKeys::Gamepad_RightThumbstick)){Finish=(Finish+1)%5;Paint();}
    if(tap(EKeys::H)||tap(EKeys::Gamepad_FaceButton_Top))bPhotoUI=!bPhotoUI;
    if(tap(EKeys::Enter)||tap(EKeys::F12)||tap(EKeys::Gamepad_FaceButton_Bottom))SavePhoto();
}

