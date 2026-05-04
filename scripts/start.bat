@echo off
setlocal

:: Resolve project root
set "SCRIPTS_DIR=%~dp0"
if "%SCRIPTS_DIR:~-1%"=="\" set "SCRIPTS_DIR=%SCRIPTS_DIR:~0,-1%"

for %%I in ("%SCRIPTS_DIR%\..") do set "PROJECT_DIR=%%~fI"

set "BACKEND_DIR=%PROJECT_DIR%\backend"
set "FRONTEND_DIR=%PROJECT_DIR%\frontend"

echo.
echo =======================================
echo   TelecomHub - Starting
echo =======================================
echo   Backend  : %BACKEND_DIR%
echo   Frontend : %FRONTEND_DIR%
echo =======================================
echo.

:: -------------------------------
:: Validate backend
:: -------------------------------
if not exist "%BACKEND_DIR%\app.py" (
    echo [ERROR] Backend NOT found or missing app.py
    echo Path: %BACKEND_DIR%
    pause
    exit /b 1
)

:: -------------------------------
:: Validate frontend
:: -------------------------------
if not exist "%FRONTEND_DIR%\package.json" (
    echo [ERROR] Frontend NOT found or missing package.json
    echo Path: %FRONTEND_DIR%
    pause
    exit /b 1
)

:: -------------------------------
:: Create temp runner for backend
:: -------------------------------
set "BACK_RUN=%TEMP%\telecom_backend_run.bat"

(
echo cd /d "%BACKEND_DIR%"
echo call .venv\Scripts\activate.bat
echo python app.py
) > "%BACK_RUN%"

:: -------------------------------
:: Create temp runner for frontend
:: -------------------------------
set "FRONT_RUN=%TEMP%\telecom_frontend_run.bat"

(
echo cd /d "%FRONTEND_DIR%"
echo npm start
) > "%FRONT_RUN%"

:: -------------------------------
:: Start backend
:: -------------------------------
echo Starting backend...
start "TelecomHub Backend" cmd /k "%BACK_RUN%"

:: -------------------------------
:: Wait
:: -------------------------------
timeout /t 6 /nobreak >nul

:: -------------------------------
:: Start frontend
:: -------------------------------
:: check backend is actually alive
:: powershell -Command "try { Invoke-WebRequest http://localhost:5000 -UseBasicParsing | Out-Null; exit 0 } catch { exit 1 }"
:: powershell -Command "for ($i=0; $i -lt 10; $i++) { try { Invoke-WebRequest http://localhost:5000 -UseBasicParsing | Out-Null; exit 0 } catch { Start-Sleep -Seconds 1 } } exit 1"
powershell -Command "try { Invoke-WebRequest http://localhost:5000/health -UseBasicParsing | Out-Null; exit 0 } catch { exit 1 }"


if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Backend not running on port 5000
    echo Frontend will NOT start
    pause
    exit /b 1
)

echo Starting frontend...
start "Telecom Hub Frontend" cmd /k "%FRONT_RUN%"

echo.
echo =======================================
echo   Backend  : http://localhost:5000
echo   Frontend : http://localhost:3000
echo =======================================
echo.

pause
endlocal