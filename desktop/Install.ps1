param([switch]$Launch)
$ErrorActionPreference = 'Stop'

$installDir = Join-Path $env:LOCALAPPDATA 'Programs\ihatetool'
$source = Join-Path $PSScriptRoot 'ihatetool.exe'
$exe = Join-Path $installDir 'ihatetool.exe'
$uninstaller = Join-Path $installDir 'Uninstall.ps1'
$programs = [Environment]::GetFolderPath('Programs')
$menu = Join-Path $programs 'ihatetool'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ihatetool'
$powershell = Join-Path $PSHOME 'powershell.exe'
$uninstallArgs = '-NoProfile -ExecutionPolicy Bypass -File "{0}"' -f $uninstaller

if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
    throw 'Extract the complete ihatetool ZIP before running Install.cmd.'
}
if (Get-Process -Name 'ihatetool' -ErrorAction SilentlyContinue) {
    throw 'Close ihatetool before installing or updating it.'
}
New-Item -ItemType Directory -Path $installDir, $menu -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Uninstall.ps1') -Destination $uninstaller -Force
Copy-Item -LiteralPath $source -Destination $exe -Force

$shell = New-Object -ComObject WScript.Shell
$appLink = $shell.CreateShortcut((Join-Path $menu 'ihatetool.lnk'))
$appLink.TargetPath = $exe
$appLink.WorkingDirectory = $installDir
$appLink.Save()
$uninstallLink = $shell.CreateShortcut((Join-Path $menu 'Uninstall ihatetool.lnk'))
$uninstallLink.TargetPath = $powershell
$uninstallLink.Arguments = $uninstallArgs
$uninstallLink.Save()

New-Item -Path $key -Force | Out-Null
$details = @{
    DisplayName = 'ihatetool'
    DisplayVersion = '1.0.0'
    Publisher = 'Aman Gautam'
    DisplayIcon = $exe
    InstallLocation = $installDir
    UninstallString = '"{0}" {1}' -f $powershell, $uninstallArgs
    QuietUninstallString = '"{0}" {1} -Quiet' -f $powershell, $uninstallArgs
    URLInfoAbout = 'https://ihatetool.site/windows/'
}
foreach ($entry in $details.GetEnumerator()) {
    New-ItemProperty -Path $key -Name $entry.Key -Value $entry.Value -PropertyType String -Force | Out-Null
}
New-ItemProperty -Path $key -Name 'NoModify' -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $key -Name 'NoRepair' -Value 1 -PropertyType DWord -Force | Out-Null
Write-Host 'ihatetool was installed for your Windows user. Open it from the Start menu.'
if ($Launch) { Start-Process -FilePath $exe }
