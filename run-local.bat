@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. Install it from https://nodejs.org/ and restart this file.
  pause
  exit /b 1
)
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||(major===22&&minor>=13)?0:1)"
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. Install it from https://nodejs.org/ and restart this file.
  pause
  exit /b 1
)
if not exist node_modules\ws\package.json (
  echo Installing dependencies. An internet connection is needed to install missing packages.
  call npm ci
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)
if not exist client\dist\index.html (
  echo Building the React frontend for the first start.
  call npm run build
  if errorlevel 1 (
    echo Build failed.
    pause
    exit /b 1
  )
)
start "ZOO TEAM Local Server" cmd /d /k "cd /d ""%CD%"" && npm start"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$u='http://127.0.0.1:8787/'; for($i=0;$i -lt 45;$i++){try{$r=Invoke-WebRequest -Uri $u -TimeoutSec 1; if($r.StatusCode -eq 200){Start-Process $u; exit 0}}catch{}; Start-Sleep -Seconds 1}; Write-Host 'The local server did not start. Check its window for an error.'"
echo.
echo The local server runs in its own command window. Close that window to stop it.
echo On another computer connected to the same LAN, open this PC's LAN address on port 8787:
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ip=Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceOperationalStatus -eq 'Up' -and $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress; if($ip){Write-Host ('http://'+$ip+':8787')}else{Write-Host 'Could not detect this PC''s LAN address.'}"
echo SQLite database: data\zoo-team.sqlite
pause
