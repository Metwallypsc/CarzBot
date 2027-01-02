@echo off
setlocal
cd /d "%~dp0"
title CarzBot - STAGING research sources
echo Checking research sources on staging. Unconfigured social sources stay off.
call npm.cmd run sources:staging
if errorlevel 1 goto failed
python -X utf8 scripts/export_source_leads.py
if errorlevel 1 goto failed
echo Review http://localhost:3000/admin/sources while CarzBot Staging is running.
pause
exit /b 0
:failed
echo Check the source status in staging. No leads have been published.
pause
exit /b 1
