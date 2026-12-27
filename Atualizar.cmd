@echo off
setlocal
cd /d "%~dp0"
node update.cjs
if errorlevel 1 (
 echo Feche a Galeria e verifique os requisitos de compilacao.
 pause
 exit /b 1
)
echo Galeria atualizada.
pause
