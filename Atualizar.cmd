@echo off
setlocal
cd /d "%~dp0"
node update.cjs
if errorlevel 1 (
 echo Feche o Quadrevo e verifique os requisitos de compilacao.
 pause
 exit /b 1
)
echo Quadrevo atualizado.
pause
