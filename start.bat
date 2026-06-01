@echo off
setlocal
chcp 65001 >nul
title GifWizard AI

echo ========================================
echo   GifWizard AI
echo ========================================
echo.

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python not found. Please install Python 3.8+.
    pause
    exit /b 1
)

python -c "import webview" >nul 2>nul
if %errorlevel% neq 0 (
    echo Installing pywebview...
    pip install pywebview
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to install pywebview.
        pause
        exit /b 1
    )
)

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js not found.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo Installing frontend dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

if not exist "dist\index.html" (
    echo Building frontend...
    call npm run build
    if %errorlevel% neq 0 (
        echo [ERROR] Build failed.
        pause
        exit /b 1
    )
)

echo.
echo Starting app...
echo.
python app.py

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] App failed to start.
    pause
    exit /b 1
)
