@echo off
setlocal
cd /d "%~dp0"
title AJS NIFTY AI PRO - SERVER

:RUN_SERVER
echo.
echo Starting AJS NIFTY AI PRO at http://localhost:3000 ...
call npm start
set EXITCODE=%ERRORLEVEL%
echo.
echo AJS NIFTY server stopped with exit code %EXITCODE%.
echo Press R to restart, or Q to close this server window.
choice /c RQ /n /m "R = Restart    Q = Quit: "
if errorlevel 2 exit /b %EXITCODE%
goto RUN_SERVER
