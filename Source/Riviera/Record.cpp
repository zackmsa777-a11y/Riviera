#include "RivieraDrive.h"
#include "Footage.h"
#include "Engine/GameViewportClient.h"
#include "Misc/CommandLine.h"
#include "Misc/App.h"
#include "Misc/Paths.h"
#include "Misc/FileHelper.h"
#include "Camera/CameraComponent.h"
#include "UnrealClient.h"

using namespace Riviera;
void ARivieraDrive::BeginRecording()
{
#if WITH_EDITOR
    FParse::Value(FCommandLine::Get(),TEXT("ClipFrames="),TakeLength);
    TakeLength=FMath::Clamp(TakeLength,1,1800);
    FApp::SetFixedDeltaTime(1./60.);
    FApp::SetUseFixedTimeStep(true);
    bPipeReel=FParse::Param(FCommandLine::Get(),TEXT("PipeReel"));
    if(!bPipeReel)Output=IFileManager::Get().CreateFileWriter(*(FPaths::ProjectSavedDir()/TEXT("Reel.bgra")));
    if(!Output&&!bPipeReel){UE_LOG(LogTemp,Error,TEXT("No reel output"));FPlatformMisc::RequestExit(false);return;}
    UGameViewportClient::OnScreenshotCaptured().AddUObject(this,&ARivieraDrive::ReceiveFrame);
    Telemetry=TEXT("videoFrame,gameFrame,s,offset,speed,rpm,gear,throttle,steering,hand,slip,wing,fire,damage,angle,night\n");
    Track.Reserve(1600*TakeLength);
#endif
}
void ARivieraDrive::QueueFrame()
{
#if WITH_EDITOR
    if((!Output&&!bPipeReel)||Frames<TakeFirst)return;
    int f=Frames-TakeFirst;
    if(f>=TakeLength){
        EndRecording();
        FPlatformMisc::RequestExit(false);
        return;
    }
    if(TakeCount!=f){
        UE_LOG(LogTemp,Error,TEXT("Missed movie frame %d at %d"),TakeCount,f);
        EndRecording();FPlatformMisc::RequestExit(false);return;
    }
    Telemetry+=FString::Printf(TEXT("%d,%d,%.4f,%.4f,%.3f,%.2f,%d,%.3f,%.4f,%d,%.3f,%.3f,%.3f,%.3f,%d,%d\n"),f,Frames,Car.s,Car.lane,Car.Kmh(),Car.rpm,Car.gear,Input.gas,Input.steering,int(Input.hand),Car.Slip()*180./Pi,Wing,Car.fireAge,Car.strain,Camera,int(bNight));
    FScreenshotRequest::RequestScreenshot(false);
#endif
}
void ARivieraDrive::ReceiveFrame(int32 Width,int32 Height,const TArray<FColor>& Pixels)
{
#if WITH_EDITOR
    if((!Output&&!bPipeReel)||Pixels.Num()!=Width*Height)return;
    if(TakeCount%180==0)UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST recorder %d / %d %dx%d, speed %.1f"),TakeCount,TakeLength,Width,Height,Car.Kmh());
    const int32 byteCount=Pixels.Num()*4;
    bool saved=false;
    if(bPipeReel){
        if(TakeCount==0){
            // Direct transfer prevents the 40 GB intermediate file of a supersampled take.
            // This branch is compiled out of the game and opt-in for the editor.
            const FString Tool=FPlatformMisc::GetEnvironmentVariable(TEXT("RIVIERA_FFMPEG"));
            const FString Target=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("ReelPicture.mp4"));
            const int32 horizontal=FParse::Param(FCommandLine::Get(),TEXT("DownsampleReel"))?2560:Width;
            const int32 vertical=horizontal*Height/Width;
            const FString Args=FString::Printf(
              TEXT("-nostdin -loglevel error -hide_banner -y -f rawvideo -pixel_format bgra -video_size %dx%d -framerate 60 -i pipe:0 -an ")
              TEXT("-vf scale=%d:%d:flags=lanczos:out_color_matrix=bt709,format=yuv420p -c:v h264_nvenc -preset p6 -tune hq ")
              TEXT("-rc vbr -multipass fullres -b:v 0 -cq 15 -profile:v high -g 120 -colorspace bt709 -color_trc bt709 -color_primaries bt709 \"%s\""),
              Width,Height,horizontal,vertical,*Target);
            void* ReadEnd=nullptr;
            if(FPaths::FileExists(Tool)&&FPlatformProcess::CreatePipe(ReadEnd,ReelPipe,true)){
                Encoder=FPlatformProcess::CreateProc(*Tool,*Args,false,true,true,nullptr,0,nullptr,nullptr,ReadEnd);
                FPlatformProcess::ClosePipe(ReadEnd,nullptr);
            }
            if(!Encoder.IsValid())UE_LOG(LogTemp,Error,TEXT("Unable to start the optional movie encoder."));
        }
        if(Encoder.IsValid()&&ReelPipe){
            const uint8* src=reinterpret_cast<const uint8*>(Pixels.GetData());
            int32 at=0;
            while(at<byteCount){
                int32 chunk=0;
                if(!FPlatformProcess::WritePipe(ReelPipe,src+at,FMath::Min(1048576,byteCount-at),&chunk)||chunk<=0)break;
                at+=chunk;
            }
            saved=at==byteCount;
        }
    }else{
        Output->Serialize(const_cast<FColor*>(Pixels.GetData()),byteCount);
        saved=!Output->IsError();
    }
    if(!saved){UE_LOG(LogTemp,Error,TEXT("Cannot write movie"));EndRecording();FPlatformMisc::RequestExit(false);return;}
    TakeBytes+=byteCount;
    ++TakeCount;
