@echo off
rem Simulator dan pickup otonom sekaligus. Klik dua kali. Untuk drone asli: jalankan.bat di folder program pickup.
chcp 65001 >nul
cd /d "%~dp0"
title Simulator pilot dan pickup otonom
set "SIMULATOR_HTML=%~dp0SIMULATOR.html"
set "P="
rem Folder hasil "Extract All" Windows bersarang dua lapis, jadi dicari juga satu tingkat di atasnya
for %%a in (.. ..\..) do for %%d in (semi-otonom-drone safmc2027-pickup safmc2027-pickup-main safmc2027-pickup-main\safmc2027-pickup-main) do if not defined P if exist "%%a\%%d\mulai.py" set "P=%%a\%%d"
if not defined P (
  echo  Program pickup tidak ada di sebelah folder ini, jadi simulator dibuka tanpa pickup otonom.
  start "" "%SIMULATOR_HTML%"
  timeout /t 6 >nul
  exit /b
)
cd /d "%P%"
set "PY=.venv\Scripts\python"
if exist .venv\terpasang goto jalan
py -3.11 -c "import cv2, numpy" >nul 2>nul && set "PY=py -3.11" && goto jalan
call .\pasang.bat diam || (pause & exit /b 1)
:jalan
%PY% -X utf8 mulai.py simulator || pause
