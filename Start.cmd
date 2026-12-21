@echo off
setlocal
cd /d "%~dp0"
docker info >nul 2>&1
if errorlevel 1 (
  echo Start Docker Desktop in Linux container mode, wait until it is ready, then try again.
  goto failed
)
if not exist ".env" (
  docker run --rm --mount "type=bind,source=%CD%,target=/project" -w /project node:24-alpine node scripts/setup.js
  if errorlevel 1 goto failed
)
docker compose up -d --build --wait --wait-timeout 180
if errorlevel 1 goto failed
echo.
echo Store:   http://127.0.0.1:8130/catalog.html
echo Swagger: http://127.0.0.1:8130/docs
echo You can close this window. Run Stop.cmd to stop the store.
pause
exit /b 0
:failed
echo Could not start BuildMart. Check Docker Desktop, internet access and port 8130.
pause
exit /b 1
