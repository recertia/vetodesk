# Copies the built Vetodesk DLLs into the WealthLab 8 installation folder.
# Close WealthLab first. The script used to stop on the first locked file,
# so Vetodesk.Indicators.dll never got copied.

$ErrorActionPreference = "Continue"

$wealthLabPath = "C:\Program Files\Quantacula, LLC\WealthLab 8"
$solutionRoot = $PSScriptRoot

$dlls = @(
    "Vetodesk.Core",
    "Vetodesk.Indicators",
    "Vetodesk.Strategy"
)

Write-Host "Target: $wealthLabPath"
Write-Host "Close WealthLab before running this."
Write-Host ""

$failed = 0
foreach ($name in $dlls) {
    $source = Join-Path $solutionRoot "$name\bin\Release\net8.0\$name.dll"
    $dest = Join-Path $wealthLabPath "$name.dll"
    if (-not (Test-Path $source)) {
        Write-Warning "Missing build output: $source"
        $failed++
        continue
    }
    try {
        Copy-Item -Path $source -Destination $dest -Force -ErrorAction Stop
        $written = Get-Item $dest
        Write-Host "Copied $name.dll  ($($written.Length) bytes, $($written.LastWriteTime))"
    }
    catch {
        Write-Warning "Could not copy $name.dll : $($_.Exception.Message)"
        Write-Warning "Close WealthLab, then run this script again."
        $failed++
    }
}

Write-Host ""
if ($failed -gt 0) {
    Write-Host "$failed file(s) were not copied. Indicators will not appear until Vetodesk.Indicators.dll is in the target folder."
    exit 1
}
Write-Host "All three DLLs are in the WealthLab folder. Start WealthLab."
Write-Host "Indicators are under the Vetodesk.Indicators node in the indicator tree, not under Strategies."
