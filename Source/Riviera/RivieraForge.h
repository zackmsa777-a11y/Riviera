#pragma once
#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "RivieraForge.generated.h"

/** The editor importer keeps authored normals, UVs, part pivots and foliage placements. */
UCLASS()
class RIVIERA_API URivieraForge : public UBlueprintFunctionLibrary
{
    GENERATED_BODY()
public:
    UFUNCTION(BlueprintCallable, Category="Riviera|Authoring")
    static UStaticMesh* ForgeMesh(const FString& Filename, const FString& AssetPath, UMaterialInterface* Finish);
    UFUNCTION(BlueprintCallable, Category="Riviera|Authoring")
    static AActor* PlaceInstances(UObject* WorldContext, UStaticMesh* Mesh, const FString& Filename, const FString& Label, float CullDistance, bool bShadow);
};
