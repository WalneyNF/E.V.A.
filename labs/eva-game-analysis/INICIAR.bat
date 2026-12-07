@echo off
setlocal
cd /d "%~dp0"
echo ==========================================
echo   WMK - E.V.A. GAME ANALYSIS
echo ==========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado no PATH.
  echo Instale Node.js 18 ou superior ou ajuste o PATH.
  pause
  exit /b 1
)
if not exist config.json (
  copy config.example.json config.json >nul
  echo Arquivo config.json criado. Confira o caminho do Stockfish.
)
echo Abrindo servidor local...
start "" http://127.0.0.1:8787
node server.js
pause
