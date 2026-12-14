#include "RivieraDrive.h"
#include "TestWheel.h"
#include "EngineWave.h"
#include "Camera/CameraComponent.h"
#include "Misc/Paths.h"
#include "Misc/FileHelper.h"
#include "Misc/CommandLine.h"
#include "HAL/PlatformTime.h"

using namespace Riviera;
void ARivieraDrive::AdaptLight(double dt)
{
    // Iris adapts smoothly on entering the shaded gallery. No auto-exposure pumping
    // when a bright lamp or a quick burst of afterfire passes through the frame.
    const double tunnel=Clamp(FMath::Min((Car.s-1388.)/9.,(1489.-Car.s)/10.));
    const double target=tunnel*FMath::Lerp(bInside?.848:.796,.123,NightMix);
    TunnelEV+=(target-TunnelEV)*Damp(target>TunnelEV?2.37:2.32,dt);
    Lens->PostProcessSettings.AutoExposureBias=float(FMath::Lerp(-.019,.619,NightMix)+TunnelEV+EV);
}
void ARivieraDrive::TestRoute(double dt)
{
    if(Run==TEXT("PortraitStudy")&&Frames>=119){
        constexpr int reach=32;
        const int i=(Frames-119)/reach;
        if(i>=24){FPlatformMisc::RequestExit(false);return;}
        if((Frames-119)%reach==0){
            constexpr double location[]={0.,3.5,8.8,11.,13.5,14.75,16.,17.6,20.2,23.36,1589.,1596.};
            Car.s=location[i%12];bResetView=true;bHide=true;
        }
        if((Frames-119)%reach==reach-3)Capture(FString::Printf(TEXT("%02d"),i));
        return;
    }
    if(Run==TEXT("Driver")){
        if(Frames<88)return;
        constexpr double Wheel[]={0.,-.137,-.312,-.72,-1.,0.,.212,.452,1.,0.,.11,-.34,.35,0.,-.14,0.};
        int id=(Frames-88)/53;
        if(id>=UE_ARRAY_COUNT(Wheel)){FPlatformMisc::RequestExit(false);return;}
        Input.steering=Wheel[id];bHide=true;
        if((Frames-88)%53==0){
            Camera=id==9||id==10||id==11||id==15?0:3;
            Car.s=id<5?0.:id<9?1415.:id<11?82.:id<13?310.:0.;
            if(id==13){bNight=true;Theme();}
            bResetView=true;
        }
        if((Frames-88)%53==50)Capture(FString::Printf(TEXT("%02d"),id));
        return;
    }
    if(Run==TEXT("Benchmark")){
        if(Frames<160)return;
        if(FParse::Param(FCommandLine::Get(),TEXT("DriverSeat")))Camera=3;
        Input=FollowRoad(Car,30.5);
        if(!FParse::Param(FCommandLine::Get(),TEXT("SingleLight"))&&Car.s>800.&&!bNight){bNight=true;Theme();}
        return;
    }
    // Sample the normal chase camera at several legal lane positions to verify
    // curb visibility and field of view on both sides of the ribbon.
    if(Run==TEXT("Framing")){
        if(Frames<105)return;
        int id=(Frames-105)/36;
        constexpr int Count=12;
        if(id>=Count){FPlatformMisc::RequestExit(false);return;}
        if((Frames-105)%36==0){
            constexpr double offset[]={0.,-1.33,-2.36,-3.14,0.,-1.33,-2.36,-3.14,0.,-1.33,-2.36,-3.14};
            Car.lane=offset[id];
            bResetView=true;
        }
        if((Frames-105)%36==33)Capture(FString::Printf(TEXT("%02d"),id));
        return;
    }
    if(Run==TEXT("Tour"))
    {
        constexpr double Station[]={0.,12.,36.,84.,129.,185.,240.,320.,389.,451.,540.,657.,724.,805.,887.,960.,1053.,1183.,1269.,1382.,1407.,1468.,1515.,1571.};
        constexpr int N=UE_ARRAY_COUNT(Station),Dwell=40;
        if(Frames<134)return;
        int id=(Frames-134)/Dwell;
        if(id>=N*2){FPlatformMisc::RequestExit(false);return;}
        if((Frames-134)%Dwell==0){
            Car.s=Station[id%N];
            bResetView=true;
            if(id==N){bNight=true;Theme();}
        }
        if((Frames-134)%Dwell==Dwell-7)Capture(FString::Printf(TEXT("%02d"),id));
        return;
    }
    if(Run==TEXT("Studio"))
    {
        bHide=true;
        if(Frames==100)Car.s=11.;
        if(Frames==142){Input.gas=0;Car.gear=0;}
        if(Frames>=143&&Frames<259){Input.hand=true;Input.gas=Frames<=217;}
        if(Frames==267) {bNight=true;Theme();}
        if(Frames>=315&&Frames<=438){Input.hand=true;Input.gas=Frames<=385;}
        if(Frames==447){bNight=false;Theme();ReturnToRoad(false);Car.s=121;Car.speed=45;Car.heading=.79;}
        if(Frames==565){ReturnToRoad(true);Car.s=38.;}
        if(Frames==660){Car.s=168.;Finish=2;Paint();bWing=true;}
        if(Frames==770){Car.s=247.;Finish=3;Paint();}
        if(Frames==880){Car.s=1428.;bNight=true;Theme();Finish=1;Paint();}
        if(Frames==991){Car.s=9.;Finish=0;Paint();bWing=false;}
        if(Frames==1112){bMenu=true;bHide=false;MenuRow=2;}
        switch(Frames){
        case 124:case 219:case 221:case 225:case 306:case 387:case 390:case 458:case 463:case 493:case 553:case 637:case 744:case 839:case 965:case 1084:
            Capture(FString::FromInt(Frames));break;
        }
    }
}
void ARivieraDrive::CheckTiming()
{
    double now=FPlatformTime::Seconds();
    if(Frames==159)TimingData=TEXT("frame,ms,s,lane,kmh,night,scale,view,hits,lap,lapS,mixFrames,blockFrames,peakMixUs,overBudget\n");
    if(Frames>=160)
    {
        TimingData+=FString::Printf(TEXT("%d,%.4f,%.3f,%.4f,%.3f,%d,%.2f,%d,%d,%d,%.3f,%d,%d,%d,%d\n"),Frames,(now-LastFrameClock)*1000.,Car.s,Car.lane,Car.Kmh(),int(bNight),ScalePercent,Camera,Car.hits,Car.lap,Car.lastLap,
            SoundWave?SoundWave->Written.load(std::memory_order_acquire):0,
            SoundWave?SoundWave->BlockFrames.load():0,
            SoundWave?SoundWave->WorstCostUs.load():0,
            SoundWave?SoundWave->Late.load():0);
        const bool hitch=FParse::Param(FCommandLine::Get(),TEXT("CheckStall"));
        // Inject a 143 ms game thread hitch to exercise the real-time audio path.
        if(hitch&&Frames==271)FPlatformProcess::Sleep(.143f);
        if(Car.lap>0||Seconds>=98.||(hitch&&Frames>=415)){
            if(SoundWave)SoundWave->SaveMonitor(FPaths::ProjectSavedDir()/TEXT("RivieraMonitor.pcm"));
            FFileHelper::SaveStringToFile(TimingData,*(FPaths::ProjectSavedDir()/TEXT("RivieraTiming.csv")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
            UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST Benchmark %d frames lap %.3f, %d hits"),Frames,Car.lastLap,Car.hits);
            FPlatformMisc::RequestExit(false);
        }
    }
    LastFrameClock=now;
}
