@echo off
setlocal
cd /d "%~dp0"
title GoverMate 2.0.0
set "PORT=8082"
set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if exist "%RUNTIME%" goto bundled
py -3 -c "import sqlite3,sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto launcher
python -c "import sqlite3,sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 goto standard
echo Please install Python 3.10 or newer from python.org and enable Add Python to PATH.
pause
exit /b 1
:bundled
"%RUNTIME%" -B server.py --open
goto done
:launcher
py -3 -B server.py --open
goto done
:standard
python -B server.py --open
:done
if errorlevel 1 pause
