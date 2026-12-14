#include "RivieraDrive.h"
#if WITH_EDITOR
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Components/DirectionalLightComponent.h"
#include "EngineUtils.h"
#include "Engine/World.h"
using namespace Riviera;
// Editor test rig. Fit a seaward canopy to the hill and inspect cast shadows.
// Only the authoring tool writes the selected position into the map.
void ARivieraDrive::CanopyStudy()
{
    if(Frames<113)return;
    constexpr int hold=21;
    const bool Optical=Run==TEXT("ParallaxStudy");
    static constexpr double Pine[][7]={
        {9.487,10.144,-0.434,0.043,0.928,0.877,1.018},
        {9.672,10.246,0.026,-0.078,1,0.819,0.977},
        {7.671,10.31,-0.027,0.143,1.044,0.746,0.952},
        {8.273,10.268,0.141,0.156,0.971,0.831,1.013},
        {9.417,10.265,0.216,-0.166,1.072,0.785,0.968},
        {8.624,10.173,-0.118,0.073,1.13,0.896,0.875},
        {8.479,10.341,0.083,0.244,1.236,0.723,1.021},
        {9.126,10.172,0.011,-0.132,1.16,0.734,1.064},
        {10.741,10.186,-0.475,0.31,0.942,0.713,1.142},
        {10.172,10.304,-0.213,0.234,0.996,0.846,1.074},
        {8.073,10.381,-0.485,-0.378,1.103,0.867,1.064},
        {11.114,10.175,-0.011,-0.136,0.786,0.797,1.104},
        {10.41,10.515,-0.443,-0.49,1.011,0.87,1.071},
        {9.731,10.225,-0.112,-0.348,0.991,0.767,1.121},
        {7.835,10.573,0.416,-0.203,0.912,0.912,0.971},
        {8.264,10.398,-0.124,0.412,1.266,0.917,1.031},
        {7.271,10.285,0.371,-0.472,1.07,0.82,1.01},
        {9.17,10.046,0.169,-0.369,0.855,0.893,0.936},
        {8.335,10.253,0.288,-0.16,0.948,0.975,1.012},
        {9.187,10.115,0.221,0.073,1.119,0.837,1.146}
    };
    static constexpr double Tree[][6]={
        {11.925,-10.919,-2.316,1.095,1.601,10.386675},
        {10.693,-11.113,-2.272,1.094,1.603,9.313603},
        {10.56,-11.11,-2.126,1.338,1.61,4.02},
        {10.741,-11.367,-2.275,1.276,1.593,3.34},
        {11.869,-11.217,-2.654,0.987,1.577,5.52},
        {12.077,-11.462,-2.357,1.066,1.597,4.28},
        {10.685,-11.317,-2.203,1.163,1.618,2.37},
        {11.159,-10.538,-1.918,1.17,1.49,0.849},
        {10.453,-11.132,-1.988,1.417,1.578,5.24},
        {9.915,-11.21,-1.896,1.126,1.582,5.92},
        {10.734,-10.716,-2.484,0.912,1.535,1.855},
        {9.237,-10.613,-1.836,1.317,1.507,0.653},
        {10.387,-11.214,-2.215,1.228,1.539,4.589},
        {10.997,-11.508,-2.312,1.37,1.599,0.425},
        {10.425,-10.919,-2.076,1.539,1.53,3.72},
        {11.131,-11.417,-2.484,1.268,1.621,3.12},
        {11.471,-11.34,-2.523,1.195,1.644,4.94},
        {12.582,-11.579,-2.481,1.349,1.624,1.97},
        {12.947,-11.226,-2.334,1.161,1.54,2.64},
        {12.472,-11.669,-2.543,1.087,1.59,0.23}
    };
    const int idx=(Frames-113)/hold;
    if(idx>=UE_ARRAY_COUNT(Tree)){FPlatformMisc::RequestExit(false);return;}
    if((Frames-113)%hold==0){
        int count=0;
        const auto& fit=Tree[Optical?6:idx];
        FVector p=Place(fit[0],fit[1],fit[2]);
        double a=Yaw(fit[0])+fit[5];
        const auto pose=FTransform(FQuat(FVector(0,0,1),a),p,FVector(fit[3],fit[3],fit[4]));
        for(TActorIterator<AActor> It(GetWorld());It;++It){
            auto* mesh=It->FindComponentByClass<UHierarchicalInstancedStaticMeshComponent>();
            if(!mesh||!mesh->GetStaticMesh())continue;
            auto key=mesh->GetStaticMesh()->GetName();
            if(Optical&&(key.EndsWith(TEXT("Detail_Trunk3"))||key.EndsWith(TEXT("Detail_Crown3")))){
                const auto& pine=Pine[idx];
                auto rot=FQuat(FVector(0,0,1),Yaw(pine[0])+pine[3]);
                const auto update=FTransform(rot,Place(pine[0],pine[1],pine[2]),FVector(pine[4],pine[5],pine[6]));
                for(int j=0;j<mesh->GetInstanceCount();j++){
                    FTransform old;
                    if(mesh->GetInstanceTransform(j,old,true)&&old.GetTranslation().Y>0){
                        if(mesh->UpdateInstanceTransform(j,update,true,true,true))count++;
                    }
                }
            }
            if(!key.EndsWith(TEXT("Detail_Carob2"))&&!key.EndsWith(TEXT("Detail_Boughs2"))&&!key.EndsWith(TEXT("Detail_Canopy2")))continue;
            for(int i=0;i<mesh->GetInstanceCount();i++){
                FTransform instance;
                if(!mesh->GetInstanceTransform(i,instance,true))continue;
                auto q=instance.GetTranslation();
                if(q.X<840.||q.X>1350.||q.Y>-930.||q.Y< -1275.)continue;
                if(mesh->UpdateInstanceTransform(i,pose,true,true,true))count++;
            }
        }
        UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST Stand %d moved %d"),idx,count);
    }
    if(Optical&&(Frames-113)%hold==4)SurveyRoad();
    if((Frames-113)%hold==hold-3)Capture(FString::Printf(TEXT("%02d"),idx));
}

