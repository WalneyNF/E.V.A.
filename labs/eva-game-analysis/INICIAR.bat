@echo off
setlocal
cd /d "%~dp0"
echo ==========================================
echo   WMK - E.V.A. GAME ANALYSIS
echo ==========================================
set "NODE_EXE=node"
if exist "D:\ONE\nodejs\node.exe" set "NODE_EXE=D:\ONE\nodejs\node.exe"
"%NODE_EXE%" --version >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 ou superior nao encontrado.
  echo Ajuste o PATH ou instale Node.js.
  pause
  exit /b 1
)
if not exist config.json (
  copy config.example.json config.json >nul
  echo Arquivo config.json criado. Confira o caminho do Stockfish.
)
echo.
echo Servidor local: http://127.0.0.1:8787
start "" http://127.0.0.1:8787
"%NODE_EXE%" server.js
pause
