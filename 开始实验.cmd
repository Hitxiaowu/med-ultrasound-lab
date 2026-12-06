@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "PYTHONUTF8=1"
set "PYTHONPATH="
set "PYTHONHOME="
set "PIP_DISABLE_PIP_VERSION_CHECK=1"
set "VENV_PY=.venv\Scripts\python.exe"
if not exist "tools\check_setup.py" goto incomplete
if not exist "lessons\01_texture_svm\demo.py" goto incomplete
if not exist "requirements.txt" goto incomplete
if exist "%VENV_PY%" goto check
if exist ".venv" goto broken
echo [1/3] 正在创建独立环境，优先使用 Python 3.11。
py -3.11 -c "import venv" >nul 2>&1
if errorlevel 1 goto fallback
py -3.11 -m venv .venv
if errorlevel 1 goto broken
goto install

:fallback
python -c "import sys, venv; sys.exit(sys.version_info.major != 3)" >nul 2>&1
if errorlevel 1 goto no_python
python -m venv .venv
if errorlevel 1 goto broken
goto install

:check
echo [1/3] 正在检查已有环境。
"%VENV_PY%" -c "import sys; sys.exit(sys.prefix == sys.base_prefix)" >nul 2>&1
if errorlevel 1 goto broken
"%VENV_PY%" tools\check_setup.py >nul 2>&1
if not errorlevel 1 goto ready

:install
echo 正在联网安装基础依赖，请保留此窗口。网络中断后可以再次双击重试。
"%VENV_PY%" -m pip install -r requirements.txt
if errorlevel 1 goto install_error

:ready
echo [2/3] 检查基础依赖。
"%VENV_PY%" tools\check_setup.py
if errorlevel 1 goto install_error
echo [3/3] 正在生成 200 张合成图，比较两组特征。
"%VENV_PY%" lessons\01_texture_svm\demo.py
if errorlevel 1 goto experiment_error
if not exist "outputs\texture_svm.png" goto experiment_error
echo 完成！请核对 150 个训练样本和 50 个测试样本。结果图在 outputs\texture_svm.png。
if /i "%~1"=="--no-open" goto success
start "" "outputs\texture_svm.png"
:success
popd
if /i not "%~1"=="--no-open" pause
exit /b 0

:incomplete
echo 请先完整解压课程 ZIP，在包含 requirements.txt 的目录双击「开始实验」。
goto failed
:no_python
echo 找不到可用的 Python。请安装 64 位 Python 3.11 并勾选加入 PATH，再重新双击。
echo https://www.python.org/downloads/windows/
goto failed
:broken
echo 无法创建或使用已有环境。请确认目录可写，并将课程包解压到新的短目录，例如 C:\course。
goto failed
:install_error
echo 基础依赖安装或导入失败。请检查网络和 Python 版本，参照第 00 章排错表重试。
goto failed
:experiment_error
echo 运行实验失败，请查看上方报错并确认 outputs 文件夹可写。
:failed
popd
if /i not "%~1"=="--no-open" pause
exit /b 1
