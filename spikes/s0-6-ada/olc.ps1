# Starts the island spike and measures: does the foreground window change when
# the island shows and hides, which window owns points inside and just below
# the island, and how much processor time the hidden island uses in 60 seconds.
#
# usage: powershell -File olc.ps1 -Exe <path to spike-s0-6-island.exe>
param([Parameter(Mandatory)][string]$Exe)

$IdleSeconds = 60
$PointBelowIslandPx = 60

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT point);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
}
"@
[void][Win]::SetProcessDPIAware()

function Get-TreeProcesses([int]$RootId) {
  $all = Get-CimInstance Win32_Process
  $ids = @($RootId)
  do {
    $children = @($all | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object { [int]$_.ProcessId })
    $ids += $children
  } while ($children.Count -gt 0)
  $all | Where-Object { $ids -contains $_.ProcessId }
}

function Get-TreeCpuSeconds([int]$RootId) {
  $ticks = (Get-TreeProcesses $RootId | ForEach-Object { $_.KernelModeTime + $_.UserModeTime } | Measure-Object -Sum).Sum
  $ticks / 1e7
}

function Get-OwnerId([int]$X, [int]$Y) {
  $point = New-Object Win+POINT
  $point.X = $X; $point.Y = $Y
  $ownerId = 0
  [void][Win]::GetWindowThreadProcessId([Win]::WindowFromPoint($point), [ref]$ownerId)
  [int]$ownerId
}

$boundsFile = Join-Path (Split-Path $Exe) 'ada.json'
if (Test-Path $boundsFile) { Move-Item $boundsFile "$boundsFile.onceki" -Force }

$island = Start-Process -FilePath $Exe -PassThru
Start-Sleep -Milliseconds 1500
$foregroundBefore = [Win]::GetForegroundWindow()

while (-not (Test-Path $boundsFile)) { Start-Sleep -Milliseconds 100 }
Start-Sleep -Milliseconds 800
$foregroundShown = [Win]::GetForegroundWindow()
$bounds = Get-Content $boundsFile -Raw | ConvertFrom-Json
$treeIds = @(Get-TreeProcesses $island.Id | ForEach-Object { [int]$_.ProcessId })
$centerX = $bounds.x + [int]($bounds.width / 2)
$insideOwner = Get-OwnerId $centerX ($bounds.y + [int]($bounds.height / 2))
$belowOwner = Get-OwnerId $centerX ($bounds.y + $bounds.height + $PointBelowIslandPx)

Start-Sleep -Seconds 6
$foregroundHidden = [Win]::GetForegroundWindow()
$insideOwnerHidden = Get-OwnerId $centerX ($bounds.y + [int]($bounds.height / 2))

$cpuStart = Get-TreeCpuSeconds $island.Id
Start-Sleep -Seconds $IdleSeconds
$cpuUsed = (Get-TreeCpuSeconds $island.Id) - $cpuStart
$cores = [Environment]::ProcessorCount
$island.WaitForExit()

[ordered]@{
  focusKeptOnShow          = ($foregroundBefore -eq $foregroundShown)
  focusKeptOnHide          = ($foregroundBefore -eq $foregroundHidden)
  pointInsideHitsIsland    = ($treeIds -contains $insideOwner)
  pointBelowHitsIsland     = ($treeIds -contains $belowOwner)
  pointInsideHitsWhenHidden = ($treeIds -contains $insideOwnerHidden)
  processCount             = $treeIds.Count
  idleCpuSeconds           = [math]::Round($cpuUsed, 3)
  idleCpuPercentOfOneCore  = [math]::Round(100 * $cpuUsed / $IdleSeconds, 3)
  idleCpuPercentOfMachine  = [math]::Round(100 * $cpuUsed / $IdleSeconds / $cores, 4)
  logicalCores             = $cores
  exitCode                 = $island.ExitCode
} | ConvertTo-Json
