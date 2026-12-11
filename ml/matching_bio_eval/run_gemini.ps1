param([switch]$Expanded, [switch]$WiderPool, [switch]$EvidenceFirst, [switch]$SharedInterestsFirst)

$ErrorActionPreference = 'Stop'
if ($Expanded -and $WiderPool) { throw 'Choose one benchmark suite.' }
if ($EvidenceFirst -and -not $WiderPool) { throw 'EvidenceFirst requires WiderPool.' }
$suite = if ($WiderPool) { 'inventory' } elseif ($Expanded) { 'expanded' } else { 'original' }
$baseDir = if ($suite -eq 'original') { $PSScriptRoot } else { Join-Path $PSScriptRoot $suite }
$base = Get-Content -Raw -LiteralPath (Join-Path $baseDir 'embedding-results.json') | ConvertFrom-Json
$secureKey = Read-Host 'Gemini API key (hidden)' -AsSecureString
if ($secureKey.Length -eq 0) { throw 'Enter the Gemini API key to run the benchmark.' }
$previousKey = $env:MATCHING_GEMINI_QA_KEY
$previousSuite = $env:MATCHING_BIO_EVAL_SUITE
try {
    $env:MATCHING_BIO_EVAL_SUITE = $suite
    $env:MATCHING_GEMINI_QA_KEY = [System.Net.NetworkCredential]::new('', $secureKey).Password
    $variantArgs = @()
    if ($EvidenceFirst) { $variantArgs += '--evidence-first' }
    if ($SharedInterestsFirst) { $variantArgs += '--shared-interests-first' }
    $reportText = & node (Join-Path $PSScriptRoot 'run_gemini.cjs') @variantArgs
    if ($LASTEXITCODE -ne 0) { throw 'Gemini benchmark did not complete. See the status above.' }
    $report = $reportText -join [Environment]::NewLine | ConvertFrom-Json
    $directory = Join-Path $PSScriptRoot '../../.local-run/matching-gemini'
    New-Item -Path $directory -ItemType Directory -Force | Out-Null
    $prefix = if ($suite -eq 'original') { 'report-' } else { "report-$suite-" }
    if ($EvidenceFirst) { $prefix = 'report-inventory-evidence-' }
    if ($SharedInterestsFirst) { $prefix += 'interests-first-' }
    $reportPath = Join-Path $directory ($prefix + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json')
    $reportText | Set-Content -Encoding utf8 -LiteralPath $reportPath
    foreach ($split in $base.splits.PSObject.Properties.Name) {
        [PSCustomObject]@{
            Split = $split
            Embedding_PrecisionAt5 = [Math]::Round($base.splits.$split.precision_at_5 * 100, 2)
            Gemini_PrecisionAt5 = [Math]::Round($report.splits.$split.precision_at_5 * 100, 2)
            Embedding_NDCGAt5 = [Math]::Round($base.splits.$split.ndcg_at_5, 3)
            Gemini_NDCGAt5 = [Math]::Round($report.splits.$split.ndcg_at_5, 3)
        }
    }
    $successful = @($report.calls | Where-Object status -eq 'llm')
    $times = @($successful.request_ms | Sort-Object)
    $p95 = $times[[Math]::Ceiling($times.Count * 0.95) - 1]
    $withinDemoBudget = @($successful | Where-Object request_ms -le 2500).Count
    Write-Host "Valid rankings: $($successful.Count)/$($report.calls.Count)"
    Write-Host "API p95: $p95 ms (excluding pacing). Within 2500 ms: $withinDemoBudget"
    Write-Host "Report file: $((Get-Item -LiteralPath $reportPath).FullName)"
    if ($EvidenceFirst) {
        $reference = Get-ChildItem -LiteralPath $directory -Filter 'report-inventory-*.json' |
            Where-Object Name -match '^report-inventory-\d{8}-\d{6}\.json$' |
            Sort-Object Name -Descending | Select-Object -First 1
        if ($reference) {
            Write-Host "Reference: $($reference.Name)"
            $comparisonText = & node (Join-Path $PSScriptRoot 'inventory/analyze.cjs') $reference.FullName $reportPath
            if ($LASTEXITCODE -ne 0) { throw 'Could not compare these reports. The new report has been saved.' }
            $scores = ($comparisonText -join [Environment]::NewLine | ConvertFrom-Json).comparison
            Write-Host "Relevant top-five slots: $($scores.hits)/$($scores.queries * 5). Improved / tied / worse queries: $($scores.improved) / $($scores.tied) / $($scores.worse)."
        }
    }
} finally {
    $env:MATCHING_GEMINI_QA_KEY = $previousKey
    $env:MATCHING_BIO_EVAL_SUITE = $previousSuite
    $secureKey.Dispose()
}
