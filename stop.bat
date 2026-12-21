@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "PG_BIN=%ROOT%\tools\pgsql\bin"
set "PG_DATA=%ROOT%\data\pgdata"

echo Остановка веб-сервера VOneClick...
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*VOneClick.Api.dll*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"

echo Остановка PostgreSQL 17...
"%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" stop -m fast

echo Все сервисы системы «В один клик» остановлены.
pause
