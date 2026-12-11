param([switch]$Inventory, [switch]$Review, [switch]$Combined,
    [ValidateSet(1, 2)][int]$ReviewSet = 1, [ValidateSet(5, 7)][int]$CandidateCount = 5,
    [ValidateRange(1, 2147483647)][int]$Runs = 1, [switch]$RetryFailedBatch)
$ErrorActionPreference = 'Stop'
if (@($Inventory, $Review, $Combined).Where({ $_ }).Count -gt 1) { throw 'Choose only one of -Inventory, -Review and -Combined.' }
if (-not $Review -and $PSBoundParameters.ContainsKey('ReviewSet')) { throw 'Use -Review with -ReviewSet.' }
if (-not $Combined -and ($PSBoundParameters.ContainsKey('CandidateCount') -or
    $PSBoundParameters.ContainsKey('Runs') -or $RetryFailedBatch)) {
    throw 'Use -Combined with -CandidateCount, -Runs or -RetryFailedBatch.'
}
$directory = Join-Path $PSScriptRoot '../../../.local-run/matching-gemini'
if ($Combined -and -not (Test-Path -LiteralPath (Join-Path $directory 'combined-review-labels.json'))) {
    throw 'Complete the ratings for the combined study before running Gemini.'
}

function Invoke-CombinedStudy {
    $combinedArgs = @('--live', '--candidates', $CandidateCount)
    if ($RetryFailedBatch) { $combinedArgs += '--retry-failed-batch' }
    $prefix = if ($CandidateCount -eq 7) { 'combined-review-7-' } else { 'combined-review-' }
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $positions = $beforeHits = $hits = $queries = $beforeFallback = $fallback = $complete = 0
    $networkRetries = $networkRecoveries = 0
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    for ($run = 1; $run -le $Runs; $run++) {
        if ($run -gt 1) { Start-Sleep -Seconds 13 }
        if ($Runs -gt 1) { Write-Host "Run $run/$Runs" }
        $reportText = & node (Join-Path $PSScriptRoot 'combined.cjs') @combinedArgs
        if ($LASTEXITCODE -ne 0) { throw "Combined evaluation run $run did not complete." }
        $report = $reportText -join [Environment]::NewLine | ConvertFrom-Json
        $reportName = if ($Runs -gt 1 -or $RetryFailedBatch) {
            "$($prefix)stability-$stamp-run-$run.json"
        } else { "$prefix$stamp.json" }
        $reportPath = Join-Path $directory $reportName
        $reportText | Set-Content -Encoding utf8 -LiteralPath $reportPath

        $queryCount = $report.per_query.Count
        Write-Host "Gemini processed all $CandidateCount candidates in $($report.gemini_complete)/$queryCount queries."
        Write-Host "Partial Gemini results: $($report.gemini_applied - $report.gemini_complete). E5 fallback: $($report.gemini_e5_fallback)."
        $methods = @('tags', 'e5', 'combined')
        if ($RetryFailedBatch) { $methods += 'combined_first_attempt' }
        foreach ($method in $methods) {
            $result = $report.summary.$method
            Write-Host ('{0} top 5: {1}/{2} ({3:P2}); out-of-order pairs: {4}' -f $method, $result.hits, $report.positions, $result.precision_at_5, $result.inversions)
        }
        Write-Host "Report file: $reportPath"

        $positions += $report.positions
        $hits += $report.summary.combined.hits
        $queries += $queryCount
        $fallback += $report.gemini_e5_fallback
        $complete += $report.gemini_complete
        if ($RetryFailedBatch) {
            $beforeHits += $report.summary.combined_first_attempt.hits
            $beforeFallback += $report.gemini_first_attempt_e5_fallback
            $networkRetries += $report.gemini_network_retries
            $networkRecoveries += $report.gemini_network_recoveries
            Write-Host "Network retries recovered: $($report.gemini_network_recoveries)/$($report.gemini_network_retries)."
        }
    }
    if ($Runs -gt 1) {
        if ($RetryFailedBatch) {
            Write-Host ('First attempt overall: {0}/{1} ({2:P2}); E5 fallback: {3}/{4}' -f $beforeHits, $positions, ($beforeHits / $positions), $beforeFallback, $queries)
            Write-Host "Network retries recovered overall: $networkRecoveries/$networkRetries."
        }
        Write-Host ('Combined overall: {0}/{1} ({2:P2}); E5 fallback: {3}/{4}; full Gemini: {5}/{4}' -f $hits, $positions, ($hits / $positions), $fallback, $queries, $complete)
    }
}