#endif
}
void ARivieraDrive::EndRecording()
{
#if WITH_EDITOR
    if(!Output&&!bPipeReel)return;
    UGameViewportClient::OnScreenshotCaptured().RemoveAll(this);
    UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST captured %d frames, %lld bytes, %d PCM frames"),TakeCount,TakeBytes,Track.Num()/2);
    if(Output){Output->Close();delete Output;Output=nullptr;}
    if(ReelPipe){FPlatformProcess::ClosePipe(nullptr,ReelPipe);ReelPipe=nullptr;}
    if(Encoder.IsValid()){
        FPlatformProcess::WaitForProc(Encoder);
        int32 status=-1;
        FPlatformProcess::GetProcReturnCode(Encoder,&status);
        FPlatformProcess::CloseProc(Encoder);
        UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST encoder status %d"),status);
    }
    bPipeReel=false;
    FFileHelper::SaveStringToFile(Telemetry,*(FPaths::ProjectSavedDir()/TEXT("Reel.csv")),FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM);
#endif
}
void ARivieraDrive::DriveTake()
{
    const int f=Frames-TakeFirst;
    if(f<0||f>=TakeLength)return;
    const bool impact=Run==TEXT("ImpactCheck")||FParse::Param(FCommandLine::Get(),TEXT("ImpactReel"));
    DirectorFrame(f,bTunnelReel?3:impact?2:1);
}

void ARivieraDrive::DirectorFrame(int32 f,int32 selection)
{
    auto demo=selection==3?TunnelDrive(Car,f):selection==2?ImpactDrive(Car,f):CoastDrive(Car,f);
    bOrbiting=std::abs(demo.orbit)>.003;
    Orbit=demo.orbit;OrbitLift=demo.pitch;
    Input=demo.pedals;
    bBackward=demo.rear;
    if(Camera!=demo.camera){Camera=demo.camera;bResetView=true;Lens->NotifyCameraCut();}
    if(bNight!=demo.night){bNight=demo.night;Theme();}
}

