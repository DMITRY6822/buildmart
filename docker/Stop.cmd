@echo off
setlocal
cd /d "%~dp0"
docker compose -f compose.yaml down
if errorlevel 1 (
  pause
  exit /b 1
)
