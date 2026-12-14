#include "RivieraForge.h"
#include "Engine/World.h"
#include "Engine/StaticMesh.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#if WITH_EDITOR
#include "StaticMeshAttributes.h"
#include "MeshDescription.h"
#include "AssetRegistry/AssetRegistryModule.h"
#include "Misc/FileHelper.h"
#include "Misc/PackageName.h"
#include "Serialization/MemoryReader.h"
#include "UObject/SavePackage.h"
#include "Materials/MaterialInterface.h"
#endif

UStaticMesh* URivieraForge::ForgeMesh(const FString& Filename, const FString& AssetPath, UMaterialInterface* Finish)
{
#if WITH_EDITOR
    TArray<uint8> Bytes;
    if (!FFileHelper::LoadFileToArray(Bytes, *Filename) || Bytes.Num()<8) return nullptr;
    FMemoryReader Ar(Bytes);
    int32 NV=0,NI=0;
    Ar << NV << NI;
    if(NV<3 || NI<3 || NI%3 || 8LL+36LL*NV+4LL*NI!=Bytes.Num()) return nullptr;
    UPackage* Package = CreatePackage(*AssetPath);
    Package->FullyLoad();
    FName Name(*FPackageName::GetLongPackageAssetName(AssetPath));
    UStaticMesh* Mesh = FindObject<UStaticMesh>(Package, *Name.ToString());
    bool Fresh=!Mesh;
    if (Fresh) Mesh = NewObject<UStaticMesh>(Package, Name, RF_Public | RF_Standalone);
    else Mesh->PreEditChange(nullptr);
    Mesh->SetNumSourceModels(1);
    FStaticMeshSourceModel& Source = Mesh->GetSourceModel(0);
    Source.BuildSettings.bRecomputeNormals=false;
    Source.BuildSettings.bRecomputeTangents=true;
    Source.BuildSettings.bUseMikkTSpace=true;
    Source.BuildSettings.bRemoveDegenerates=true;
    Source.BuildSettings.bUseFullPrecisionUVs=true;
    Source.BuildSettings.bUseHighPrecisionTangentBasis=true;
    Source.BuildSettings.bGenerateLightmapUVs=false;
    Mesh->GetStaticMaterials().Reset();
    Mesh->GetStaticMaterials().Add(FStaticMaterial(Finish,TEXT("Surface"),TEXT("Surface")));
    FMeshDescription Desc;
    FStaticMeshAttributes Attr(Desc);
    Attr.Register();
    auto Positions=Attr.GetVertexPositions();
    auto Normals=Attr.GetVertexInstanceNormals();
    auto Colors=Attr.GetVertexInstanceColors();
    auto UVs=Attr.GetVertexInstanceUVs();
    UVs.SetNumChannels(1);
    auto Group=Desc.CreatePolygonGroup();
    Attr.GetPolygonGroupMaterialSlotNames()[Group]=FName(TEXT("Surface"));
    Desc.ReserveNewVertices(NV);
    Desc.ReserveNewVertexInstances(NV);
    Desc.ReserveNewTriangles(NI/3);
    for(int32 I=0;I<NV;I++)
    {
        float F[8]; uint8 C[4];
        Ar.Serialize(F,sizeof(F)); Ar.Serialize(C,sizeof(C));
        auto V=Desc.CreateVertex();
        auto K=Desc.CreateVertexInstance(V);
        Positions[V]=FVector3f(F[0],F[1],F[2]);
        Normals[K]=FVector3f(F[3],F[4],F[5]).GetSafeNormal(UE_SMALL_NUMBER,FVector3f::UpVector);
        UVs.Set(K,0,FVector2f(F[6],F[7]));
        Colors[K]=FVector4f(C[0]/255.f,C[1]/255.f,C[2]/255.f,C[3]/255.f);
    }
    TArray<FVertexInstanceID> Tri;
    Tri.SetNum(3);
    for(int32 I=0;I<NI;I+=3)
    {
        int32 A,B,C;
        Ar<<A<<B<<C;
        if(A==B||B==C||C==A) continue;
        if(FMath::Max3(A,B,C)>=NV || FMath::Min3(A,B,C)<0) return nullptr;
        Tri[0]=FVertexInstanceID(A); Tri[1]=FVertexInstanceID(B); Tri[2]=FVertexInstanceID(C);
        Desc.CreateTriangle(Group,Tri);
    }
    Mesh->CreateMeshDescription(0,MoveTemp(Desc));
    Mesh->CommitMeshDescription(0);
    // Preserve the silhouettes of individual leaf sprays. Solid scans and
    // branch junctions can use a simpler representation down the coast.
    const bool timber=AssetPath.Contains(TEXT("Detail_Trunk"))||AssetPath.Contains(TEXT("Detail_Carob"))||AssetPath.Contains(TEXT("Detail_Boughs"));
    const bool cliffs=AssetPath.Contains(TEXT("Detail_Ledge"))||AssetPath.EndsWith(TEXT("_Scarp"))||AssetPath.EndsWith(TEXT("_Talus"))||AssetPath.EndsWith(TEXT("_Slabs"));
    const bool stones=AssetPath.EndsWith(TEXT("_Shale"))||AssetPath.EndsWith(TEXT("_Lime"))||AssetPath.EndsWith(TEXT("_Shingle"))||AssetPath.EndsWith(TEXT("_Ochre"));
    if((timber||cliffs||stones)&&NI>=7200){
        Mesh->SetAutoComputeLODScreenSize(false);
        Mesh->SetNumSourceModels(3);
        Mesh->GetSourceModel(0).ScreenSize.Default=1.f;
        for(int32 Level=1;Level<=2;Level++){
            auto& Target=Mesh->GetSourceModel(Level);
            Target.BuildSettings=Mesh->GetSourceModel(0).BuildSettings;
            Target.ReductionSettings.BaseLODModel=0;
            Target.ReductionSettings.PercentTriangles=(Level==1 ? (timber?.384f:.302f) : (timber?.142f:.081f));
            Target.ScreenSize.Default=(Level==1 ? (cliffs?.34f:timber?.262f:.226f) : (cliffs?.134f:timber?.123f:.087f));
        }
    }
    Mesh->Build(false);
    if (Fresh) FAssetRegistryModule::AssetCreated(Mesh);
    Mesh->MarkPackageDirty();
    FSavePackageArgs Args;
    Args.TopLevelFlags=RF_Public|RF_Standalone;
    Args.SaveFlags=SAVE_NoError;
    const auto Out=FPackageName::LongPackageNameToFilename(AssetPath,FPackageName::GetAssetPackageExtension());
    if(!UPackage::SavePackage(Package,Mesh,*Out,Args))return nullptr;
    return Mesh;
#else
    return nullptr;
#endif
}

