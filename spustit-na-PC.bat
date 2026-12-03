@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul && (py -3 server.py & goto :end)
where python >nul 2>nul && (python server.py & goto :end)
echo Python neni nainstalovany. Stahni ho z https://www.python.org/downloads/ (zaskrtni "Add to PATH").
:end
pause
