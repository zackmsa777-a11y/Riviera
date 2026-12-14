[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Windows,
    [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$Label='Local',
    [ValidateSet('Keys','Pad','Pointer','Replay','Stall','Native','Cabin','Dynamic','Title')][string[]]$CaseList=@('Keys','Pad','Pointer','Replay','Stall','Native','Cabin'),
    [switch]$ViaLauncher
)
$ErrorActionPreference="Stop"
$exe=Join-Path $Windows 'Riviera\Binaries\Win64\Riviera-Win64-Shipping.exe'
if($ViaLauncher){$exe=Join-Path $Windows 'Riviera.exe'}
if(!(Test-Path -LiteralPath $exe)){throw "Missing Windows build at $exe"}
$root=Split-Path $PSScriptRoot -Parent
$logs=Join-Path $root 'Testing'
$folder=Join-Path $env:LOCALAPPDATA 'Riviera\Saved'
$shots=Join-Path $folder 'Shots'
New-Item -ItemType Directory -Path $logs -Force |Out-Null
$expected=@{Keys=28;Pad=15;Pointer=20;Replay=28}
$times=@()
$counts=0
function Confirm-RivieraFile([string]$File,[DateTime]$Start) {
    if(!(Test-Path -LiteralPath $File)){throw "Missing $File"}
    $item=Get-Item -LiteralPath $File
    if($item.LastWriteTimeUtc -lt $Start -or $item.Length -eq 0){throw "Stale $File"}
}
foreach($case in $CaseList){
    $argsRun=$case
    $flags=""
    if($case -in @('Stall','Native','Cabin')){
        $argsRun='Benchmark'
        if($case -eq 'Cabin'){$flags='-DriverSeat'}
        if($case -eq 'Stall'){$flags='-CheckStall'}
    }
    if($case -in @('Dynamic','Title')){$flags='-RivieraHigh'}
    $launch="-RivieraTest=$argsRun -NoScreenMessages -AudioMixer -unattended -NoCrashDialog -RenderOffscreen -windowed -ResX=1920 -ResY=1080 -ForceRes -culture=en $flags"
    $start=[DateTime]::UtcNow
    $proc=Start-Process -FilePath $exe -WorkingDirectory $Windows -ArgumentList $launch -WindowStyle Hidden -PassThru
    if(!$proc.WaitForExit(235000)){
        $proc.Kill()
        throw "$case timed out"
    }
    if($proc.ExitCode){throw "$case failed with status $($proc.ExitCode)"}
    $seconds=([DateTime]::UtcNow-$start).TotalSeconds
    '{0} ran in {1:N2}s' -f $case,$seconds
    if($expected.ContainsKey($case)){
        $file=Join-Path $folder "$case.txt"
        Confirm-RivieraFile $file $start
        Copy-Item -LiteralPath $file -Destination "$logs\$case$Label.txt" -Force
        $results=Get-Content -LiteralPath $file
        $passed=@($results|Select-String '\bPASS\b').Count
        if($passed -ne $expected[$case] -or ($results -match '\bFAIL\b')){
            $results|Select-String '\bFAIL\b'
            throw "$case passed $passed of $($expected[$case]) checks"
        }
        "$case passed $passed"
        $counts+=$passed
    }elseif($case -in @('Dynamic','Title')){
        $name=if($case -eq 'Title'){'Title_intro'}else{'Dynamic_1006'}
        Confirm-RivieraFile "$shots\$name.png" $start
    }else{
        Confirm-RivieraFile "$folder\RivieraTiming.csv" $start
        Confirm-RivieraFile "$folder\RivieraMonitor.pcm" $start
        Copy-Item -LiteralPath "$folder\RivieraTiming.csv" -Destination "$logs\$case$Label.csv" -Force
        Copy-Item -LiteralPath "$folder\RivieraMonitor.pcm" -Destination "$logs\$case$Label.pcm" -Force
        $last=Import-Csv "$logs\$case$Label.csv" |Select-Object -Last 1
        if([int]$last.hits -ne 0){throw "$case driver made contact"}
        if($case -ne 'Stall' -and [int]$last.lap -lt 1){throw "$case lap did not finish"}
        $times+="$case$Label"
    }
}
if($counts){"$counts controller path assertions passed."}
if($times.Count){
    python "$PSScriptRoot\Timing.py" @times | Tee-Object -FilePath "$logs\Trial$Label.txt"
    if($LASTEXITCODE){throw 'Source sound verification failed'}
}
