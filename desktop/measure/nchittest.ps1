# Asks one window what is at screen points with WM_NCHITTEST (0x0084, through SendMessageTimeout),
# the question Windows asks before it moves, maximizes or snaps a window. It moves no focus and
# sends no input. Points are client-area DIPs, scaled by -Scale from the client origin
# (ClientToScreen, read in a per-monitor-v2 DPI-aware thread). The window must belong to
# -ExpectPid. Used by measure/title-bar-check.ts; prints JSON.
param(
  [Parameter(Mandatory)][Int64]$Hwnd,
  [Parameter(Mandatory)][int]$ExpectPid,
  [Parameter(Mandatory)][string]$PointsFile,
  [Parameter(Mandatory)][double]$Scale
)
$ErrorActionPreference = 'Stop'
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class Nc {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L; public int T; public int R; public int B; }
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", SetLastError=true)] public static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
}
"@
[void][Nc]::SetThreadDpiAwarenessContext([IntPtr](-4))
$h = [IntPtr]$Hwnd
if (-not [Nc]::IsWindow($h)) { throw "no window $Hwnd" }
$owner = 0; [void][Nc]::GetWindowThreadProcessId($h, [ref]$owner)
if ($owner -ne $ExpectPid) { throw "window $Hwnd belongs to $owner, not $ExpectPid" }
$origin = New-Object Nc+POINT
[void][Nc]::ClientToScreen($h, [ref]$origin)
$client = New-Object Nc+RECT; [void][Nc]::GetClientRect($h, [ref]$client)
$window = New-Object Nc+RECT; [void][Nc]::GetWindowRect($h, [ref]$window)
$names = @{ 0='HTNOWHERE'; 1='HTCLIENT'; 2='HTCAPTION'; 3='HTSYSMENU'; 8='HTMINBUTTON'; 9='HTMAXBUTTON'; 10='HTLEFT'; 11='HTRIGHT'; 12='HTTOP'; 13='HTTOPLEFT'; 14='HTTOPRIGHT'; 15='HTBOTTOM'; 20='HTCLOSE'; -1='HTTRANSPARENT'; -2='HTERROR' }
$points = Get-Content $PointsFile -Raw | ConvertFrom-Json
$results = @()
foreach ($p in $points) {
  $sx = $origin.X + [int][math]::Round($p.x * $Scale)
  $sy = $origin.Y + [int][math]::Round($p.y * $Scale)
  $l = [IntPtr](($sy -band 0xFFFF) -shl 16 -bor ($sx -band 0xFFFF))
  $r = [IntPtr]::Zero
  $ok = [Nc]::SendMessageTimeout($h, 0x0084, [IntPtr]::Zero, $l, 0x0002, 3000, [ref]$r)
  $code = [int]$r.ToInt64()
  $results += [ordered]@{ name = $p.name; expect = $p.expect; client = @{ x = $p.x; y = $p.y }; screen = @{ x = $sx; y = $sy }; code = $code; codeName = $names[$code]; answered = ($ok -ne [IntPtr]::Zero); pass = ($names[$code] -eq $p.expect) }
}
$fgPid = 0; [void][Nc]::GetWindowThreadProcessId([Nc]::GetForegroundWindow(), [ref]$fgPid)
[ordered]@{
  hwnd = $Hwnd; pid = $owner; scale = $Scale
  clientOriginScreen = @{ x = $origin.X; y = $origin.Y }
  clientSize = @{ width = $client.R - $client.L; height = $client.B - $client.T }
  windowRect = @{ left = $window.L; top = $window.T; right = $window.R; bottom = $window.B }
  foregroundPidAfter = $fgPid
  results = $results
} | ConvertTo-Json -Depth 6
