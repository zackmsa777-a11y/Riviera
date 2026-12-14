#include "RivieraDrive.h"
#include "EngineWave.h"
#include "InputKeyEventArgs.h"
#include "Misc/Paths.h"
#include "Misc/FileHelper.h"
using namespace Riviera;

// Exercise the player controller key path. No direct writes to the vehicle state.
void ARivieraController::PreProcessInput(const float DeltaTime,const bool bGamePaused)
{
    Super::PreProcessInput(DeltaTime,bGamePaused);
    ARivieraDrive* D=Cast<ARivieraDrive>(GetPawn());
    if(!D||!D->IsInputTest())return;
    const int f=D->Frames;
    auto key=[this,f](FKey k,int start,int n=2){
        if(f==start||f==start+n)InputKey(FInputKeyEventArgs::CreateSimulated(k,f==start?IE_Pressed:IE_Released,f==start?1.f:0.f));
    };
    if(D->Run==TEXT("Pointer")){
        // Offscreen tests provide a local viewport position so the user's
        // desktop pointer never moves. Button edges still travel through UE.
        auto press=[&](int when,int x,int y,bool alt=false,int length=2){
            if(f>=when-5&&f<=when+length)D->TestPointer=FVector2D(x,y);
            key(alt?EKeys::RightMouseButton:EKeys::LeftMouseButton,when,length);
        };
        press(114,1024,537);
        press(138,531,905);
        key(EKeys::Escape,165);
        press(182,351,286);
        press(196,651,338);
        press(216,641,338,true);
        press(240,358,858);press(254,353,858);
        press(278,744,904);
        key(EKeys::Enter,326);
        key(EKeys::Escape,350);
        press(366,513,702);
        press(378,513,546);
        press(393,581,546,true);
        press(405,590,702,true);
        press(415,355,234);
        key(EKeys::Escape,439);
        press(459,289,858);press(475,289,858);
        key(EKeys::Escape,490);key(EKeys::Up,497);key(EKeys::Escape,501);
        press(506,247,905,false,25);
        return;
    }
    if(D->Run==TEXT("Pad")){
        // Send simulated analog input through the actual PlayerController,
        // including values just inside the game's dead zone.
        auto axis=[this,f](FKey k,int start,int n,float value){
            if(f>=start&&f<=start+n)InputKey(FInputKeyEventArgs::CreateSimulated(k,IE_Axis,f<start+n?value:0.f,1));
        };
        key(EKeys::Gamepad_FaceButton_Left,109);
        key(EKeys::Gamepad_RightThumbstick,114);
        key(EKeys::Gamepad_DPad_Left,127);
        axis(EKeys::Gamepad_LeftX,155,68,.043f);
        axis(EKeys::Gamepad_RightTriggerAxis,230,72,.68f);
        axis(EKeys::Gamepad_LeftX,247,43,.79f);
        key(EKeys::Gamepad_FaceButton_Bottom,264,22);
        axis(EKeys::Gamepad_LeftX,293,34,-.82f);
        axis(EKeys::Gamepad_LeftTriggerAxis,308,50,.75f);
        key(EKeys::Gamepad_FaceButton_Top,366);
        key(EKeys::Gamepad_LeftShoulder,378,18);
        key(EKeys::Gamepad_LeftThumbstick,412);
        axis(EKeys::Gamepad_RightX,420,35,.926f);
        axis(EKeys::Gamepad_RightTriggerAxis,418,33,.935f);
        key(EKeys::Gamepad_RightShoulder,456);
        key(EKeys::Gamepad_FaceButton_Right,478);
        key(EKeys::Gamepad_Special_Right,505);
        key(EKeys::Gamepad_DPad_Down,519);
        key(EKeys::Gamepad_DPad_Right,535);
        key(EKeys::Gamepad_FaceButton_Right,562);
        key(EKeys::Gamepad_Special_Left,579);
        key(EKeys::Gamepad_DPad_Up,588);
        key(EKeys::Gamepad_DPad_Down,594);
        key(EKeys::Gamepad_RightShoulder,603);
        key(EKeys::Gamepad_FaceButton_Right,617);
        return;
    }
    if(D->Run==TEXT("Replay")){
        key(EKeys::One,120);
        key(EKeys::Two,1944);
        key(EKeys::One,3180);
        key(EKeys::Escape,3280);
        key(EKeys::Escape,3326);
        key(EKeys::Tab,3371);
        key(EKeys::Tab,3415);
        key(EKeys::W,3437,97);
        key(EKeys::Escape,3545);
        key(EKeys::Up,3552);
        key(EKeys::Up,3558);
        key(EKeys::Enter,3572);
        key(EKeys::Enter,3584);
        key(EKeys::Three,3620);
        return;
    }
    key(EKeys::Enter,130);
    key(EKeys::W,157,202);key(EKeys::D,276,52);
    key(EKeys::SpaceBar,298,30);key(EKeys::A,328,28);
    key(EKeys::Tab,346);
    key(EKeys::Right,350,62);key(EKeys::Down,352,21);
    key(EKeys::E,355,14);key(EKeys::B,366);key(EKeys::N,370);
    key(EKeys::F12,410);
    key(EKeys::N,420);key(EKeys::Tab,434);
    key(EKeys::C,447);key(EKeys::C,467);key(EKeys::C,498);
    key(EKeys::Q,530,18);
    key(EKeys::Escape,558);
    key(EKeys::Down,567);key(EKeys::Right,574);
    key(EKeys::S,582);key(EKeys::D,589);
    key(EKeys::S,603);key(EKeys::D,610);
    key(EKeys::Escape,632);
    key(EKeys::R,648);key(EKeys::G,657);
    key(EKeys::W,654,43);key(EKeys::E,688);key(EKeys::V,672);key(EKeys::T,687);
    key(EKeys::M,697);key(EKeys::H,708);key(EKeys::M,719);
    key(EKeys::H,733);key(EKeys::G,738);key(EKeys::N,749);
    key(EKeys::BackSpace,768);key(EKeys::S,788,63);
    key(EKeys::F12,835);key(EKeys::R,861);key(EKeys::Y,870);
    key(EKeys::Tab,881);key(EKeys::W,893,31);
    key(EKeys::A,893,18);key(EKeys::X,891,14);key(EKeys::Escape,948);
}
void ARivieraDrive::CheckInputs()
{
    auto verifyInput=[this](const TCHAR* Label,bool Good){
        TestNotes+=FString::Printf(TEXT("%04d  %s  %-24s   %6.2fm   %6.2fkm/h   slip %+6.2f   gear %d   view %d   mix block %d\n"),Frames,Good?TEXT("PASS"):TEXT("FAIL"),Label,Car.s,Car.Kmh(),Car.Slip()*180./Pi,Car.gear,Camera,SoundWave?SoundWave->BlockFrames.load():0);
    };
    auto finishTest=[this](){
        const auto file=FPaths::ProjectSavedDir()/(Run+TEXT(".txt"));
        FFileHelper::SaveStringToFile(TestNotes,*file,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
        FPlatformMisc::RequestExit(false);
    };
    if(Run==TEXT("Pointer")){
        switch(Frames){
        case 122:verifyInput(TEXT("blank space"),bIntro&&!Showcase);break;
        case 136:verifyInput(TEXT("coast hover"),bIntro&&HoverButton==1);Capture(TEXT("hover"));break;
        case 149:verifyInput(TEXT("coast click"),!bIntro&&Showcase==1);break;
        case 175:verifyInput(TEXT("pause demo"),bMenu&&Showcase==1);break;
        case 189:verifyInput(TEXT("time of day"),bMenu&&bNight&&MenuRow==1&&!Showcase);break;
        case 208:verifyInput(TEXT("forward paint"),bMenu&&Finish==1);break;
        case 222:verifyInput(TEXT("previous paint"),bMenu&&Finish==0);break;
        case 249:verifyInput(TEXT("title confirmation"),bConfirmed&&bMenu&&!bIntro);break;
        case 267:verifyInput(TEXT("back to title"),bIntro&&!bMenu);break;
        case 292:verifyInput(TEXT("crash click"),!bIntro&&Showcase==2);break;
        case 338:verifyInput(TEXT("take control"),!bIntro&&!Showcase);break;
        case 373:verifyInput(TEXT("disable vibration"),bMenu&&Vibration==0);break;
        case 385:verifyInput(TEXT("select detail"),bMenu&&Quality==2);Capture(TEXT("quality"));break;
        case 406:verifyInput(TEXT("restore adaptive"),bMenu&&Quality==1&&bAdaptive);break;
        case 412:verifyInput(TEXT("restore vibration"),bMenu&&Vibration==2);break;
        case 426:verifyInput(TEXT("resume"),!bMenu&&!bIntro);break;
        case 488:verifyInput(TEXT("return from driving"),!bMenu&&bIntro);break;
        case 500:verifyInput(TEXT("title settings wrap"),bIntro&&bMenu&&MenuRow==13);Capture(TEXT("settings"));break;
        case 522:verifyInput(TEXT("hold drive button"),!bIntro&&!Showcase&&!bOrbiting);break;
        case 554:verifyInput(TEXT("drive release"),!bIntro&&!bMouseLatch&&!bMenu);finishTest();break;
        }
        return;
    }
    if(Run==TEXT("Pad")){
        switch(Frames){
        case 121:verifyInput(TEXT("paint and night"),bIntro&&bPad&&bNight&&Finish==1);Capture(TEXT("intro"));break;
        case 182:verifyInput(TEXT("demo motors idle"),Showcase&&Feedback.bass==0.&&Feedback.buzz==0.);break;
        case 215:verifyInput(TEXT("demo and dead zone"),Showcase==1&&bPad&&!bIntro);break;
        case 244:verifyInput(TEXT("progressive throttle"),!Showcase&&Input.gas>.15&&Input.gas<.97&&Car.speed>0.);break;
        case 282:verifyInput(TEXT("stick and handbrake"),Input.steering>.18&&Input.steering<.96&&Car.hand>.4);Capture(TEXT("steer"));break;
        case 283:verifyInput(TEXT("active grip vibration"),bPad&&Feedback.bass+Feedback.buzz>.011);break;
        case 317:verifyInput(TEXT("brake and countersteer"),Input.steering<-.2&&Input.brake>.19&&Input.brake<.99);break;
        case 391:verifyInput(TEXT("look behind"),Camera==1&&bBackward);break;
        case 417:verifyInput(TEXT("photo"),bPhoto);ReadyTime=Car.s;break;
        case 445:verifyInput(TEXT("photo motors idle"),bPhoto&&Feedback.bass+Feedback.buzz==0.);break;
        case 469:verifyInput(TEXT("photo orbit, aperture"),bPhoto&&Car.s==ReadyTime&&Orbit>.51&&Aperture==1&&Zoom>1.15);Capture(TEXT("photo"));break;
        case 498:verifyInput(TEXT("photo exit"),!bPhoto&&Zoom==1.);break;
        case 555:verifyInput(TEXT("menu time"),bNight&&bMenu&&bPad);Capture(TEXT("pause"));break;
        case 612:verifyInput(TEXT("assist and gearbox"),!bMenu&&!Car.assist&&Car.manual&&bInfo&&Car.hits==0);break;
        case 635:verifyInput(TEXT("restart"),Car.Kmh()<.3&&Car.s<.05);finishTest();break;
        }
        return;
    }
    if(Run==TEXT("Replay")){
        switch(Frames){
        case 108:verifyInput(TEXT("title"),bIntro&&!Showcase);Capture(TEXT("title"));break;
        case 440:verifyInput(TEXT("sliding"),Showcase==1&&std::abs(Car.Slip())>.35&&Car.bestDrift==0.);Capture(TEXT("drift"));break;
        case 990:verifyInput(TEXT("inside"),Camera==3&&bInside);Capture(TEXT("cockpit"));break;
        case 1619:verifyInput(TEXT("night"),bNight&&Car.drift>15&&Car.hits==0);Capture(TEXT("night"));break;
        case 1920:verifyInput(TEXT("coast full distance"),ShowStep==5400&&std::abs(Car.s-884.13)<.04&&Car.hits==0&&Car.bestDrift==0.);break;
        case 1933:verifyInput(TEXT("return after coast"),bIntro&&!Showcase&&Car.speed==0.);break;
        case 2119:verifyInput(TEXT("glance"),Showcase==2&&Car.hits==1);break;
        case 2795:verifyInput(TEXT("hard strike"),Car.hits>=2);Capture(TEXT("strike"));break;
        case 2798:verifyInput(TEXT("suspension unload"),Car.body.rise>.13&&Car.patches[0].normal==0.&&Car.body.MaxBend()>.49);break;
        case 2821:verifyInput(TEXT("contact restored"),Car.body.landings==1&&Car.patches[0].normal>0.);break;
        case 3003:verifyInput(TEXT("no drift from crash"),Car.bestDrift==0.&&Car.drift==0.);break;
        case 3144:verifyInput(TEXT("breakaway distance"),ShowStep==3600&&Car.hits==3&&std::abs(Car.s-572.94)<.05);Capture(TEXT("crumple"));break;
        case 3164:verifyInput(TEXT("reset wreck"),!Showcase&&bIntro&&Car.hits==0&&Car.strain==0.);break;
        case 3291:verifyInput(TEXT("pause demo"),bMenu&&Showcase==1);ReadyTime=ShowStep;break;
        case 3320:verifyInput(TEXT("paused"),ShowStep==ReadyTime);break;
        case 3384:verifyInput(TEXT("photo demo"),bPhoto&&Showcase==1);ReadyTime=ShowStep;break;
        case 3410:verifyInput(TEXT("photo frozen"),ShowStep==ReadyTime);break;
        case 3435:verifyInput(TEXT("demo resume"),ShowStep>ReadyTime&&Showcase==1);break;
        case 3446:verifyInput(TEXT("take wheel"),Showcase==0&&Car.throttle>.4&&Car.speed>5.&&Car.dirty);Capture(TEXT("takeover"));break;
        case 3578:verifyInput(TEXT("return confirmation"),bConfirmed&&MenuRow==12&&bMenu);break;
        case 3601:verifyInput(TEXT("back to title"),bIntro&&!bMenu&&Car.Kmh()<.1);break;
        case 3630:verifyInput(TEXT("tunnel start"),Showcase==3&&Car.outLap&&Car.s>1250.);break;
        case 4099:verifyInput(TEXT("tunnel sprint"),Showcase==3&&Car.Kmh()>195.&&Car.hits==0);Capture(TEXT("tunnel"));break;
        case 4144:verifyInput(TEXT("exit adaptation"),Car.s>1508.&&Car.s<1512.&&Camera==0);Capture(TEXT("exit"));break;
        case 4294:verifyInput(TEXT("no partial record"),!Car.outLap&&Car.lap==0&&Car.bestLap==0);break;
        case 4422:verifyInput(TEXT("sunlit drift"),std::abs(Car.Slip())>.55&&Car.drift>15.&&Car.hits==0);Capture(TEXT("coast"));break;
        case 5420:verifyInput(TEXT("tunnel full distance"),ShowStep==5400&&std::abs(Car.s-634.47)<.05&&Car.hits==0);break;
        case 5432:verifyInput(TEXT("tunnel end"),bIntro&&!Showcase&&!Car.outLap&&Car.s<.01);finishTest();break;
        }
        return;
    }
    switch(Frames){
        case 123:verifyInput(TEXT("start screen"),bIntro);Capture(TEXT("start"));break;
        case 143:verifyInput(TEXT("enter"),!bIntro);break;
        case 271:verifyInput(TEXT("gas"),Car.Kmh()>45);break;
        case 319:verifyInput(TEXT("steer and handbrake"),Car.hand>.1&&Car.rack>.0);break;
        case 344:verifyInput(TEXT("drift"),std::abs(Car.Slip())>.17);Capture(TEXT("drift"));break;
        case 349:verifyInput(TEXT("freeze"),bPhoto);ReadyTime=Car.s;break;
        case 402:verifyInput(TEXT("orbit and aperture"),bNight&&EV>.11&&Orbit>.7&&Aperture==1);Capture(TEXT("photo"));break;
        case 431:verifyInput(TEXT("simulation frozen"),bPhoto&&!bNight&&Car.s==ReadyTime);break;
        case 441:verifyInput(TEXT("resume"),!bPhoto&&Car.s!=ReadyTime);break;
        case 462:verifyInput(TEXT("far chase"),Camera==1);Capture(TEXT("far"));break;
        case 492:verifyInput(TEXT("hood"),Camera==2);Capture(TEXT("hood"));break;
        case 526:verifyInput(TEXT("driver seat"),Camera==3&&bInside);Capture(TEXT("seat"));break;
        case 542:verifyInput(TEXT("look behind"),bBackward&&!bInside);Capture(TEXT("back"));break;
        case 565:verifyInput(TEXT("pause"),bMenu);ReadyTime=Car.s;break;
        case 597:verifyInput(TEXT("time and paint"),bMenu&&bNight&&Finish==1&&Car.s==ReadyTime);Capture(TEXT("pause"));break;
        case 625:verifyInput(TEXT("menu camera"),bMenu&&Camera==0&&Car.s==ReadyTime);break;
        case 654:verifyInput(TEXT("restart"),!bMenu&&Car.Kmh()<1&&Car.s<1.);break;
        case 692:verifyInput(TEXT("shift and telemetry"),bInfo&&Car.manual&&!Car.assist&&Car.selected==2);Capture(TEXT("details"));break;
        case 714:verifyInput(TEXT("hide and mute"),bHide&&bMuted);break;
        case 760:verifyInput(TEXT("day automatic"),!bNight&&!Car.manual&&!bMuted&&!bHide);break;
        case 784:verifyInput(TEXT("repair"),Car.strain==0&&!Car.hits);break;
        case 842:verifyInput(TEXT("reverse"),Car.speed<-.5&&Car.gear<0);break;
        case 940:verifyInput(TEXT("zoom and exposure"),bPhoto&&bWing&&Zoom>1.3&&EV<-.21);Capture(TEXT("macro"));break;
        case 962:verifyInput(TEXT("exit camera"),!bPhoto&&Zoom==1.&&EV==0);break;
        case 971:
            // Separate fixture after driving. Never opens a real driver file.
            LastDriver.Empty();Car.bestLap=52.241;Car.bestDrift=41.762;
            Vibration=1;Quality=2;Finish=3;bMuted=true;bBlur=false;
            verifyInput(TEXT("local save"),!bDriverActive&&SaveDriver());
            Quality=1;Vibration=2;Finish=0;bMuted=false;bBlur=true;
            Car.bestDrift=Car.bestLap=0.;
            verifyInput(TEXT("settings readback"),LoadDriver()&&Quality==2&&Vibration==1&&Finish==3&&bMuted&&!bBlur);
            verifyInput(TEXT("records readback"),Car.bestLap==52.241&&Car.bestDrift==41.762);
            verifyInput(TEXT("reject broken record"),FFileHelper::SaveStringToFile(TEXT("RV1 1 0 0 0 0 0|A0123456"),*DriverPath())&&!LoadDriver()&&Car.bestDrift==41.762);
            LastDriver.Empty();SaveDriver();
            finishTest();
            break;
    }
}

