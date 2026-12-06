# Installs or uninstalls the per-user NSIS setup for the current user, with no window.
# An agent starts this through Explorer:
#   scripts\run-as-user.ps1 installer -Step install -Option "setup=C:\path\Starter Pack Setup <version>.exe"
#   scripts\run-as-user.ps1 installer -Step uninstall -Option "data-dir=C:\temp\app-data"
# The first line of qa\evidence\installer-step.txt is install or uninstall.
# install options: setup=<path to the Setup exe>
# uninstall options: data-dir=<folder>  the throwaway data folder, which must still be there afterwards
# Writes qa\evidence\installer-result.txt. Never removes that data folder.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content (Join-Path $root 'app.config.json') -Raw | ConvertFrom-Json
$product = $config.productName
$evidence = Join-Path $root 'qa\evidence'
New-Item -ItemType Directory -Force -Path $evidence | Out-Null
$stepLines = @(Get-Content (Join-Path $evidence 'installer-step.txt') -ErrorAction SilentlyContinue | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$step = if ($stepLines.Count) { $stepLines[0] } else { '' }
$options = @($stepLines | Select-Object -Skip 1)
$setup = ($options | Where-Object { $_ -like 'setup=*' } | Select-Object -First 1) -replace '^setup=', ''
$dataDir = ($options | Where-Object { $_ -like 'data-dir=*' } | Select-Object -First 1) -replace '^data-dir=', ''
$out = [System.Collections.Generic.List[string]]::new()
$out.Add("step $step at $(Get-Date -Format o)")
$out.Add("user $([Security.Principal.WindowsIdentity]::GetCurrent().Name)")
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
$out.Add("running as administrator: $($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))")
$out.Add("LOCALAPPDATA = $env:LOCALAPPDATA")
$out.Add("APPDATA = $env:APPDATA")

function Uninstall-Keys {
  $found = @()
  foreach ($rootKey in @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall')) {
    if (-not (Test-Path $rootKey)) { continue }
    foreach ($key in @(Get-ChildItem $rootKey -ErrorAction SilentlyContinue)) {
      $item = Get-ItemProperty $key.PSPath -ErrorAction SilentlyContinue
      if ($item.DisplayName -eq $product -or [string]$item.DisplayName -like "$product *") { $found += [pscustomobject]@{ Key = $key.PSPath; Item = $item } }
    }
  }
  return $found
}
function Shortcut-Paths {
  $programs = [Environment]::GetFolderPath('Programs')
  $desktop = [Environment]::GetFolderPath('Desktop')
  return @(
    (Join-Path $programs "$product.lnk"),
    (Join-Path (Join-Path $programs $product) "$product.lnk"),
    (Join-Path $desktop "$product.lnk")
  )
}

try {
  if ($step -eq 'install') {
    if (-not $setup -or -not (Test-Path -LiteralPath $setup)) { throw "No setup exe at '$setup'." }
    $setupItem = Get-Item -LiteralPath $setup
    $out.Add("setup: $($setupItem.FullName)")
    $out.Add("setup size $($setupItem.Length) bytes, sha256 $((Get-FileHash -LiteralPath $setupItem.FullName -Algorithm SHA256).Hash)")
    $proc = Start-Process -FilePath $setupItem.FullName -ArgumentList '/S' -Wait -PassThru -WindowStyle Hidden
    $out.Add("setup exit $($proc.ExitCode)")
    if ($proc.ExitCode -ne 0) { throw "The setup exe exited $($proc.ExitCode)." }
    $deadline = (Get-Date).AddSeconds(60)
    $keys = @()
    do {
      Start-Sleep -Milliseconds 500
      $keys = @(Uninstall-Keys)
    } while ($keys.Count -eq 0 -and (Get-Date) -lt $deadline)
    if ($keys.Count -eq 0) { throw "Apps & features has no $product entry." }
    foreach ($entry in $keys) {
      $hive = if ($entry.Key -like 'Microsoft.PowerShell.Core\Registry::HKEY_CURRENT_USER*') { 'HKCU' } elseif ($entry.Key -like '*HKEY_CURRENT_USER*') { 'HKCU' } else { 'HKLM' }
      $out.Add("uninstall key ($hive): $($entry.Key)")
      $out.Add("  DisplayName '$($entry.Item.DisplayName)'")
      $out.Add("  DisplayVersion '$($entry.Item.DisplayVersion)'")
      $out.Add("  Publisher '$($entry.Item.Publisher)'")
      $out.Add("  InstallLocation '$($entry.Item.InstallLocation)'")
      $out.Add("  UninstallString $($entry.Item.UninstallString)")
      $out.Add("  QuietUninstallString $($entry.Item.QuietUninstallString)")
      $out.Add("  NoModify $($entry.Item.NoModify); NoRepair $($entry.Item.NoRepair)")
    }
    $hkcu = @($keys | Where-Object { $_.Key -match 'HKEY_CURRENT_USER' })
    $hklm = @($keys | Where-Object { $_.Key -match 'HKEY_LOCAL_MACHINE' })
    if ($hkcu.Count -lt 1) { throw 'The uninstall key is not under HKCU.' }
    if ($hklm.Count -gt 0) { throw 'An HKLM uninstall key is present, so this was not a per-user install.' }
    $version = [string]$hkcu[0].Item.DisplayVersion
    $displayName = [string]$hkcu[0].Item.DisplayName
    if ($displayName -ne $product) { throw "DisplayName is '$displayName', expected '$product'." }
    $expected = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
    if ($version -ne $expected) { throw "DisplayVersion is '$version', expected $expected (package.json)." }
    $command = [string]$hkcu[0].Item.UninstallString
    if ($command -notmatch '^"([^"]+)"') { throw "Cannot read the install folder from '$command'." }
    $installDir = Split-Path -Parent $Matches[1]
    $exe = Join-Path $installDir "$($config.exeName).exe"
    $out.Add("install folder: $installDir (exe exists: $(Test-Path -LiteralPath $exe))")
    if (-not (Test-Path -LiteralPath $exe)) { throw "The setup finished and $exe is not there." }
    $programs = [Environment]::GetFolderPath('Programs')
    $shortcutPath = Join-Path $programs "$product.lnk"
    $out.Add("start menu shortcut: $shortcutPath (exists: $(Test-Path -LiteralPath $shortcutPath))")
    if (-not (Test-Path -LiteralPath $shortcutPath)) { throw "No Start Menu shortcut at $shortcutPath." }
    $shell = New-Object -ComObject WScript.Shell
    $lnk = $shell.CreateShortcut($shortcutPath)
    $out.Add("  target $($lnk.TargetPath)")
    $out.Add("  arguments $($lnk.Arguments)")
    if ($lnk.TargetPath -ne $exe) { throw "The shortcut target is '$($lnk.TargetPath)', expected '$exe'." }
    $desktopLink = Join-Path ([Environment]::GetFolderPath('Desktop')) "$product.lnk"
    $out.Add("desktop shortcut exists: $(Test-Path -LiteralPath $desktopLink)")
    $out.Add('install finished OK')
  } elseif ($step -eq 'uninstall') {
    $keys = @(Uninstall-Keys)
    $hkcu = @($keys | Where-Object { $_.Key -match 'HKEY_CURRENT_USER' -and [string]$_.Item.DisplayName -eq $product })
    if ($hkcu.Count -lt 1) { $hkcu = @($keys | Where-Object { $_.Key -match 'HKEY_CURRENT_USER' }) }
    if ($hkcu.Count -lt 1) { throw "No HKCU uninstall key for $product." }
    $command = [string]$hkcu[0].Item.QuietUninstallString
    if (-not $command) { $command = [string]$hkcu[0].Item.UninstallString }
    $out.Add("uninstall command: $command")
    if ($command -notmatch '^"([^"]+)"(?:\s+(.*))?$' -and $command -notmatch '^(\S+)(?:\s+(.*))?$') { throw "Cannot read the uninstaller from '$command'." }
    $uninstaller = $Matches[1]
    $argText = if ($Matches[2]) { $Matches[2] } else { '' }
    $argList = @($argText -split '\s+' | Where-Object { $_ })
    if ($argList -notcontains '/S') { $argList += '/S' }
    if (-not (Test-Path -LiteralPath $uninstaller)) { throw "No uninstaller at $uninstaller." }
    $proc = Start-Process -FilePath $uninstaller -ArgumentList $argList -Wait -PassThru -WindowStyle Hidden
    $out.Add("uninstaller exit $($proc.ExitCode) args: $($argList -join ' ')")
    if ($proc.ExitCode -ne 0) { throw "The uninstaller exited $($proc.ExitCode)." }
    $installDir = Split-Path -Parent $uninstaller
    $out.Add("install folder: $installDir")
    $deadline = (Get-Date).AddSeconds(60)
    while ((Test-Path -LiteralPath $installDir) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }
    $out.Add("install folder exists: $(Test-Path -LiteralPath $installDir)")
    if (Test-Path -LiteralPath $installDir) { throw "The install folder is still at $installDir." }
    foreach ($link in Shortcut-Paths) {
      $out.Add("shortcut $link exists: $(Test-Path -LiteralPath $link)")
      if (Test-Path -LiteralPath $link) { throw "Shortcut still present: $link" }
    }
    $left = @(Uninstall-Keys)
    $out.Add("uninstall keys left: $($left.Count)")
    if ($left.Count -gt 0) { throw 'An uninstall key is still present.' }
    if ($dataDir) {
      $out.Add("data folder: $dataDir (exists: $(Test-Path -LiteralPath $dataDir))")
      if (-not (Test-Path -LiteralPath $dataDir)) { throw "The data folder was removed: $dataDir" }
    }
    $appData = Join-Path $env:APPDATA $product
    $out.Add("default data folder: $appData (exists: $(Test-Path -LiteralPath $appData))")
    $out.Add('uninstall finished OK')
  } else {
    throw "Unknown installer step '$step'."
  }
} catch {
  $out.Add("FAILED: $($_.Exception.Message)")
}
$out | Set-Content -Path (Join-Path $evidence 'installer-result.txt') -Encoding UTF8
