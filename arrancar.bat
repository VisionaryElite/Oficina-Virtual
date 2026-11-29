@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo Falta Node.js.
  echo Instalalo desde https://nodejs.org ^(el boton LTS^) y vuelve a hacer doble clic en este archivo.
  echo.
  pause
  exit /b 1
)
if not exist .env copy /Y .env.example .env >nul
echo.
echo Preparando la oficina. La primera vez puede tardar unos minutos...
echo.
call npm install
if errorlevel 1 goto fail
call npx prisma db push
if errorlevel 1 goto fail
call npm run db:seed
if errorlevel 1 goto fail
start "" cmd /c "ping -n 7 127.0.0.1 >nul & start http://localhost:3000"
echo.
echo Cuando se abra el navegador, entra con:
echo   admin@visionaryelite.com
echo   Admin1234!
echo.
echo Para apagar la oficina, cierra esta ventana.
echo.
call npm run dev
goto end
:fail
echo.
echo Algo no salio bien. Copia el mensaje de arriba si necesitas ayuda.
pause
:end
