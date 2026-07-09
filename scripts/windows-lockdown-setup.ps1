# FocusLock — Power Button Lockdown (Admin required)
# Right-click → Run with PowerShell as Administrator

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host 'ERROR: Run this script as Administrator.' -ForegroundColor Red
  exit 1
}

Write-Host '=== FocusLock Power Button Setup ===' -ForegroundColor Cyan

# Short press power button = Do nothing (0)
powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_BUTTONS PBUTTONACTION 0 | Out-Null
powercfg /SETDCVALUEINDEX SCHEME_CURRENT SUB_BUTTONS PBUTTONACTION 0 | Out-Null
powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_BUTTONS SBUTTONACTION 0 | Out-Null
powercfg /SETDCVALUEINDEX SCHEME_CURRENT SUB_BUTTONS SBUTTONACTION 0 | Out-Null
powercfg /SETACTIVE SCHEME_CURRENT | Out-Null

Write-Host 'Power button short-press set to: Do nothing' -ForegroundColor Green
Write-Host ''
Write-Host 'NOTE: 5-second power button HOLD still force-shutdowns (hardware limit).' -ForegroundColor Yellow
Write-Host 'To undo: run windows-lockdown-remove.ps1 as Administrator'
