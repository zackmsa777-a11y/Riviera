using UnrealBuildTool;
public class RivieraTarget : TargetRules
{
    public RivieraTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V8;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_9;
        bUseAdaptiveUnityBuild=false;
        ExtraModuleNames.Add("Riviera");
    }
}
