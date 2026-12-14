[CmdletBinding()]
param(
    [switch]$Authoring,
    [string]$OfflineFolder
)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$cache=Join-Path $root 'Local\Downloads'
New-Item -ItemType Directory -Force -Path $cache | Out-Null
$packs=@('Content')
if($Authoring){$packs+='Authoring'}
$manifest=Get-Content -LiteralPath (Join-Path $root 'Docs\Packs.txt')
foreach($name in $packs){
    $asset="Riviera-$name.zip"
    $entry=@($manifest|Where-Object {($_ -split '\s+')[-1] -eq $asset})
    if($entry.Count -ne 1){throw "Expected one checksum for $asset"}
    $hash=($entry[0] -split '\s+')[0]
    # Check installed files before downloading or expanding a second copy.
    $index=Get-Content -LiteralPath (Join-Path $root "Docs\Manifests\$name-files.txt")
    $missing=@{}
    foreach($line in $index){
        $expected,$rel=($line -split '  ',2)
        $dest=Join-Path $root $rel
        if(!(Test-Path -LiteralPath $dest)){$missing[$rel]=$expected;continue}
        if((Get-FileHash -LiteralPath $dest).Hash -ne $expected){
            throw "Local edits detected at $rel. Back up those files or use a clean checkout."
        }
    }
    if(!$missing.Count){Write-Host "$name is up to date. Verified $($index.Count) files.";continue}
    $path=Join-Path $cache $asset
    if($OfflineFolder){$path=Join-Path $OfflineFolder $asset}
    if(!(Test-Path -LiteralPath $path)){
        if($OfflineFolder){throw "Missing $path"}
        $url="https://github.com/zackmsa777-a11y/Riviera/releases/download/v1.0.0/$asset"
        $part=Join-Path $cache ("$asset."+[guid]::NewGuid().ToString()+'.part')
        $ProgressPreference='SilentlyContinue'
        Write-Host "Downloading $asset"
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $part
        if((Get-FileHash -LiteralPath $part).Hash -ne $hash){throw "Download failed checksum for $asset"}
        Move-Item -LiteralPath $part -Destination $path
    }
    if((Get-FileHash -LiteralPath $path).Hash -ne $hash){throw "Unexpected SHA-256 for $path"}
    $temp=Join-Path $cache ([guid]::NewGuid().ToString())
    Expand-Archive -LiteralPath $path -DestinationPath $temp
    $pending=@()
    foreach($file in Get-ChildItem -LiteralPath $temp -Recurse -File){
        $rel=$file.FullName.Substring($temp.Length+1)
        $dest=Join-Path $root $rel
        if(Test-Path -LiteralPath $dest){
            if((Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash){
                throw "Local edits detected at $rel. To protect your work, this pack was left in $temp."
            }
        }else{$pending+=@($file)}
    }
    foreach($file in $pending){
        $dest=Join-Path $root $file.FullName.Substring($temp.Length+1)
        New-Item -ItemType Directory -Force -Path (Split-Path $dest -Parent)|Out-Null
        Move-Item -LiteralPath $file.FullName -Destination $dest
    }
    Write-Host "Verified $asset. Installed $($pending.Count) files."
}
