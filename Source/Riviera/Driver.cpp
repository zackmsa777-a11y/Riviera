#include "RivieraDrive.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "UnrealClient.h"
#include "HAL/FileManager.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Misc/Crc.h"

void ARivieraDrive::UpdateFeedback(double dt,bool end)
{
    const bool test=!Run.IsEmpty();
    const bool focus=test||(GEngine&&GEngine->GameViewport&&GEngine->GameViewport->Viewport&&GEngine->GameViewport->Viewport->HasFocus());
    Feedback.Update(Car,dt,Vibration,bPad&&!end&&!bMenu&&!bIntro&&!bPhoto&&!Showcase&&focus);
    // The input harness observes the calculated motor envelopes without
    // ever sending a vibration to a physical controller.
    if(test)return;
    auto* PC=Cast<APlayerController>(GetController());
    if(!PC)return;
    for(int i=0;i<2;i++){
        const float amount=float(i?Feedback.buzz:Feedback.bass);
        auto& handle=RumbleHandle[i];
        if(amount==0.f&&!handle)continue;
        auto action=amount==0.f?EDynamicForceFeedbackAction::Stop:handle?
            EDynamicForceFeedbackAction::Update:EDynamicForceFeedbackAction::Start;
        handle=PC->PlayDynamicForceFeedback(amount,-1.f,i==0,i==1,i==0,i==1,action,handle);
    }
}

FString ARivieraDrive::DriverPath()const
{
    return FPaths::ProjectSavedDir()/(Run.IsEmpty()?TEXT("Driver.riv"):TEXT("Tests/Driver.riv"));
}

// Keep the personal bests and preferences local. Demo inputs never change
// records, and test launches never read or write the player's file.
FString ARivieraDrive::DriverValues()const
{
    const bool assist=Showcase?SavedAssist:Car.assist;
    const bool manual=Showcase?SavedManual:Car.manual;
    int32 flags=int32(assist)+2*int32(manual)+4*int32(bMuted)+8*int32(bBlur);
    return FString::Printf(TEXT("RV1 %d %d %d %d %.6f %.6f"),Quality,Vibration,Finish,flags,Car.bestLap,Car.bestDrift);
}
bool ARivieraDrive::LoadDriver()
{
    FString input;
    if(!IFileManager::Get().FileExists(*DriverPath())||!FFileHelper::LoadFileToString(input,*DriverPath()))return false;
    FString body,seal;
    if(!input.Split(TEXT("|"),&body,&seal)||body.Len()>140||seal!=FString::Printf(TEXT("%08X"),FCrc::StrCrc32(*body)))return false;
    TArray<FString> numbers;
    body.ParseIntoArray(numbers,TEXT(" "),true);
    if(numbers.Num()!=7||numbers[0]!=TEXT("RV1"))return false;
    for(int i=1;i<7;++i)if(!numbers[i].IsNumeric())return false;
    const int32 q=FCString::Atoi(*numbers[1]),v=FCString::Atoi(*numbers[2]),paint=FCString::Atoi(*numbers[3]),options=FCString::Atoi(*numbers[4]);
    const double time=FCString::Atod(*numbers[5]),drift=FCString::Atod(*numbers[6]);
    if(q<0||q>2||v<0||v>2||paint<0||paint>4||options<0||options>15||time<0.||drift<0.||!FMath::IsFinite(time+drift))return false;
    Quality=q;Vibration=v;Finish=paint;
    Car.assist=(options&1)!=0;Car.manual=(options&2)!=0;
    bMuted=(options&4)!=0;bBlur=(options&8)!=0;
    Car.bestLap=time;Car.bestDrift=drift;LastDriver=body;
    return true;
}
bool ARivieraDrive::SaveDriver()
{
    FString body=DriverValues();
    if(LastDriver==body)return true;
    const FString path=DriverPath(),tmp=path+TEXT(".new");
    IFileManager::Get().MakeDirectory(*FPaths::GetPath(path),true);
    if(!FFileHelper::SaveStringToFile(body+FString::Printf(TEXT("|%08X"),FCrc::StrCrc32(*body)),*tmp,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM))return false;
    if(!IFileManager::Get().Move(*path,*tmp,true,false,false,true))return false;
    LastDriver=body;
    return true;
}
void ARivieraDrive::CheckDriver(double dt)
{
    if(!bDriverActive)return;
    SaveTimer+=dt;
    if(SaveTimer<.85)return;
    SaveTimer=0.;
    if(!SaveDriver())UE_LOG(LogTemp,Warning,TEXT("Could not save local driver settings."));
}
