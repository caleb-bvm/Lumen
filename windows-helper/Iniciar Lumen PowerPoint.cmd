@echo off
setlocal
cd /d "%~dp0"
echo Lumen Church - auxiliar de PowerPoint para Windows
echo Mantenga esta ventana abierta durante el culto.
echo.
powershell.exe -NoLogo -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0Lumen-PowerPoint.ps1"
echo.
echo El auxiliar se ha detenido. No cierre PowerPoint si tiene otros documentos abiertos.
pause
