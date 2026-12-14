using UnrealBuildTool;
public class Riviera : ModuleRules {
    public Riviera(ReadOnlyTargetRules Target) : base(Target) {
        MinSourceFilesForUnityBuildOverride=1;
        bUseUnity=true;
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new string[] {
            "Core", "CoreUObject", "Engine", "InputCore", "ProceduralMeshComponent",
            "RenderCore", "RHI", "Slate", "SlateCore", "ImageWrapper","AudioExtensions"
        });
        if(Target.bBuildEditor) PrivateDependencyModuleNames.AddRange(new string[] {
            "UnrealEd","AssetRegistry","MeshDescription","StaticMeshDescription","AssetTools"
        });
    }
}