// Daylight rig for tree placement. Compare real cascade shadows and the
// corresponding real captured radiance from the centre of the road.
void ARivieraDrive::GoldenStudy()
{
    if(Frames<108)return;
    constexpr int hold=20;
    // Try a range of actual cast shadows from the seaward pine. Keep the shoulders clear.
    constexpr double Canopy[][7]={
        {9.332,-14.978,-1.43,1.683,0.483,0.851,0.743},
        {11.375,-14.978,-1.43,1.683,0.483,0.851,0.743},
        {12.95,-14.978,-1.43,1.683,0.483,0.851,0.743},
        {14.84,-14.978,-1.43,1.683,0.483,0.851,0.743},
        {4.824,-14.978,-1.43,1.683,0.483,0.851,0.743},
        {6.72,-14.978,-1.43,1.683,0.483,0.851,0.743},
        {9.3,-14.4,-6.34,1.683,0.45,0.65,0.52},
        {9.203,-14.978,-1.89,1.683,0.427,0.601,0.682},
        {6.423,-12.557,-1.956,0.26,0.705,0.856,0.597},
        {6.427,-12.814,-1.801,2.98,0.451,0.556,0.742},
        {6.212,-13.278,-1.924,2.95,0.487,0.693,0.759},
        {4.817,-13.92,-3.01,5.79,0.5,0.531,0.586},
        {7.745,-14.289,-1.51,4.626,0.622,0.809,0.58},
        {8.351,-13.499,-2.937,0.966,0.556,0.5,0.822},
        {8.341,-12.617,-2.613,3.159,0.702,0.708,0.65},
        {8.709,-13.041,-2.147,4.345,0.727,0.686,0.593},
        {10.317,-14.42,-2.895,1.87,0.593,0.655,0.756},
        {10.713,-13.453,-2.527,3.704,0.495,0.773,0.609},
        {11.246,-13.69,-1.742,3.402,0.598,0.568,0.814},
        {11.611,-15.053,-1.697,2.993,0.574,0.858,0.801},
        {14.522,-13.463,-2.847,1.598,0.733,0.708,0.771},
        {12.905,-13.444,-2.238,1.427,0.687,0.594,0.615},
        {14.77,-13.42,-2.276,0.174,0.561,0.481,0.661},
        {13.699,-14.347,-1.962,3.143,0.536,0.565,0.682}
    };
    constexpr double Rake[][2]={
        {131.2,12.29},
        {133.18,12.16},
        {131.37,10.97}
    };
    constexpr double Tail[][3]={
        {0.114,0.091,0.83},
        {0.48,0.115,0.74},
        {0.76,0.124,0.67},
        {1.23,0.134,0.563},
        {1.542,0.126,0.653},
        {1.978,0.131,0.564},
        {2.731,0.149,0.567},
        {3.963,0.124,0.66},
        {6.189,0.113,0.867},
        {2.28,0.092,1.11},
        {1.21,0.175,0.93},
        {0.674,0.217,0.89}
    };
    constexpr double Flake[][3]={
        {0,0,0},
        {0.25,0.36,0.14},
        {0.51,0.512,0.23},
        {0.879,1.93,0.57},
        {1.45,1.18,0.389},
        {0.61,1.51,0.226},
        {0.184,2.647,0.463},
        {0.213,3.862,0.23},
        {1.531,0.452,0.714},
        {2.36,0.531,0.126},
        {0.24,1.71,1.017},
        {0.62,2.36,0.568}
    };
    constexpr int variants=UE_ARRAY_COUNT(Canopy);
    const int idx=(Frames-108)/hold,frame=(Frames-108)%hold;
    if(idx>=UE_ARRAY_COUNT(Rake)*variants){FPlatformMisc::RequestExit(false);return;}
    if(frame==0){
        const auto& fit=Canopy[idx%variants];
        const auto& sun=Rake[idx/variants];
        if(Sun)Sun->SetWorldRotation(FRotator(-sun[1],sun[0],0.));
        int count=0;
        const auto pose=FTransform(FQuat(FVector(0,0,1),Yaw(fit[0])+fit[3]),
            Place(fit[0],fit[1],fit[2]),FVector(fit[4],fit[5],fit[6]));
        for(TActorIterator<AActor> It(GetWorld());It;++It){
            auto* mesh=It->FindComponentByClass<UHierarchicalInstancedStaticMeshComponent>();
            if(!mesh||!mesh->GetStaticMesh())continue;
            auto key=mesh->GetStaticMesh()->GetName();
            if(key.EndsWith(TEXT("Detail_Crown2"))||key.EndsWith(TEXT("Detail_Trunk2"))){
                for(int i=0;i<mesh->GetInstanceCount();i++){
                    FTransform instance;
                    if(!mesh->GetInstanceTransform(i,instance,true))continue;
                    auto q=instance.GetTranslation();
                    if(q.Y> -991.||q.X< -359.||q.X>1860.)continue;
                    if(mesh->UpdateInstanceTransform(i,pose,true,true,true))count++;
                }
            }
        }
        const int j=idx%UE_ARRAY_COUNT(Tail);
        FLinearColor prism{float(Tail[j][0]),float(Tail[j][1]),float(Tail[j][2]),1.f};
        FLinearColor scatter{float(Flake[j][0]),float(Flake[j][1]),float(Flake[j][2]),1.f};
        for(auto& B:Body)if(B.Finish){
            if(B.Surface==TEXT("tail"))B.Finish->SetVectorParameterValue(TEXT("Prism"),prism);
            if(B.Surface==TEXT("coach")||B.Surface==TEXT("paint"))B.Finish->SetVectorParameterValue(TEXT("Lobe"),scatter);
        }
        UE_LOG(LogTemp,Display,TEXT("RIVIERA TEST golden %d shifted %d"),idx,count);
    }
    if(frame==3)SurveyRoad();
    if(frame==hold-3)Capture(FString::Printf(TEXT("%02d"),idx));
}
#endif

