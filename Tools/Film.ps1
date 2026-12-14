[CmdletBinding()]
param(
    [string]$UnrealHome="$env:USERPROFILE\Epic Games\UE_5.9",
    [ValidateSet('Riviera','Breakaway','TunnelRun')][string[]]$Drive=@('TunnelRun','Breakaway','Riviera'),
    [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$ReviewFolder='',
    [switch]$FullHD
)
# Feed Unreal's viewport straight to FFmpeg. A second instance of the
# procedural stereo generator renders exactly 800 sample pairs per frame.
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$editor=Join-Path $UnrealHome 'Engine\Binaries\Win64\UnrealEditor-Cmd.exe'
$game=Join-Path $root 'Riviera.uproject'
if(!(Test-Path -LiteralPath $editor)){throw 'Set -UnrealHome to the Unreal 5.9 installation.'}
$env:TEMP=Join-Path $root 'Local\Temp'
$env:TMP=$env:TEMP
$env:RIVIERA_FFMPEG=(Get-Command 'ffmpeg.exe').Source
$null=Get-Command ffprobe.exe
$null=Get-Command python.exe
$logs=Join-Path $root 'Testing'
$cache=Join-Path $root 'Local\DDC'
$gallery=Join-Path $root 'Gallery'
$stage=Join-Path $gallery 'Pending'
$saved=Join-Path $root 'Saved'
$history=Join-Path $root ('Local\History\Takes_'+[DateTime]::UtcNow.ToString('yyyyMMdd_HHmmss',[Globalization.CultureInfo]::InvariantCulture))
New-Item -ItemType Directory -Path $logs,$cache,$env:TEMP,$gallery,$stage -Force | Out-Null
[Environment]::SetEnvironmentVariable('UE-LocalDataCachePath',$cache,'Process')
if(Test-Path -LiteralPath "$root\Local\SDK\HostWin64"){$env:UE_SDKS_ROOT="$root\Local\SDK"}
$files=@{'TunnelRun'='Tunnel';'Breakaway'='Impact';'Riviera'='Movie'}
$extra=@{'TunnelRun'='-TunnelReel';'Breakaway'='-ImpactReel';'Riviera'=''}
foreach($name in $Drive) {
    $source=$files[$name]
    if(!(Test-Path -LiteralPath "$logs\$source.csv")){throw 'Run Tools\Prove.ps1 to generate test telemetry first.'}
    $n=if($name -eq 'Breakaway'){1200}else{1800}
    $w,$h=3200,1800
    if($FullHD){$w,$h=1920,1080}
    $clipswitches=@()
    if(!$FullHD){$clipswitches+='-DownsampleReel'}
    if($extra[$name]){$clipswitches+=$extra[$name]}
    $log=Join-Path $logs "$name.log"
    $clip=Join-Path $stage "$name.mp4"
    $target=Join-Path $gallery "$name.mp4"
    $result=Join-Path $logs ($name+'Check.txt')
    foreach($prior in @("$logs\$name.csv","$logs\$name.pcm",$result,$log)){
        if(Test-Path -LiteralPath $prior) {
            New-Item -ItemType Directory -Path $history -Force|Out-Null
            Copy-Item -LiteralPath $prior -Destination $history
        }
    }
    "Recording $name at $w by $h"
    $since=[DateTime]::UtcNow
    & $editor $game -game -NoLiveCoding -NoSplash -NoP4 '-DDC=(EnginePak=InstalledEnginePak,Local)' -NoAsyncShaderCompile -ModelContextProtocolPort=8544 -NoSound -NoScreenMessages -unattended -NoCrashDialog -RenderOffscreen -windowed "-ResX=$w" "-ResY=$h" -ForceRes -culture=en -stdout -FullStdOutLogOutput "-abslog=$log" -RivieraTest=Reel -PrintMix -RivieraHigh "-ClipFrames=$n" -PipeReel @clipswitches 2>&1 |
        Select-String 'Error:|Failed to compile Material|Fatal error|RIVIERA TEST (recorder|captured|encoder status)'
    if($LASTEXITCODE -or !(Select-String -LiteralPath $log -Quiet -Pattern 'encoder status 0') -or (Select-String -LiteralPath $log -Quiet -Pattern 'Failed to compile Material|Shader compilation errors')){throw "Unreal capture failed. See $log"}
    $track=Join-Path $saved 'Reel_Stereo.pcm'
    $picture=Join-Path $saved 'ReelPicture.mp4'
    $state=Join-Path $saved 'Reel.csv'
    foreach($path in @($picture,$track,$state)){
        if((Get-Item -LiteralPath $path).LastWriteTimeUtc -lt $since){throw "Stale take $path"}
    }
    if((Get-Item -LiteralPath $track).Length -ne 3200*$n){throw 'Incomplete stereo track'}
    $count=& ffprobe.exe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 $picture
    if($LASTEXITCODE -or [int]$count -ne $n){throw 'Incomplete picture'}
    Copy-Item -LiteralPath $state -Destination "$logs\$name.csv" -Force
    Copy-Item -LiteralPath $track -Destination "$logs\$name.pcm" -Force
    & ffmpeg.exe -y -v error -nostdin -i $picture -f s16le -ar 48000 -ac 2 -i $track -c:v copy -af volume=-2dB -c:a aac -b:a 320k -metadata "title=Riviera | La Corniche | $name" -movflags +faststart $clip
    if($LASTEXITCODE){throw 'Could not combine picture and sound'}
    & python.exe "$PSScriptRoot\Verify.py" $name "Pending/$name" |Tee-Object -FilePath $result
    if($LASTEXITCODE){throw "Verification failed. Unreleased recording retained under $stage"}
    if(Test-Path -LiteralPath $target){
        New-Item -ItemType Directory -Path $history -Force|Out-Null
        [IO.File]::Replace($clip,$target,(Join-Path $history "$name.mp4"))
    }else{[IO.File]::Move($clip,$target)}
    "Verified $target"
}
if($ReviewFolder -and ($Drive.Count -eq 3)){
    & python.exe "$PSScriptRoot\StillFrames.py" $ReviewFolder Riviera Breakaway TunnelRun
    if($LASTEXITCODE){throw 'Frame extraction failed'}
}
