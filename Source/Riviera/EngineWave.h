#pragma once
#include "CoreMinimal.h"
#include "Sound/SoundWaveProcedural.h"
#include "Containers/TripleBuffer.h"
#include "ChironMix.h"
#include <atomic>
#include "EngineWave.generated.h"

// One producer on the game thread and a single audio consumer. There are
// no scene references and no locks on the mixer thread.
struct FRivieraMotorFrame
{
    Riviera::CarState Car;
    double Bearing=0.;
    double Volume=0.;
    int32 View=0;
};

UCLASS(Transient)
class RIVIERA_API URivieraEngineWave final : public USoundWaveProcedural
{
    GENERATED_BODY()
public:
    Riviera::ChironMix Motor;
    TTripleBuffer<FRivieraMotorFrame> Frame;
    virtual int32 OnGeneratePCMAudio(TArray<uint8>& Audio,int32 Samples) override;

    // Benchmark only. The mixer writes a preallocated buffer in strictly
    // ascending order, then publishes each complete stereo block.
    TArray<int16> Monitor;
    std::atomic<int32> Written{0};
    std::atomic<int32> WorstCostUs{0};
    std::atomic<int32> Late{0};
    std::atomic<int32> BlockFrames{0};
    void SaveMonitor(const FString& Path) const;
};

