param(
    [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9.-]{3,50}$')][string]$IdentityName,
    [Parameter(Mandatory)][ValidatePattern('^CN=.+$')][string]$Publisher,
    [Parameter(Mandatory)][string]$PublisherDisplayName,
    [Parameter(Mandatory)][string]$Exe,
    [string]$Version = '1.0.0.0',
    [ValidateSet('x64', 'arm64')][string]$Architecture = 'x64',
    [string]$MakeAppx = 'MakeAppx.exe'
)
$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^\d+\.\d+\.\d+\.0$') {
    throw 'Use a four-part Store version ending in .0.'
}
$stage = Join-Path ([System.IO.Path]::GetTempPath()) ('ihatetool-' + [guid]::NewGuid())
try {
    New-Item -ItemType Directory -Path (Join-Path $stage 'Assets') | Out-Null
    Copy-Item -LiteralPath $Exe -Destination (Join-Path $stage 'ihatetool.exe')
    Copy-Item -Path (Join-Path $PSScriptRoot 'assets\*.png') -Destination (Join-Path $stage 'Assets')
    [xml]$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'AppxManifest.xml') -Raw
    $manifest.Package.Identity.Name = $IdentityName
    $manifest.Package.Identity.Publisher = $Publisher
    $manifest.Package.Identity.Version = $Version
    $manifest.Package.Identity.ProcessorArchitecture = $Architecture
    $manifest.Package.Properties.PublisherDisplayName = $PublisherDisplayName
    $manifest.Save((Join-Path $stage 'AppxManifest.xml'))
    & $MakeAppx pack /d $stage /p "ihatetool-$Architecture.msix" /o
    if ($LASTEXITCODE -ne 0) { throw "MakeAppx failed with exit code $LASTEXITCODE." }
} finally {
    if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}
