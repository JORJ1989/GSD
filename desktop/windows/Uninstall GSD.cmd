@echo off
rem Removes GSD.exe and its shortcuts. Your GSD data stays in the browser until you clear it there
rem (open GSD and use Save all first if you want a backup).
taskkill /IM GSD.exe /F >nul 2>&1
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\GSD.lnk" >nul 2>&1
powershell -NoProfile -Command "Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path ([Environment]::GetFolderPath('Desktop')) 'GSD.lnk')"
if /I not "%~dp0"=="%LOCALAPPDATA%\GSD\" (rmdir /S /Q "%LOCALAPPDATA%\GSD" & echo GSD is removed. & pause & exit /b)
echo GSD is removed.
start "" /b cmd /c "timeout /t 1 >nul & rmdir /S /Q "%LOCALAPPDATA%\GSD""
