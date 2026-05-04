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
echo   TelecomHub - Installation (Windows)
echo   Project : %PROJECT_DIR%
echo   Backend : %BACKEND_DIR%
echo =======================================
echo.

:: -------------------------------
:: Verify folders
:: -------------------------------
if not exist "%BACKEND_DIR%" (
    echo [ERROR] backend folder not found: %BACKEND_DIR%
    goto :fail
)

if not exist "%FRONTEND_DIR%" (
    echo [ERROR] frontend folder not found: %FRONTEND_DIR%
    goto :fail
)

:: -------------------------------
:: Check Python
:: -------------------------------
where python >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python not found. Install Python 3.10+
    goto :fail
)

call python --version

:: -------------------------------
:: Check npm
:: -------------------------------
where npm >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm not found. Install Node.js 18+
    goto :fail
)

call npm --version

echo.
echo [OK] Dependency check passed
echo.

:: -------------------------------
:: Step 1 - Create venv
:: -------------------------------
echo [1/4] Creating virtual environment...
cd /d "%BACKEND_DIR%"

if not exist ".venv" (
    call python -m venv .venv
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Failed to create virtual environment
        goto :fail
    )
    echo      .venv created
) else (
    echo      .venv already exists
)

:: -------------------------------
:: Step 2 - Install Python deps
:: -------------------------------
echo.
echo [2/4] Installing Python dependencies...

call "%BACKEND_DIR%\.venv\Scripts\activate.bat"
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to activate virtual environment
    goto :fail
)

call python -m pip install --upgrade pip
if %ERRORLEVEL% NEQ 0 goto :fail

call pip install -r "%BACKEND_DIR%\requirements.txt"
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] pip install failed
    goto :fail
)

echo      Python packages installed

:: -------------------------------
:: Step 3 - Init DB
:: -------------------------------
echo.
echo [3/4] Initializing database...

call python app.py --init-db
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Database initialization failed
    goto :fail
)

echo      Database ready

call deactivate

:: -------------------------------
:: Step 4 - Frontend install
:: -------------------------------
echo.
echo [4/4] Installing frontend dependencies...

cd /d "%FRONTEND_DIR%"

call npm install
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm install failed
    goto :fail
)

echo      Frontend dependencies installed

:: -------------------------------
:: SUCCESS
:: -------------------------------
echo.
echo =======================================
echo   [OK] INSTALLATION COMPLETE
echo   Run: scripts\start.bat
echo =======================================
echo.
pause
exit /b 0

:: -------------------------------
:: FAIL HANDLER
:: -------------------------------
:fail
echo.
echo =======================================
echo   [FAILED] Installation stopped
echo =======================================
echo.
pause
exit /b 1