# Copies the built Vetodesk DLLs into the WealthLab 8 installation folder.
# Run from the repo root or adjust paths as needed.
# Requires admin rights if the target is under Program Files.

$ErrorActionPreference = "Stop"

$wealthLabPath = "C:\Program Files\Quantacula, LLC\WealthLab 8"
$solutionRoot = $PSScriptRoot

$dlls = @(
    @{ Source = "$solutionRoot\Vetodesk.Core\bin\Release\net8.0\Vetodesk.Core.dll"; Name = "Vetodesk.Core.dll" },
    @{ Source = "$solutionRoot\Vetodesk.Indicators\bin\Release\net8.0\Vetodesk.Indicators.dll"; Name = "Vetodesk.Indicators.dll" },
    @{ Source = "$solutionRoot\Vetodesk.Strategy\bin\Release\net8.0\Vetodesk.Strategy.dll"; Name = "Vetodesk.Strategy.dll" }
)

Write-Host "Target: $wealthLabPath"
Write-Host ""

foreach ($dll in $dlls) {
    if (-not (Test-Path $dll.Source)) {
        Write-Warning "Source not found: $($dll.Source)"
        Write-Warning "Build first: dotnet build $solutionRoot\Vetodesk.sln -c Release"
        continue
    }

    $dest = Join-Path $wealthLabPath $dll.Name
    Copy-Item -Path $dll.Source -Destination $dest -Force
    Write-Host "Copied $($dll.Name)"
}

Write-Host ""
Write-Host "Done. Restart WealthLab 8 to load the DLLs."
