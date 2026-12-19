param(
    [string]$Filter = ''
)

$ErrorActionPreference = 'Stop'

$backendDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$repoRoot = (Resolve-Path (Join-Path $backendDir '..')).Path
$frontendDir = Join-Path $repoRoot 'frontend'
$duskDb = Join-Path $backendDir 'database\dusk.sqlite'
$envDuskPath = Join-Path $backendDir '.env.dusk.local'
$envDuskExample = Join-Path $backendDir '.env.dusk.example'
$backendUrl = 'http://127.0.0.1:8001'
$frontendUrl = 'http://127.0.0.1:5174'
$apiProc = $null
$webProc = $null
$exitCode = 1

function Stop-PortProcess {
    param([int[]]$Ports)

    foreach ($port in $Ports) {
        $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        foreach ($conn in $conns) {
            $ownerPid = $conn.OwningProcess
            if ($ownerPid -and $ownerPid -gt 0) {
                & taskkill /PID $ownerPid /T /F 2>$null | Out-Null
            }
        }
    }
}

function Wait-HttpReady {
    param(
        [string]$Url,
        [int]$TimeoutSeconds = 30
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
            if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) {
                return
            }
        } catch {
            if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
                return
            }
        }
        Start-Sleep -Milliseconds 300
    }
    throw "Timed out waiting for HTTP endpoint: $Url"
}

try {
    Stop-PortProcess -Ports @(8001, 5174, 9515)
    Get-Process -Name 'chromedriver-win' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

    Remove-Item (Join-Path $backendDir 'tests\Browser\screenshots\failure-*.png') -Force -ErrorAction SilentlyContinue
    Remove-Item (Join-Path $backendDir 'tests\Browser\console\*.log') -Force -ErrorAction SilentlyContinue

    if (-not (Test-Path $envDuskPath)) {
        Copy-Item $envDuskExample $envDuskPath
        $appKey = & php -r "echo 'base64:' . base64_encode(random_bytes(32));"
        (Get-Content $envDuskPath) -replace '^APP_KEY=.*$', "APP_KEY=$appKey" | Set-Content $envDuskPath
    }

    if (Test-Path $duskDb) {
        Remove-Item $duskDb -Force
    }
    New-Item -ItemType File -Path $duskDb -Force | Out-Null

    $env:APP_ENV = 'dusk'
    $env:APP_URL = $frontendUrl
    $env:DUSK_BASE_URL = $frontendUrl
    $env:DB_CONNECTION = 'sqlite'
    $env:DB_DATABASE = $duskDb
    $env:JWT_SECRET = 'dusk-e2e-local-secret-key-workbalance-2026'
    $env:VITE_API_PROXY_TARGET = $backendUrl

    Push-Location $backendDir
    & php -d extension=pdo_sqlite -d extension=sqlite3 artisan migrate:fresh --seed --force --env=dusk
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to migrate and seed dusk.sqlite"
    }
    Pop-Location

    $apiProc = Start-Process -FilePath 'php' `
        -ArgumentList @('-d', 'extension=pdo_sqlite', '-d', 'extension=sqlite3', '-S', '127.0.0.1:8001', '../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php') `
        -WorkingDirectory (Join-Path $backendDir 'public') `
        -WindowStyle Hidden `
        -PassThru

    $webProc = Start-Process -FilePath 'cmd.exe' `
        -ArgumentList @('/c', 'npx vite preview --host 127.0.0.1 --port 5174 --strictPort') `
        -WorkingDirectory $frontendDir `
        -WindowStyle Hidden `
        -PassThru

    Wait-HttpReady -Url "$backendUrl/api/v1/auth/me" -TimeoutSeconds 30
    Wait-HttpReady -Url "$frontendUrl/login" -TimeoutSeconds 30

    Push-Location $backendDir
    $phpunitArgs = @('-d', 'extension=pdo_sqlite', '-d', 'extension=sqlite3', 'vendor/phpunit/phpunit/phpunit', '-c', 'phpunit.dusk.xml')
    if ($Filter -ne '') {
        $phpunitArgs += @('--filter', $Filter)
    }

    & php @phpunitArgs
    $exitCode = $LASTEXITCODE
    Pop-Location
} finally {
    if ($apiProc -and -not $apiProc.HasExited) {
        & taskkill /PID $apiProc.Id /T /F 2>$null | Out-Null
    }
    if ($webProc -and -not $webProc.HasExited) {
        & taskkill /PID $webProc.Id /T /F 2>$null | Out-Null
    }
    Stop-PortProcess -Ports @(8001, 5174, 9515)
    Get-Process -Name 'chromedriver-win' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
}

exit $exitCode
