@echo off
chcp 65001 >nul
setlocal EnableExtensions
rem Корневая папка = папка, где лежит этот скрипт (работает с любого диска/папки)
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "PG_BIN=%ROOT%\tools\pgsql\bin"
set "PG_DATA=%ROOT%\data\pgdata"
set "PG_PORT=5433"
set "PGPASSWORD=vokb_admin_2026"
set "DOTNET=%ROOT%\tools\dotnet\dotnet.exe"
set "APP_DLL=%ROOT%\app\VOneClick.Api.dll"

echo ============================================================
echo   Система «В один клик» — УЗ «ВОКБ»
echo   Папка установки: %ROOT%
echo ============================================================
echo.

if not exist "%DOTNET%" ( echo ОШИБКА: не найден %DOTNET% & pause & exit /b 1 )
if not exist "%PG_BIN%\pg_ctl.exe" ( echo ОШИБКА: не найден PostgreSQL в %PG_BIN% & pause & exit /b 1 )
if not exist "%APP_DLL%" ( echo ОШИБКА: не найдено приложение %APP_DLL%. Запустите build.bat & pause & exit /b 1 )

rem ---------- Первый запуск: создание базы данных ----------
if not exist "%PG_DATA%\PG_VERSION" (
    echo [0/3] Первый запуск: инициализация базы данных PostgreSQL...
    if not exist "%ROOT%\data" mkdir "%ROOT%\data"
    > "%ROOT%\data\pwfile.tmp" echo %PGPASSWORD%
    "%PG_BIN%\initdb.exe" -D "%PG_DATA%" -U postgres --pwfile="%ROOT%\data\pwfile.tmp" -E UTF8 --locale=C -A scram-sha-256 >"%ROOT%\data\initdb.log" 2>&1
    del "%ROOT%\data\pwfile.tmp" >nul 2>&1
    if not exist "%PG_DATA%\PG_VERSION" (
        echo ОШИБКА инициализации БД. Подробности: %ROOT%\data\initdb.log
        pause
        exit /b 1
    )
    >> "%PG_DATA%\postgresql.conf" echo port = %PG_PORT%
    >> "%PG_DATA%\postgresql.conf" echo listen_addresses = '127.0.0.1'
    set "FIRST_RUN=1"
)

echo [1/3] Проверка PostgreSQL 17 (порт %PG_PORT%)...
"%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" status >nul 2>&1
if errorlevel 1 (
    echo Запуск PostgreSQL...
    "%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" -l "%ROOT%\data\postgres.log" -w start >nul
    if errorlevel 1 (
        echo ОШИБКА: Не удалось запустить PostgreSQL. Проверьте %ROOT%\data\postgres.log
        pause
        exit /b 1
    )
) else (
    echo PostgreSQL уже запущен.
)

if defined FIRST_RUN (
    echo Создание базы vokb_oneclick...
    "%PG_BIN%\createdb.exe" -h 127.0.0.1 -p %PG_PORT% -U postgres -E UTF8 -T template0 vokb_oneclick
)

echo.
echo [2/3] Запуск веб-сервера на http://localhost:5050 ...
set "DOTNET_ROOT=%ROOT%\tools\dotnet"
set "ASPNETCORE_ENVIRONMENT=Production"
start "VOneClick Web Server (УЗ ВОКБ)" /D "%ROOT%\app" "%DOTNET%" "%APP_DLL%"

echo [3/3] Ожидание готовности сервера...
set /a TRIES=0
:waitloop
ping -n 3 127.0.0.1 >nul
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://127.0.0.1:5050/api/settings/public).StatusCode } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 goto ready
set /a TRIES+=1
if %TRIES% lss 30 goto waitloop
echo ВНИМАНИЕ: сервер не ответил за 60 секунд. Проверьте окно «VOneClick Web Server».
pause
exit /b 1

:ready
start "" "http://localhost:5050"
echo.
echo Готово! Система открыта в браузере: http://localhost:5050
echo Доступ с других компьютеров локальной сети: http://ИМЯ-ИЛИ-IP-ЭТОГО-ПК:5050
echo Для остановки используйте stop.bat
echo.
pause
