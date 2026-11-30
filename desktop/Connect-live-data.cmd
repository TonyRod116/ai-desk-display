@echo off
setlocal
cd /d "%~dp0"
where wsl.exe >nul 2>&1
if errorlevel 1 goto missing
wsl.exe --exec /bin/bash -ilc "exec /bin/bash ./monitor/start.sh"
if errorlevel 1 goto check
exit /b 0

:missing
echo Windows Subsystem for Linux is needed for live quotas.
echo See the Windows desktop setup guide in the AI Desk Display README.
goto wait

:check
echo.
echo Check the message above. Use Ubuntu as your default WSL distribution.
:wait
pause
