@echo off
setlocal

:: Resolve project paths
set "SCRIPTS_DIR=%~dp0"
if "%SCRIPTS_DIR:~-1%"=="\" set "SCRIPTS_DIR=%SCRIPTS_DIR:~0,-1%"
for %%I in ("%SCRIPTS_DIR%\..") do set "PROJECT_DIR=%%~fI"

set "BACKEND_DIR=%PROJECT_DIR%\backend"
set "FRONTEND_DIR=%PROJECT_DIR%\frontend"

echo.
echo =======================================
echo   TelecomHub - UNINSTALL
echo   Project : %PROJECT_DIR%
echo =======================================
echo.

echo WARNING: This will remove:
echo   - Python virtual environment (.venv)
echo   - Node modules (node_modules)
echo   - Cache files (__pycache__, dist, build)
echo.

pause

:: -------------------------------
:: Remove Python venv
:: -------------------------------
echo.
echo Removing Python virtual environment...

if exist "%BACKEND_DIR%\.venv" (
    rmdir /s /q "%BACKEND_DIR%\.venv"
    echo   .venv removed
) else (
    echo   .venv not found
)

:: -------------------------------
:: Remove Python cache
:: -------------------------------
echo.
echo Cleaning Python cache...

for /d /r "%BACKEND_DIR%" %%i in (__pycache__) do (
    if exist "%%i" rmdir /s /q "%%i"
)

del /s /q "%BACKEND_DIR%\*.pyc" >nul 2>&1

echo   Python cache cleaned

:: -------------------------------
:: Remove frontend node_modules
:: -------------------------------
echo.
echo Removing frontend dependencies...

if exist "%FRONTEND_DIR%\node_modules" (
    rmdir /s /q "%FRONTEND_DIR%\node_modules"
    echo   node_modules removed
) else (
    echo   node_modules not found
)

:: -------------------------------
:: Remove frontend build artifacts
:: -------------------------------
if exist "%FRONTEND_DIR%\dist" rmdir /s /q "%FRONTEND_DIR%\dist"
if exist "%FRONTEND_DIR%\build" rmdir /s /q "%FRONTEND_DIR%\build"

echo   Build artifacts cleaned

:: -------------------------------
:: Optional npm cache clean
:: -------------------------------
echo.
echo Cleaning npm cache (optional)...

call npm cache clean --force >nul 2>&1

:: -------------------------------
:: DONE
:: -------------------------------
echo.
echo =======================================
echo   [OK] UNINSTALL COMPLETE
echo =======================================
echo.
pause
exit /b 0