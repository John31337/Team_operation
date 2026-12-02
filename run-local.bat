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
if not defined PORT set "PORT=8787"
if not defined ZOO_TLS_CERT if not defined ZOO_TLS_KEY if exist "data\https\server-cert.pem" if exist "data\https\server-key.pem" (
  set "ZOO_TLS_CERT=%CD%\data\https\server-cert.pem"
  set "ZOO_TLS_KEY=%CD%\data\https\server-key.pem"
)
set "ZOO_LOCAL_SCHEME=http"
if defined ZOO_TLS_CERT if defined ZOO_TLS_KEY set "ZOO_LOCAL_SCHEME=https"
set "ZOO_LOCAL_URL=%ZOO_LOCAL_SCHEME%://127.0.0.1:%PORT%/"
start "ZOO TEAM Local Server" cmd /d /k "cd /d ""%CD%"" && npm start"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$u=$env:ZOO_LOCAL_URL; for($i=0;$i -lt 45;$i++){try{$r=Invoke-WebRequest -Uri $u -TimeoutSec 1; if($r.StatusCode -eq 200){Start-Process $u; exit 0}}catch{}; Start-Sleep -Seconds 1}; Write-Host ('Could not verify ' + $u + ' Check the server window and, for HTTPS, trust the local root certificate.')"
echo.
echo The local server runs in its own command window. Close that window to stop it.
echo On another computer connected to the same LAN, use this address:
powershell -NoProfile -Command "$ip = $null; if ($env:ZOO_LOCAL_SCHEME -eq 'https' -and (Test-Path 'data/https/lan-address.txt')) { $ip = (Get-Content 'data/https/lan-address.txt' -TotalCount 1).Trim() }; if (-not $ip) { $ip = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceOperationalStatus -eq 'Up' -and $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress }; if ($ip) { Write-Host ('{0}://{1}:{2}/' -f $env:ZOO_LOCAL_SCHEME, $ip, $env:PORT) }"
if "%ZOO_LOCAL_SCHEME%"=="https" if exist "data\https\team-local-ca.cer" echo On each client, import data\https\team-local-ca.cer into Trusted Root Certification Authorities.
echo SQLite database: data\zoo-team.sqlite
pause
