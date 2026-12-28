# Small helpers for the check on a real Windows desktop: look at the screen, list windows, click, press keys.
param([string]$Do, [string]$One, [string]$Two, [string]$Three)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Desk {
  delegate bool Each(IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each e, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out uint pid);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr w, StringBuilder s, int n);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetLong(IntPtr w, int i);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr w, out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  public struct RECT { public int L, T, R, B; }
  public static string List(uint want) {
    var all = new List<string>(); var front = GetForegroundWindow();
    EnumWindows((w, l) => {
      uint p; GetWindowThreadProcessId(w, out p); if (p != want) return true;
      var s = new StringBuilder(256); GetWindowText(w, s, 256); RECT r; GetWindowRect(w, out r);
      all.Add("{\"title\":\"" + s.ToString().Replace("\\", "").Replace("\"", "") + "\",\"visible\":" + (IsWindowVisible(w) ? "true" : "false") + ",\"front\":" + (w == front ? "true" : "false")
        + ",\"style\":" + (GetLong(w, -16).ToInt64() & 0xffffffffL) + ",\"ex\":" + (GetLong(w, -20).ToInt64() & 0xffffffffL) + ",\"x\":" + r.L + ",\"y\":" + r.T + ",\"w\":" + (r.R - r.L) + ",\"h\":" + (r.B - r.T) + "}");
      return true; }, IntPtr.Zero);
    return "[" + string.Join(",", all) + "]";
  }
}
"@
[void][Desk]::SetProcessDPIAware()
switch ($Do) {
  "shot" {
    $s = [Windows.Forms.SystemInformation]::VirtualScreen
    $b = New-Object Drawing.Bitmap $s.Width, $s.Height
    $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen($s.Location, [Drawing.Point]::Empty, $s.Size); $b.Save($One)
  }
  "windows" { [Desk]::List([uint32]$One) }
  "click" { [void][Desk]::SetCursorPos([int]$One, [int]$Two); Start-Sleep -Milliseconds 200; [Desk]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [Desk]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero) }
  "move" { [void][Desk]::SetCursorPos([int]$One, [int]$Two) }
  "right" { [void][Desk]::SetCursorPos([int]$One, [int]$Two); Start-Sleep -Milliseconds 200; [Desk]::mouse_event(8, 0, 0, 0, [UIntPtr]::Zero); [Desk]::mouse_event(16, 0, 0, 0, [UIntPtr]::Zero) }
  "alt" { $k = [byte][char]$One; [Desk]::keybd_event(18, 0, 0, [UIntPtr]::Zero); [Desk]::keybd_event($k, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60; [Desk]::keybd_event($k, 0, 2, [UIntPtr]::Zero); [Desk]::keybd_event(18, 0, 2, [UIntPtr]::Zero) }
  "game" {
    # A stand-in for a running game: one flat colour, or the picture named third, over the whole screen. It writes down every click it gets.
    $f = New-Object Windows.Forms.Form
    $f.Text = $One; $f.FormBorderStyle = "None"; $f.WindowState = "Maximized"; $f.BackColor = [Drawing.Color]::FromArgb(0, 160, 90)
    $f.Add_MouseDown({ Add-Content $Two "$($_.X),$($_.Y)" })
    $f.Add_Shown({ $f.Activate() })
    if ($Three) {
      # The picture can be swapped while this runs.
      $script:at = $null
      $f.BackgroundImageLayout = "None"
      $t = New-Object Windows.Forms.Timer; $t.Interval = 50
      $t.Add_Tick({
        $new = (Get-Item $Three).LastWriteTimeUtc
        if ($new -ne $script:at) { try { $f.BackgroundImage = [Drawing.Image]::FromStream((New-Object IO.MemoryStream (, [IO.File]::ReadAllBytes($Three)))); $script:at = $new } catch { } }
      })
      $t.Start()
    }
    [void]$f.ShowDialog()
  }
}
