#include "RivieraDrive.h"
#include "EngineWave.h"
#include "Components/AudioComponent.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Misc/CommandLine.h"
#include "HAL/PlatformTime.h"

int32 URivieraEngineWave::OnGeneratePCMAudio(TArray<uint8>& Audio,int32 Samples)
{
    // Render on demand at the mixer's cadence, even if the renderer stalls.
    const int32 N=Samples/2;
    if(N<=0)return 0;
    const bool test=!Monitor.IsEmpty();
    const double start=test?FPlatformTime::Seconds():0.;
    const auto& state=Frame.SwapAndRead();
    Audio.SetNumUninitialized(N*4,EAllowShrinking::No);
    auto* output=reinterpret_cast<int16*>(Audio.GetData());
    Motor.Render(output,N,state.Car,state.Bearing,state.View,state.Volume);
    BlockFrames.store(N,std::memory_order_relaxed);
    if(test){
        const int32 pos=Written.load(std::memory_order_relaxed);
        if(2*(pos+N)<=Monitor.Num()){
            FMemory::Memcpy(Monitor.GetData()+pos*2,output,N*4);
            const int32 us=FMath::RoundToInt((FPlatformTime::Seconds()-start)*1.e6);
            if(us>WorstCostUs.load(std::memory_order_relaxed))WorstCostUs.store(us,std::memory_order_relaxed);
            if(us>N*(1.e6/Riviera::ChironMix::Rate))Late.fetch_add(1,std::memory_order_relaxed);
            Written.store(pos+N,std::memory_order_release);
        }
    }
    return N*2;
}

void URivieraEngineWave::SaveMonitor(const FString& Path) const
{
    const int32 end=Written.load(std::memory_order_acquire);
    if(end>0){
        auto bytes=MakeArrayView(reinterpret_cast<const uint8*>(Monitor.GetData()),end*4);
        FFileHelper::SaveArrayToFile(bytes,*Path);
    }
}

void ARivieraDrive::StartStereo()
{
    TArray<uint8> Samples;
    auto* wave=NewObject<URivieraEngineWave>(this);
    bool ok=FFileHelper::LoadFileToArray(Samples,*(FPaths::ProjectContentDir()/TEXT("Data/Motor.rpm")));
    if(!ok||!wave->Motor.Read(Samples.GetData(),Samples.Num())){
        UE_LOG(LogTemp,Error,TEXT("No engine samples"));return;
    }
    SoundWave=wave;
    if(!Run.IsEmpty()&&FParse::Param(FCommandLine::Get(),TEXT("PrintMix")))Preview.Read(Samples.GetData(),Samples.Num());
    if(Run==TEXT("Benchmark"))wave->Monitor.SetNumUninitialized(2*Riviera::ChironMix::Rate*115);
    SoundWave->SetSampleRate(Riviera::ChironMix::Rate);
    SoundWave->NumChannels=2;
    SoundWave->Duration=INDEFINITELY_LOOPING_DURATION;
    SoundWave->bLooping=false;
    SoundPlayer=NewObject<UAudioComponent>(this);
    SoundPlayer->SetupAttachment(RootComponent);
    SoundPlayer->bAllowSpatialization=false;
    SoundPlayer->bAutoActivate=false;
    SoundPlayer->bIsUISound=true;
    SoundPlayer->SetSound(SoundWave);
    SoundPlayer->RegisterComponent();
    UpdateStereo(.016);SoundPlayer->Play();
}
void ARivieraDrive::UpdateStereo(double dt)
{
    if(!SoundWave)return;
    auto& data=SoundWave->Frame.GetWriteBuffer();
    data.Car=Car;
    data.Bearing=bBackward?Riviera::Pi:Orbit;
    data.View=bInside?3:Camera;
    data.Volume=bMuted?0.:bPhoto?.043:bMenu?.137:bIntro?.437:1.;
    SoundWave->Frame.SwapWriteBuffers();
    if(Frames>0&&!Run.IsEmpty()&&FParse::Param(FCommandLine::Get(),TEXT("PrintMix")))
    {
        int frames=FMath::Clamp(FMath::RoundToInt(dt*Riviera::ChironMix::Rate),0,4800);
        if(Run==TEXT("Reel")&&(Frames<TakeFirst||Frames>=TakeFirst+TakeLength))return;
        int32 pos=Track.Num();
        Track.AddUninitialized(frames*2);
        Preview.Render(Track.GetData()+pos,frames,Car,bBackward?Riviera::Pi:Orbit,bInside?3:Camera,bMuted?0.:bPhoto?.043:bMenu?.137:bIntro?.437:1.);
    }
}
