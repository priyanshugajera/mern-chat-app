@echo off
cd /d "%~dp0"
echo Installing PulseChat dependencies...
npm run install:all
if errorlevel 1 (
  echo.
  echo Installation failed. Check your internet connection and Node.js/npm installation.
  pause
  exit /b 1
)
echo.
echo All dependencies installed. Run start.bat to launch PulseChat.
pause
