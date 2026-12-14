using UnrealBuildTool;
public class RivieraEditorTarget : TargetRules
{
    public RivieraEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V8;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_9;
        bUseAdaptiveUnityBuild=false;
        ExtraModuleNames.Add("Riviera");
    }
}
