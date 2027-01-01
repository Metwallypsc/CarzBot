@echo off
setlocal
title CarzBot - Private STAGING setup
cd /d "%~dp0"
echo CARZBOT   /   Private staging administrator setup
echo.
echo Use a new account or confirm your existing Google viewer. Email and password are hidden.
echo Password length must be at least 12 characters.
echo Press Enter after each answer. Do not send any details in chat.
echo.
powershell.exe -NoProfile -File ".\scripts\setup-admin.ps1"
set "status=%ERRORLEVEL%"
echo.
pause
exit /b %status%
