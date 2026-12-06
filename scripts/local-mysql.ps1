param(
  [ValidateSet("start", "stop", "status", "init")]
  [string]$Action = "start"
)

$ErrorActionPreference = "Stop"

$MysqlBaseDir = "C:/Program Files/MySQL/MySQL Server 8.0"
$Mysqld = Join-Path $MysqlBaseDir "bin/mysqld.exe"
$MysqlCli = (Get-Command mysql -ErrorAction SilentlyContinue).Source

$RepoRoot = Split-Path -Parent $PSScriptRoot
$DataRoot = (Join-Path $RepoRoot ".local-mysql") -replace "\\", "/"
$DataDir = "$DataRoot/data"
$LogFile = "$DataRoot/mysql.err.log"
$PidFile = "$DataRoot/mysql.pid"
$MyIni = "$DataRoot/my.ini"
$InitSql = "$DataRoot/init.sql"
$Port = 3307

if (-not (Test-Path $Mysqld)) {
  Write-Error "MySQL 8.0 binary not found at $Mysqld. Use Docker Compose instead (docker compose up -d)."
}

function Write-LocalMysqlConfig {
  if (-not (Test-Path $DataRoot)) {
    New-Item -ItemType Directory -Path $DataRoot | Out-Null
  }

  $iniContent = @"
[mysqld]
basedir="$MysqlBaseDir"
datadir="$DataDir"
port=$Port
bind-address=127.0.0.1
character-set-server=utf8mb4
collation-server=utf8mb4_unicode_ci
log-error="$LogFile"
pid-file="$PidFile"
"@
  Set-Content -Path $MyIni -Value $iniContent -Encoding ASCII

  $initContent = @"
CREATE DATABASE IF NOT EXISTS swaadsetu CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS swaadsetu_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'swaadsetu'@'localhost' IDENTIFIED WITH mysql_native_password BY 'swaadsetu_dev_pass';
CREATE USER IF NOT EXISTS 'swaadsetu'@'127.0.0.1' IDENTIFIED WITH mysql_native_password BY 'swaadsetu_dev_pass';
GRANT ALL PRIVILEGES ON *.* TO 'swaadsetu'@'localhost' WITH GRANT OPTION;
GRANT ALL PRIVILEGES ON *.* TO 'swaadsetu'@'127.0.0.1' WITH GRANT OPTION;
FLUSH PRIVILEGES;
"@
  Set-Content -Path $InitSql -Value $initContent -Encoding ASCII
}

function Initialize-LocalMysql {
  Write-LocalMysqlConfig
  if (-not (Test-Path $DataDir)) {
    Write-Host "Initializing isolated MySQL 8.0 data directory at $DataDir..."
    & $Mysqld --defaults-file="$MyIni" --initialize-insecure
    if ($LASTEXITCODE -ne 0) {
      throw "mysqld --initialize-insecure failed with exit code $LASTEXITCODE"
    }
  }
}

function Get-LocalMysqlRunning {
  $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  return $null -ne $conn
}

if ($Action -eq "init") {
  Initialize-LocalMysql
  exit 0
}

if ($Action -eq "status") {
  if (Get-LocalMysqlRunning) {
    Write-Host "Local MySQL 8.0 is RUNNING on port $Port"
  } else {
    Write-Host "Local MySQL 8.0 is STOPPED (port $Port)"
  }
  exit 0
}

if ($Action -eq "stop") {
  if (Test-Path $PidFile) {
    $procId = Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($procId) {
      Stop-Process -Id ([int]$procId) -ErrorAction SilentlyContinue
      Start-Sleep -Seconds 2
      Write-Host "Stopped local MySQL 8.0 (PID $procId)."
    }
  } else {
    Write-Host "Local MySQL 8.0 PID file not found."
  }
  exit 0
}

if ($Action -eq "start") {
  Initialize-LocalMysql
  if (-not (Get-LocalMysqlRunning)) {
    Write-Host "Starting isolated MySQL 8.0 on 127.0.0.1:$Port..."
    Start-Process -FilePath $Mysqld -ArgumentList @("--defaults-file=`"$MyIni`"", "--init-file=`"$InitSql`"") -WindowStyle Hidden
    $attempts = 0
    while (-not (Get-LocalMysqlRunning) -and $attempts -lt 30) {
      Start-Sleep -Milliseconds 500
      $attempts++
    }
    if (-not (Get-LocalMysqlRunning)) {
      if (Test-Path $LogFile) { Get-Content $LogFile -Tail 40 }
      throw "MySQL 8.0 failed to start on port $Port."
    }
  } elseif ($MysqlCli) {
    Get-Content $InitSql -Raw | & $MysqlCli --protocol=TCP --host=127.0.0.1 --port=$Port -u root
  }

  Write-Host "Local MySQL 8.0 ready on 127.0.0.1:$Port (database: swaadsetu)"
}
