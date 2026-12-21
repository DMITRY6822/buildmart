@echo off
setlocal
cd /d "%~dp0"
docker compose down
if errorlevel 1 (
  echo Could not stop BuildMart. Check Docker Desktop.
  pause
  exit /b 1
)
echo BuildMart stopped. Database volume preserved.
pause
