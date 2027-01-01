@echo off
setlocal
title CarzBot - LOCAL STAGING
cd /d "%~dp0"
echo This starts isolated staging at http://localhost:3000 on this PC only.
echo Keep this window open while using staging. Press Ctrl+C here to stop it.
powershell.exe -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue) { exit 1 }"
if errorlevel 1 (
  echo Port 3000 is in use. Check http://localhost:3000/api/health for environment staging.
  pause
  exit /b 1
)
call npm.cmd run staging:build
if errorlevel 1 (
  echo Staging build failed. Do not start another environment.
  pause
  exit /b 1
)
call npm.cmd run staging
pause
