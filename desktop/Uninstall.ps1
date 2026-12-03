param([switch]$Quiet, [switch]$RemoveData)
$ErrorActionPreference = 'Stop'

$installDir = Join-Path $env:LOCALAPPDATA 'Programs\ihatetool'
$profileDir = Join-Path $env:LOCALAPPDATA 'AmanBlaze\ihatetool'
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'ihatetool'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ihatetool'

if (Get-Process -Name 'ihatetool' -ErrorAction SilentlyContinue) {
    throw 'Close ihatetool before uninstalling it.'
}
if (-not $Quiet -and -not $RemoveData -and (Test-Path -LiteralPath $profileDir)) {
    $answer = Read-Host 'Remove saved ihatetool data and settings too? [y/N]'
    $RemoveData = $answer -match '^(y|yes)$'
}

if ($RemoveData -and (Test-Path -LiteralPath $profileDir)) {
    Remove-Item -LiteralPath $profileDir -Recurse -Force
}
foreach ($file in @('ihatetool.exe', 'Uninstall.ps1')) {
    $target = Join-Path $installDir $file
    if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
}
if ((Test-Path -LiteralPath $installDir) -and -not (Get-ChildItem -LiteralPath $installDir -Force)) {
    Remove-Item -LiteralPath $installDir -Force
}
foreach ($file in @('ihatetool.lnk', 'Uninstall ihatetool.lnk')) {
    $target = Join-Path $menu $file
    if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
}
if ((Test-Path -LiteralPath $menu) -and -not (Get-ChildItem -LiteralPath $menu -Force)) {
    Remove-Item -LiteralPath $menu -Force
}
if (Test-Path -LiteralPath $key) { Remove-Item -LiteralPath $key -Force }
Write-Host 'ihatetool was removed.'
