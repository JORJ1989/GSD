@echo off
rem Installs GSD for the current user: copies GSD.exe to %LOCALAPPDATA%\GSD and adds Start menu and desktop shortcuts.
rem No administrator rights are needed. To remove GSD, run "Uninstall GSD.cmd".
setlocal
set "DEST=%LOCALAPPDATA%\GSD"
if not exist "%DEST%" mkdir "%DEST%"
copy /Y "%~dp0GSD.exe" "%DEST%\GSD.exe" >nul || (echo Could not copy GSD.exe & pause & exit /b 1)
copy /Y "%~dp0Uninstall GSD.cmd" "%DEST%\Uninstall GSD.cmd" >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
 "$s=New-Object -ComObject WScript.Shell;" ^
 "foreach($p in @([Environment]::GetFolderPath('Programs'),[Environment]::GetFolderPath('Desktop'))){" ^
 "$l=$s.CreateShortcut((Join-Path $p 'GSD.lnk'));$l.TargetPath='%DEST%\GSD.exe';$l.WorkingDirectory='%DEST%';$l.Description='GSD offline workspace';$l.Save()}"
echo GSD is installed. Start it from the Start menu or the desktop shortcut.
start "" "%DEST%\GSD.exe"
