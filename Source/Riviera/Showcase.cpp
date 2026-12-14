#include "RivieraDrive.h"
#include "Footage.h"
#include "Camera/CameraComponent.h"
using namespace Riviera;

void ARivieraDrive::StartShowcase(int32 Selection)
{
    // A demonstration always starts in the same mechanical state. Preserve
    // the driver's preferences and records separately from the car.
    if(Showcase||Selection<1||Selection>3)return;
    SavedManual=Car.manual;SavedAssist=Car.assist;SavedNight=bNight;
    SavedWing=bWing;SavedCamera=Camera;
    ReturnToRoad(false);
    if(Selection==3)TunnelGrid(Car);
    Car.manual=false;Car.assist=true;
    Showcase=Selection;ShowStep=0;Accumulator=0.;
    bMenu=bIntro=bHide=bBackward=bOrbiting=bWing=false;
    IntroFade=Wing=0.;Camera=0;
    bNight=false;Twilight=0.;Theme();
    Lens->NotifyCameraCut();
}

void ARivieraDrive::TakeWheel()
{
    if(!Showcase)return;
    // Do not award a lap time or slide distance for assisted playback.
    Car.dirty=true;
    Car.driftGrace=Car.drift=Car.driftTime=Car.driftPeak=0.;
    Car.manual=SavedManual;Car.assist=SavedAssist;
    Car.selected=FMath::Max(1,Car.gear);
    bWing=SavedWing;
    bOrbiting=false;OrbitHold=0.;
    Showcase=0;
}

void ARivieraDrive::BackToTitle()
{
    if(Showcase){
        Camera=SavedCamera;bNight=SavedNight;Twilight=bNight?1.:0.;
        TakeWheel();
    }
    ReturnToRoad(false);
    Input={};Accumulator=0.;
    bIntro=true;bMenu=false;bConfirmed=false;bHide=false;
    bOrbiting=false;IntroTime=0.;IntroFade=1.;MenuRow=0;
    Theme();
    Lens->NotifyCameraCut();
}

void ARivieraDrive::AdvanceShowcase(double dt)
{
    // Refresh the driver's command at 60 Hz and integrate three 1/180 s
    // contact steps for each. Rendering may be faster or slower.
    const int32 last=(Showcase==2?1200:1800)*3;
    const double driftRecord=Car.bestDrift,lapRecord=Car.bestLap;
    Accumulator+=dt;
    while(Accumulator+1.e-10>=Step)
    {
        if(ShowStep==last){BackToTitle();return;}
        if(ShowStep%3==0)DirectorFrame(ShowStep/3,Showcase);
        Car.Update(Input);
        Car.bestDrift=driftRecord;Car.bestLap=lapRecord;
        ++ShowStep;
        Accumulator-=Step;Simulated+=Step;
    }
}
