@echo off
setlocal
pushd "%~dp0"
set "UEBASE=%USERPROFILE%\Epic Games\UE_5.9\Engine"
if not exist "%UEBASE%\Binaries\Win64\UnrealEditor.exe" set "UEBASE=%ProgramFiles%\Epic Games\UE_5.9\Engine"
set "TEMP=%~dp0Local\Temp"
set "TMP=%TEMP%"
set "UE-LocalDataCachePath=%~dp0Local\DDC"
if exist "%~dp0Local\SDK\HostWin64" set "UE_SDKS_ROOT=%~dp0Local\SDK"
if not exist "%TEMP%" mkdir "%TEMP%"
if not exist "%UE-LocalDataCachePath%" mkdir "%UE-LocalDataCachePath%"
if not exist "%UEBASE%\Binaries\Win64\UnrealEditor.exe" (
  echo The local Unreal Engine 5.9 editor was not found in "%UEBASE%".
  pause
  exit /b 1
)
start "Riviera Editor" "%UEBASE%\Binaries\Win64\UnrealEditor.exe" "%~dp0Riviera.uproject" -NoLiveCoding -DDC=RivieraDisk -ModelContextProtocolPort=8546
popd
endlocal

