@echo off
setlocal
chcp 65001 >nul
title GifWizard AI Desktop
cls

echo ========================================
echo   GifWizard AI Desktop

echo ========================================
echo.
echo Please close any previous app window first.
echo.

where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python not found.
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

echo Checking build files...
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
echo Starting desktop app...
echo.
python app.py

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] App failed to start.
    pause
    exit /b 1
)
