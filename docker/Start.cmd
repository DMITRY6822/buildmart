@echo off
setlocal
cd /d "%~dp0"
docker info >nul 2>&1
if errorlevel 1 (
  echo Start Docker Desktop in Linux container mode, wait until it is ready, then try again.
  pause
  exit /b 1
)
if exist "images.tar" (
  docker load --input images.tar
  if errorlevel 1 goto failed
)
docker compose -f compose.yaml up -d --wait --wait-timeout 180
if errorlevel 1 goto failed
echo BuildMart is running at http://127.0.0.1:8127/catalog.html
echo To stop it, run Stop.cmd in this folder.
start "" "http://127.0.0.1:8127/catalog.html"
exit /b 0

:failed
echo Check Docker Desktop and make sure ports 1337 and 8127 are free.
docker compose -f compose.yaml ps -a
pause
exit /b 1
