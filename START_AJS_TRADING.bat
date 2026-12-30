@echo off
setlocal
cd /d "%~dp0"
title AJS NIFTY AI PRO - START

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js 18 or newer is required.
  echo Install Node.js LTS, then run this file again.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: npm was not found. Reinstall Node.js LTS with npm included.
  pause
  exit /b 1
)

if not exist "node_modules\express\package.json" (
  echo.
  echo Installing required packages from package-lock.json...
  call npm ci --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo ERROR: Package installation failed.
    echo Check internet access and run this file again.
    pause
    exit /b 1
  )
)

echo.
echo Checking application files...
call npm run check
if errorlevel 1 (
  echo.
  echo ERROR: Application code check failed. Do not start.
  pause
  exit /b 1
)

echo.
echo Starting AJS NIFTY AI PRO...
start "AJS NIFTY AI PRO SERVER" "%ComSpec%" /k ""%~dp0RUN_AJS_SERVER.bat""

echo Waiting for local server...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0;$i -lt 30;$i++){ try{$r=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/status' -TimeoutSec 2; if($r.StatusCode -eq 200){$ok=$true;break}}catch{}; Start-Sleep -Seconds 1 }; if($ok){Start-Process 'http://localhost:3000'; exit 0}else{Write-Host 'ERROR: Server did not become ready on port 3000. Check the AJS SERVER window for the error.'; exit 1}"
if errorlevel 1 (
  echo.
  echo Server startup failed or port 3000 is unavailable.
  pause
  exit /b 1
)
