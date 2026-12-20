@echo off
setlocal
title Gruitener Cockpit - Start
cd /d "%~dp0" || goto :fehler
set "NODE_USE_SYSTEM_CA=1"
echo Gruitener Cockpit wird geprueft...
node scripts\check-server.mjs
if errorlevel 2 goto :belegt
if errorlevel 1 (
    echo Server startet. Bitte das Serverfenster geoeffnet lassen.
    start "Gruitener Cockpit - Server" cmd /k "npm run dev -- --port 3000"
    node scripts\check-server.mjs --wait
    if errorlevel 1 goto :fehler
)
start "" "http://localhost:3000/"
exit /b 0

:belegt
echo Das Cockpit ist nicht erkennbar. Bitte Node.js und Port 3000 pruefen.
echo Bestehende Programme laufen unveraendert weiter.
pause
exit /b 2

:fehler
echo Das Cockpit konnte nicht starten. Bitte das Serverfenster pruefen.
pause
exit /b 1
