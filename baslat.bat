@echo off
cd /d "%~dp0"
set LOG=%~dp0baslat.log
echo [%date% %time%] basliyor > "%LOG%"
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop aciliyor... >> "%LOG%"
  if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" (start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe") else (start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe")
)
set /a N=0
:bekle
docker info >nul 2>&1
if not errorlevel 1 goto hazir
set /a N+=1
if %N% GEQ 90 (echo Docker 3 dakikada acilmadi >> "%LOG%" & goto son)
timeout /t 2 /nobreak >nul
goto bekle
:hazir
echo Docker hazir, compose basliyor >> "%LOG%"
docker compose up -d --build >> "%LOG%" 2>&1
echo COMPOSE_EXIT=%errorlevel% >> "%LOG%"
docker compose ps >> "%LOG%" 2>&1
:son
echo [%date% %time%] bitti >> "%LOG%"
