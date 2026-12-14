[CmdletBinding()]
param([string]$UnrealHome = "$env:USERPROFILE\Epic Games\UE_5.9", [string]$Archive = "", [switch]$EditorOnly, [switch]$ReadyEditor)
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
if(!$Archive){$Archive=Join-Path $root "Local\Package"}
if(!$PSBoundParameters.ContainsKey('UnrealHome') -and !(Test-Path "$UnrealHome\Engine")){
 $UnrealHome=Join-Path $env:ProgramFiles 'Epic Games\UE_5.9'
}
$engine = Join-Path $UnrealHome 'Engine'
$project = Join-Path $root 'Riviera.uproject'
if(!(Test-Path "$engine\Build\BatchFiles\Build.bat")){throw 'Pass the installed Unreal 5.9 directory with -UnrealHome.'}
$env:TEMP=Join-Path $root 'Local\Temp'
$env:TMP=$env:TEMP
$cache=Join-Path $root 'Local\DDC'
New-Item -ItemType Directory -Path $env:TEMP,$cache -Force | Out-Null
[Environment]::SetEnvironmentVariable('UE-LocalDataCachePath',$cache,'Process')
if(Test-Path "$root\Local\SDK\HostWin64\Win64\VS2026\14.50.35717\bin\Hostx64\x64\cl.exe"){
 $env:UE_SDKS_ROOT=Join-Path $root 'Local\SDK'
}
if(!$ReadyEditor){
 & "$engine\Build\BatchFiles\Build.bat" RivieraEditor Win64 Development "-Project=$project" -WaitMutex -NoHotReloadFromIDE -MaxParallelActions=2 -NoUBA
 if($LASTEXITCODE){exit $LASTEXITCODE}
}
if($EditorOnly){exit 0}
# UAT writes ISO timestamps for some engine files dating back to the Win32 epoch.
# Use Gregorian formatting inside this process to support Arabic system locales.
$env:DOTNET_SYSTEM_GLOBALIZATION_INVARIANT="1"
$env:DOTNET_SYSTEM_GLOBALIZATION_PREDEFINED_CULTURES_ONLY="0"
& "$engine\Build\BatchFiles\RunUAT.bat" BuildCookRun "-project=$project" -target=Riviera -utf8output -nop4 -installed -unattended -nocompileeditor -skipbuildeditor -nocompileuat -platform=Win64 -clientconfig=Shipping -build -cook -map=/Game/Drive/Maps/Rivage -stage -pak -iostore -compressed -package -archive "-archivedirectory=$Archive" -nodebuginfo "-ubtargs=-MaxParallelActions=2 -NoUBA" "-AdditionalCookerOptions=-DDC=RivieraDisk -culture=en -ModelContextProtocolPort=8544"
exit $LASTEXITCODE