AActor* URivieraForge::PlaceInstances(UObject* WorldContext, UStaticMesh* Mesh, const FString& Filename, const FString& Label, float CullDistance, bool bShadow)
{
#if WITH_EDITOR
    UWorld* World=WorldContext ? WorldContext->GetWorld() : nullptr;
    TArray<uint8> Bytes;
    if(!World || !Mesh || !FFileHelper::LoadFileToArray(Bytes,*Filename) || Bytes.Num()%44) return nullptr;
    auto* Actor=World->SpawnActor<AActor>();
    Actor->SetActorLabel(Label);
    Actor->SetFolderPath(TEXT("Corniche/Instanced scenery"));
    auto* Component=NewObject<UHierarchicalInstancedStaticMeshComponent>(Actor,TEXT("Scenery"),RF_Transactional);
    Actor->SetRootComponent(Component);
    Actor->AddInstanceComponent(Component);
    Component->SetStaticMesh(Mesh);
    Component->SetMobility(EComponentMobility::Static);
    Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Component->SetCanEverAffectNavigation(false);
    Component->SetCastShadow(bShadow);
    Component->SetCullDistances(int32(CullDistance*.78),int32(CullDistance));
    Component->NumCustomDataFloats=1;
    Component->bAutoRebuildTreeOnInstanceChanges=false;
    FMemoryReader Ar(Bytes);
    while(!Ar.AtEnd())
    {
        float F[11]; Ar.Serialize(F,sizeof(F));
        FTransform Tx(FQuat(F[3],F[4],F[5],F[6]).GetNormalized(),FVector(F[0],F[1],F[2]),FVector(F[7],F[8],F[9]));
        int32 K=Component->AddInstance(Tx);
        Component->SetCustomDataValue(K,0,F[10],false);
    }
    Component->bAutoRebuildTreeOnInstanceChanges=true;
    Component->RegisterComponent();
    Component->BuildTreeIfOutdated(false,true);
    Actor->MarkPackageDirty();
    return Actor;
#else
    return nullptr;
#endif
}
