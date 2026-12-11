param([switch]$Live, [switch]$Measure, [ValidateRange(1,30)][int]$Samples = 1, [switch]$Precompute, [switch]$Interests)

$ErrorActionPreference = 'Stop'
if ($Measure -and !$Live) { throw 'Use -Live -Measure to time one real Gemini ranking request.' }
if ($Samples -gt 1 -and !$Measure) { throw 'Use -Live -Measure with -Samples to time multiple ranking requests.' }
if ($Precompute -and $Measure) { throw 'Use -Precompute separately from -Measure.' }
if ($Interests -and ($Live -or $Measure -or $Precompute -or $Samples -ne 1)) { throw 'Use -Interests by itself.' }
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$work = Join-Path $root '.local-run/matching-embedding'
$reportDir = Join-Path $root '.local-run/matching-gemini'
$pgCtl = 'C:/Program Files/PostgreSQL/18/bin/pg_ctl.exe'
$pgData = Join-Path $work 'pgdata'
$model = Join-Path $work 'model/e5-int8.onnx'
$dependencyPath = Join-Path $work 'deps'
$scriptPath = Join-Path $PSScriptRoot 'embedding_service.py'
$venv = Join-Path $root 'ml/.venv/Scripts/python.exe'
$postgresLocation = Join-Path $pgData 'PG_VERSION'
foreach ($required in @($pgCtl, $postgresLocation)) {
    if (!(Test-Path -LiteralPath $required)) { throw "Missing local QA prerequisite: $required" }
}
if (!$Interests) {
    foreach ($required in @($model, $dependencyPath, $venv)) {
        if (!(Test-Path -LiteralPath $required)) { throw "Missing local QA prerequisite: $required" }
    }
    $modelHash = (Get-FileHash -LiteralPath $model).Hash
    if ($modelHash -ne 'dd476dd0c2514e9b9be83aeb3853fac0763e0bdf4a71645407587d77c48a2d88') {
        throw 'The E5 local model checksum did not match.'
    }
}

$settings = @{
    PYTHONPATH = $dependencyPath
    NODE_ENV = 'test'
    DB_NAME = 'gan_matching_m01_test'
    DB_HOST = '127.0.0.1'
    DB_PORT = '55482'
    ACCOUNT_DB_USER = 'postgres'
    ACCOUNT_DB_PASS = 'local-fixture-only'
    JWT_ACCESS_SECRET = 'local-gemini-http-qa-fixture-secret'
    MATCHING_BIO_QA_PORT = if ($Interests) { '0' } else { '8765' }
    MATCHING_GEMINI_LIVE_QA = if ($Live) { '1' } else { '0' }
    MATCHING_GEMINI_MEASURE_QA = if ($Measure) { '1' } else { '0' }
    MATCHING_GEMINI_QA_SAMPLES = [string]$Samples
    MATCHING_GEMINI_PRECOMPUTE_TEST = if ($Precompute) { '1' } else { '0' }
    MATCHING_BIO_INTERESTS_HTTP_TEST = if ($Interests) { '1' } else { '0' }
    MATCHING_BIO_INTEREST_NORMALIZATION_QA = '0'
    MATCHING_BIO_LOCAL_RANKING_QA = '0'
    MATCHING_BIO_QA_VIEWER = $null
    MATCHING_BIO_GEMINI_PRECOMPUTE_QA = '0'
    MATCHING_GEMINI_QA_KEY = $null
}
$previous = @{}
foreach ($name in $settings.Keys) { $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
$secureKey = $null
$startedDb = $false
$embedding = $null
$inServerFolder = $false
try {
    if ($Live) {
        $secureKey = Read-Host 'Gemini API key (hidden)' -AsSecureString
        if ($secureKey.Length -eq 0) { throw 'Enter the key to run the live QA request.' }
    }
    foreach ($name in $settings.Keys) {
        [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
    }
    New-Item -ItemType Directory -Path $reportDir -Force | Out-Null
    if (!$Interests) {
        $python = & $venv -c 'import sys; print(sys._base_executable)'
        if ($LASTEXITCODE -ne 0) { throw 'Python runtime unavailable.' }
        $embeddingError = Join-Path $reportDir 'app-qa-embedding-error.log'
        $embedding = Start-Process -FilePath $python -ArgumentList @(
            '-B', ('"' + $scriptPath + '"'), '--model-file', ('"' + $model + '"')
        ) -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $reportDir 'app-qa-embedding.log') -RedirectStandardError $embeddingError

        $deadline = (Get-Date).AddSeconds(30)
        $healthy = $false
        do {
            $embedding.Refresh()
            if ($embedding.HasExited) { throw (Get-Content -Raw -LiteralPath $embeddingError) }
            try {
                $healthy = (Invoke-RestMethod -Uri 'http://127.0.0.1:8765/health' -TimeoutSec 1).status -eq 'ok'
            } catch { Start-Sleep -Milliseconds 250 }
        } until ($healthy -or (Get-Date) -gt $deadline)
        if (!$healthy) { throw 'Embedding loopback service did not start.' }
    }

    & $pgCtl -D $pgData -l (Join-Path $reportDir 'app-qa-postgres.log') -o '-h 127.0.0.1 -p 55482' -w start
    if ($LASTEXITCODE -ne 0) { throw 'QA PostgreSQL did not start.' }
    $startedDb = $true
    Push-Location -LiteralPath (Join-Path $root 'server')
    $inServerFolder = $true
    $logPrefix = if ($Interests) { 'interests-app-qa-' } else { 'app-qa-' }
    $run = Join-Path $reportDir ($logPrefix + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
    if ($Live) { $env:MATCHING_GEMINI_QA_KEY = [System.Net.NetworkCredential]::new('', $secureKey).Password }
    node tests/fixtures/matchingBioGeminiHttpQA.cjs | Tee-Object -FilePath $run
    $qaExitCode = $LASTEXITCODE
    Write-Host "QA report: $run"
    if ($qaExitCode -ne 0) { throw 'Discover HTTP QA did not complete successfully. See the output above.' }
} finally {
    if ($inServerFolder) { Pop-Location }
    if ($startedDb) { & $pgCtl -D $pgData -m fast -w stop }
    if ($embedding) {
        $embedding.Refresh()
        if (!$embedding.HasExited) { Stop-Process -Id $embedding.Id }
    }
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
    if ($secureKey) { $secureKey.Dispose() }
}
