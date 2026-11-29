# Deploy Vetodesk DLLs to WealthLab 8
# Run from the repo root, or adjust paths as needed.
# Requires WealthLab 8 installed and the solution already built in Release.

param(
    [string]$WealthLabDir = "C:\Program Files\Quantacula, LLC\WealthLab 8",
    [string]$Configuration = "Release"
)

$ErrorActionPreference = "Stop"

$dlls = @(
    "csharp\Vetodesk.Core\bin\$Configuration\net8.0\Vetodesk.Core.dll",
    "csharp\Vetodesk.Indicators\bin\$Configuration\net8.0\Vetodesk.Indicators.dll",
    "csharp\Vetodesk.Strategy\bin\$Configuration\net8.0\Vetodesk.Strategy.dll"
)

if (-not (Test-Path $WealthLabDir)) {
    Write-Error "WealthLab directory not found: $WealthLabDir. Pass -WealthLabDir with the correct path."
    exit 1
}

foreach ($dll in $dlls) {
    if (-not (Test-Path $dll)) {
        Write-Error "Built DLL not found: $dll. Run 'dotnet build csharp/Vetodesk.sln -c $Configuration' first."
        exit 1
    }
    $dest = Join-Path $WealthLabDir (Split-Path $dll -Leaf)
    Write-Host "Copying $dll -> $dest"
    Copy-Item -Path $dll -Destination $dest -Force
}

Write-Host "Deploy complete. Restart WealthLab 8 to load the new DLLs."
