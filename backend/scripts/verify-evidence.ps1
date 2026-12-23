param(
    [switch]$SkipDusk,
    [string]$DuskFilter = ''
)

$ErrorActionPreference = 'Stop'

$backendDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$repoRoot = (Resolve-Path (Join-Path $backendDir '..')).Path
$frontendDir = Join-Path $repoRoot 'frontend'
$results = @()

function Record-Gate {
    param(
        [string]$Gate,
        [string]$Status,
        [string]$Evidence
    )
    $script:results += [pscustomobject]@{
        Gate     = $Gate
        Status   = $Status
        Evidence = $Evidence
    }
}

Write-Host '=== WorkBalance Evidence-Based Verification ===' -ForegroundColor Cyan

# Gate 1: Laravel Pint + Frontend DESIGN.md Hygiene
Push-Location $backendDir
$pintOutput = (& php vendor/bin/pint --test --format=txt) -join "`n"
$pintExit = $LASTEXITCODE
Pop-Location
if ($pintExit -ne 0) {
    Record-Gate 'Gate 1a: Laravel Pint' 'FAIL' $pintOutput
    throw "Gate 1a failed: Laravel Pint reported style issues.`n$pintOutput"
}
Record-Gate 'Gate 1a: Laravel Pint' 'PASS' 'passed (0 style issues)'

$emDashCount = 0
$rawTailwindCount = 0
$consoleLogCount = 0
Get-ChildItem (Join-Path $frontendDir 'src') -Recurse -Include *.js,*.jsx | ForEach-Object {
    $text = Get-Content $_.FullName -Raw
    $emDashCount += ([regex]::Matches($text, [char]0x2014)).Count
    $rawTailwindCount += ([regex]::Matches($text, '\b(bg|text|border)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b')).Count
    $consoleLogCount += ([regex]::Matches($text, '\bconsole\.log\(')).Count
}
if ($emDashCount -gt 0 -or $rawTailwindCount -gt 0 -or $consoleLogCount -gt 0) {
    Record-Gate 'Gate 1b: Frontend Hygiene' 'FAIL' "emdash=$emDashCount rawTailwind=$rawTailwindCount consoleLog=$consoleLogCount"
    throw "Gate 1b failed: frontend hygiene violation."
}
Record-Gate 'Gate 1b: Frontend Hygiene' 'PASS' '0 emdash, 0 raw Tailwind colors, 0 console.log'

# Gate 2: Code Smell Explorer Thresholds
$buildScript = Join-Path $repoRoot 'code-smell-explorer\analyzer\build.py'
if (Test-Path $buildScript) {
    & python $buildScript | Out-Null
    $dataJs = Get-Content (Join-Path $repoRoot 'code-smell-explorer\data.js') -Raw
    $analysis = ($dataJs -replace '^[^=]+=\s*', '').TrimEnd().TrimEnd(';') | ConvertFrom-Json
    $p1 = @($analysis.findings | Where-Object { $_.priority -eq 1 }).Count
    $p2NonModel = @($analysis.findings | Where-Object { $_.priority -eq 2 -and $_.class -notlike 'App\Models\*' }).Count
    $p3LongMethod = @($analysis.findings | Where-Object { $_.priority -eq 3 -and $_.smell -eq 'long-method' }).Count
    $p3Total = @($analysis.findings | Where-Object { $_.priority -eq 3 }).Count

    if ($p1 -gt 0 -or $p2NonModel -gt 0 -or $p3LongMethod -gt 0) {
        Record-Gate 'Gate 2: Code Smell Explorer' 'FAIL' "P1=$p1 nonModelP2=$p2NonModel P3LongMethod=$p3LongMethod P3=$p3Total"
        throw "Gate 2 failed: Code Smell Explorer regression detected."
    }
    Record-Gate 'Gate 2: Code Smell Explorer' 'PASS' "P1=0, non-Model P2=0, P3 long-method=0, P3=$p3Total"
} else {
    Record-Gate 'Gate 2: Code Smell Explorer' 'SKIP' 'analyzer not present'
}

# Gate 3: Backend PHPUnit Empirical Suite
Push-Location $backendDir
$phpunitOutput = (& php -d extension=pdo_sqlite -d extension=sqlite3 vendor/bin/phpunit) -join "`n"
$phpunitExit = $LASTEXITCODE
Pop-Location
if ($phpunitExit -ne 0) {
    Record-Gate 'Gate 3: PHPUnit Suite' 'FAIL' $phpunitOutput
    throw "Gate 3 failed: PHPUnit suite failed.`n$phpunitOutput"
}
Record-Gate 'Gate 3: PHPUnit Suite' 'PASS' $phpunitOutput.Trim()

# Gate 4: Frontend Vite Production Build
Push-Location $frontendDir
$viteOutput = (& npm run build 2>&1) -join "`n"
$viteExit = $LASTEXITCODE
Pop-Location
if ($viteExit -ne 0) {
    Record-Gate 'Gate 4: Frontend Vite Build' 'FAIL' 'build failed'
    throw "Gate 4 failed: Vite build failed.`n$viteOutput"
}
$builtLine = ($viteOutput -split "`n" | Where-Object { $_ -match 'built in' } | Select-Object -Last 1).Trim()
Record-Gate 'Gate 4: Frontend Vite Build' 'PASS' $builtLine

# Gate 5: Laravel Dusk Behavioral E2E Suite
if (-not $SkipDusk) {
    Push-Location $backendDir
    $duskArgs = @('artisan', 'dusk')
    if ($DuskFilter -ne '') {
        $duskArgs += @('--filter', $DuskFilter)
    }
    $duskOutput = (& php @duskArgs) -join "`n"
    $duskExit = $LASTEXITCODE
    Pop-Location
    if ($duskExit -ne 0) {
        Record-Gate 'Gate 5: Laravel Dusk E2E' 'FAIL' $duskOutput
        throw "Gate 5 failed: Laravel Dusk E2E failed.`n$duskOutput"
    }
    $duskSummary = ($duskOutput -split "`n" | Where-Object { $_ -match '"tool":"phpunit"' } | Select-Object -Last 1).Trim()
    Record-Gate 'Gate 5: Laravel Dusk E2E' 'PASS' $duskSummary

    $envText = Get-Content (Join-Path $backendDir '.env') -Raw
    $hasBackup = Test-Path (Join-Path $backendDir '.env.backup')
    if ($envText -notmatch '(?m)^DB_CONNECTION=mysql' -or $hasBackup) {
        Record-Gate 'Gate 5b: .env Safety' 'FAIL' "hasBackup=$hasBackup"
        throw 'Gate 5b failed: backend/.env was not restored cleanly.'
    }
    Record-Gate 'Gate 5b: .env Safety' 'PASS' 'DB_CONNECTION=mysql restored, no .env.backup'
} else {
    Record-Gate 'Gate 5: Laravel Dusk E2E' 'SKIP' 'SkipDusk flag set'
}

Write-Host ''
$results | Format-Table -AutoSize -Wrap
