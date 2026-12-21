@echo off
chcp 65001 >nul
setlocal
rem Пересборка из исходников (нужна только при изменении кода). Требуется интернет
rem при первом запуске для загрузки пакетов npm и NuGet.
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "PATH=%ROOT%\tools\node;%ROOT%\tools\dotnet;%PATH%"
set "NUGET_PACKAGES=%ROOT%\tools\nuget-cache"
set "DOTNET_CLI_HOME=%ROOT%\tools\dotnet-home"
set "DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1"
set "npm_config_cache=%ROOT%\tools\npm-cache"

if not exist "%ROOT%\tools\node\npm.cmd" ( echo ОШИБКА: не найден Node.js в %ROOT%\tools\node & pause & exit /b 1 )

echo [1/3] Установка зависимостей фронтенда (npm ci)...
pushd "%ROOT%\src\frontend"
if not exist node_modules (
    call "%ROOT%\tools\node\npm.cmd" ci
    if errorlevel 1 ( popd & echo ОШИБКА установки npm-пакетов! & pause & exit /b 1 )
)

echo [2/3] Сборка фронтенда (React + TypeScript)...
call "%ROOT%\tools\node\npm.cmd" run build
if errorlevel 1 ( popd & echo ОШИБКА сборки фронтенда! & pause & exit /b 1 )
popd

echo.
echo [3/3] Публикация бэкенда (C# .NET 10 ASP.NET Core)...
echo Если веб-сервер запущен — сначала выполните stop.bat
"%ROOT%\tools\dotnet\dotnet.exe" publish "%ROOT%\src\backend\VOneClick.Api.csproj" -c Release -o "%ROOT%\app"
if errorlevel 1 ( echo ОШИБКА сборки бэкенда! & pause & exit /b 1 )

echo.
echo Сборка успешно завершена в %ROOT%\app
pause
