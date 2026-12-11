@echo off
setlocal
cd /d "%~dp0"

set "PY_EXE=C:\Users\USER\Desktop\PDD NEW\signvision-ai\.venv\Scripts\python.exe"
if not exist "%PY_EXE%" (
    echo [ERROR] Python 3.12 ML venv not found at %PY_EXE%
    pause
    exit /b 1
)

echo Starting SignVision AI Python Inference Service on 127.0.0.1:8000...
start "SignVision-Inference" "%PY_EXE%" backend\ai_service.py --serve --host 127.0.0.1 --port 8000

echo Waiting for inference service...
timeout /t 3 /nobreak >nul

echo Starting SignVision AI Express Backend on 0.0.0.0:5000...
node backend\server.js
