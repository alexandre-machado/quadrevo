@echo off
setlocal
cd /d "%~dp0"
node update.cjs
if errorlevel 1 (
 echo Close Quadrevo and check the build prerequisites.
 pause
 exit /b 1
)
echo Quadrevo updated.
pause
