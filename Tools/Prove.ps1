[CmdletBinding()]
param([string]$Compiler = "", [string]$Sdk = "10.0.26100.0")
$ErrorActionPreference="Stop"
$root=Split-Path $PSScriptRoot -Parent
$tests=Join-Path $root 'Testing'
$source=Join-Path $root 'Source\Riviera'
New-Item -ItemType Directory -Path $tests -Force |Out-Null
if(!$Compiler){
    $vs=Join-Path $root 'Local\VS\VC\Tools\MSVC\14.50.35717'
    $kit=Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Windows Kits\10'
    if(Test-Path "$vs\bin\Hostx64\x64\cl.exe"){
        $Compiler=Join-Path $vs 'bin\Hostx64\x64\cl.exe'
        $env:INCLUDE="$vs\include;$kit\Include\$Sdk\shared;$kit\Include\$Sdk\ucrt;$kit\Include\$Sdk\um"
        $env:LIB="$vs\lib\x64;$kit\Lib\$Sdk\ucrt\x64;$kit\Lib\$Sdk\um\x64"
        $env:PATH="$vs\bin\Hostx64\x64;"+$env:PATH
    }else{$Compiler=(Get-Command 'cl.exe').Source}
}
# Standalone test drivers link the project's actual solver without editor startup.
Push-Location $tests
try {
    & $Compiler /nologo /O2 /MT /EHsc /std:c++20 /c "/I$source" "$source\DriveModel.cpp" /Fo:DriveModel.obj
    if($LASTEXITCODE){throw "DriveModel build failed"}
    $simulations=[ordered]@{
        ProvingGround='physics.log'
        LapCheck='laps.log'
        Tyres='Tyres.log'
        Rebounds='Rebounds.log'
        Feedback='Feedback.log'
        Handling='Handling.log'
        InputMovie='Movie.csv'
    }
    foreach($case in $simulations.Keys){
        & $Compiler /nologo /O2 /MT /EHsc /std:c++20 "/I$source" "$PSScriptRoot\$case.cpp" DriveModel.obj "/Fe:$case.exe"
        if($LASTEXITCODE){throw "Could not build $case"}
        $result=Join-Path $tests $simulations[$case]
        & ".\$case.exe" |Set-Content -Encoding Ascii -Path $result
        if($LASTEXITCODE){throw "Failed $case"}
        if($case -ne 'InputMovie'){Get-Content $result -Tail 1}
    }
    & '.\InputMovie.exe' impact |Set-Content -Encoding Ascii -Path Impact.csv
    if($LASTEXITCODE){throw "Impact simulation failed"}
    & '.\InputMovie.exe' tunnel |Set-Content -Encoding Ascii -Path Tunnel.csv
    if($LASTEXITCODE){throw "Tunnel simulation failed"}
    foreach($file in @('Movie','Tunnel','Impact')){
        $count=(Import-Csv ".\$file.csv"|Measure-Object).Count
        if(($file -eq 'Impact' -and $count -ne 1200) -or ($file -ne 'Impact' -and $count -ne 1800)){throw "Incomplete data for $file"}
        "$file $count frames"
    }
} finally {Pop-Location}