$secureKey = Read-Host 'Gemini API key (hidden)' -AsSecureString
if ($secureKey.Length -eq 0) { throw 'Enter the Gemini API key.' }
$previousKey = $env:MATCHING_GEMINI_QA_KEY
$previousConsoleEncoding = [Console]::OutputEncoding
$previousOutputEncoding = $OutputEncoding
try {
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $env:MATCHING_GEMINI_QA_KEY = [System.Net.NetworkCredential]::new('', $secureKey).Password
    if ($Combined) {
        Invoke-CombinedStudy
        return
    }
    if ($Review) {
        $reportText = & node (Join-Path $PSScriptRoot 'review.cjs') $ReviewSet
    } elseif ($Inventory) {
        $reportText = & node (Join-Path $PSScriptRoot '../inventory/compareSharedInterests.cjs') --live
    } else {
        $reportText = & node (Join-Path $PSScriptRoot 'run.cjs')
    }
    if ($LASTEXITCODE -ne 0) { throw 'Normalization evaluation did not complete.' }
    $report = $reportText -join [Environment]::NewLine | ConvertFrom-Json
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    $prefix = if ($Review -and $ReviewSet -eq 2) { 'top5-review-v2-live-' } elseif ($Review) { 'top5-review-live-' } elseif ($Inventory) { 'inventory-shared-interests-' } else { 'normalization-' }
    $reportPath = Join-Path $directory ($prefix + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.json')
    $reportText | Set-Content -Encoding utf8 -LiteralPath $reportPath
    if ($Review) {
        Write-Host "Valid normalized bios: $($report.coverage.valid_profiles)/$($report.coverage.profiles)"
        foreach ($method in 'declared', 'normalized') {
            $total = $report.summary.$method
            Write-Host ('{0} overall top 5: {1}/{2} ({3:P2})' -f $method, $total.hits, $total.positions, $total.precision_at_5)
        }
        foreach ($query in $report.per_query) {
            Write-Host "Query: $($query.id); all bios normalized: $($query.all_bios_normalized)"
            foreach ($method in 'declared', 'normalized') {
                $result = $query.$method
                Write-Host "$method top 5: $($result.hits)/$($result.positions); order inversions: $($result.inversions); matching shared counts: $($result.matching_counts)/$($result.order.Count)"
                $result.order | Format-Table name, shared_interests, human_count -Wrap
            }
        }
        Write-Host "Report file: $reportPath"
        return
    }
    if ($Inventory) {
        Write-Host "Valid normalized bios: $($report.extraction.valid_profiles)/$($report.extraction.eligible_profiles)"
        foreach ($method in 'old', 'declared', 'normalized') {
            $result = $report.summary.$method
            Write-Host ('{0}: {1}/{2} top-five slots ({3:P2})' -f $method, $result.hits, $report.summary.slots, $result.precision_at_5)
        }
        Write-Host "Report file: $reportPath"
        return
    }
    Write-Host "Profiles with valid model output: $($report.summary.valid_profiles)/$($report.summary.profiles)"
    if ($report.summary.valid_profiles -gt 0) {
        Write-Host "Tag precision on valid model output: $($report.summary.tag_precision); Tag recall: $($report.summary.tag_recall)"
        Write-Host "Valid profiles with exactly expected tags: $($report.summary.exact_profiles)/$($report.summary.valid_profiles)"
    } else {
        Write-Host 'Quality metrics unavailable: no valid model output.'
    }
    if ($report.ranking_example) { $report.ranking_example | Format-Table id, shared_interests, bio -Wrap }
    Write-Host "Report file: $reportPath"
} finally {
    $env:MATCHING_GEMINI_QA_KEY = $previousKey
    [Console]::OutputEncoding = $previousConsoleEncoding
    $OutputEncoding = $previousOutputEncoding
    $secureKey.Dispose()
}
