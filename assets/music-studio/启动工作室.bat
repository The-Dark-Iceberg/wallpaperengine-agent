@echo off
chcp 65001 >nul
if "%STUDIO_PORT%"=="" set "STUDIO_PORT=18765"
title 音乐壁纸 HTML 工作室 (http://127.0.0.1:%STUDIO_PORT%)
cd /d "%~dp0"

set "PYTHON_EXE=%WALL_PYTHON%"
if "%PYTHON_EXE%"=="" set "PYTHON_EXE=python"

where "%PYTHON_EXE%" >nul 2>&1
if errorlevel 1 (
  where py >nul 2>&1
  if not errorlevel 1 (
    set "PYTHON_EXE=py -3"
  ) else (
    echo [错误] 未找到 Python 3，请先安装 Python 3.10+ 或设置 WALL_PYTHON 环境变量。
    pause
    exit /b 1
  )
)

echo 正在启动 音乐壁纸 HTML 工作室 ...
echo 若首次运行提示缺少 starlette/uvicorn，请先执行: pip install -r requirements.txt
echo 启动完成后将自动打开浏览器 (关闭此窗口即停止服务)
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:%STUDIO_PORT%"
%PYTHON_EXE% server.py
pause
