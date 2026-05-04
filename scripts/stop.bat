@echo off
setlocal

echo.
echo =======================================
echo   Stopping TelecomHub servers...
echo =======================================
echo.

:: -------------------------------
:: Stop by window title
:: -------------------------------
taskkill /FI "WINDOWTITLE eq TelecomHub Backend" /F >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo   Backend  - stopped
) else (
    echo   Backend  - not running
)

taskkill /FI "WINDOWTITLE eq TelecomHub Frontend" /F >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo   Frontend - stopped
) else (
    echo   Frontend - not running
)

:: -------------------------------
:: Optional cleanup (safer mode)
:: -------------------------------
:: NOTE: This can kill unrelated apps if they use python/node
:: Keep only if you're sure this is a dev machine

taskkill /FI "IMAGENAME eq python.exe" /F >nul 2>&1
taskkill /FI "IMAGENAME eq node.exe" /F >nul 2>&1

echo.
echo =======================================
echo   Done.
echo =======================================
echo.
pause
endlocal