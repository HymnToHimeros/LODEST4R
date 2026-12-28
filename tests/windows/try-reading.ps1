# Temporary. Reads chest names off players' pictures from the official map. Nothing is kept.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing, System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Security.Cryptography.CryptographicBuffer, Windows.Security.Cryptography, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq "IAsyncOperation``1" })[0].MakeGenericMethod([Windows.Media.Ocr.OcrResult])
Add-Type -ReferencedAssemblies System.Drawing @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Drawing.Drawing2D; using System.Runtime.InteropServices;
public static class Pic {
  public static byte[] Cut(Bitmap b, double l, double t, double r, double d, double by, int cut, out int w, out int h) {
    double k = 1080.0 / b.Height * by;
    w = (int)((r - l) * b.Width * k); h = (int)((d - t) * b.Height * k);
    var o = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(o)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.DrawImage(b, new Rectangle(0, 0, w, h), new RectangleF((float)(l * b.Width), (float)(t * b.Height), (float)((r - l) * b.Width), (float)((d - t) * b.Height)), GraphicsUnit.Pixel); }
    var x = o.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    var p = new byte[w * h * 4]; Marshal.Copy(x.Scan0, p, 0, p.Length); o.UnlockBits(x);
    if (cut > 0) for (int i = 0; i < p.Length; i += 4) { int m = Math.Min(p[i], Math.Min(p[i + 1], p[i + 2])); byte v = (byte)Math.Max(0, Math.Min(255, 255 - (m - cut) * 255 / (255 - cut))); p[i] = p[i + 1] = p[i + 2] = v; }
    return p;
  }
}
"@
$ways = @(
  @("as it is", 0.52, 0.3, 0.88, 0.75, 1, 0), @("cut 150", 0.52, 0.3, 0.88, 0.75, 1, 150), @("cut 190", 0.52, 0.3, 0.88, 0.75, 1, 190),
  @("double", 0.52, 0.3, 0.88, 0.75, 2, 0), @("double cut 150", 0.52, 0.3, 0.88, 0.75, 2, 150),
  @("narrow", 0.6, 0.36, 0.82, 0.7, 1, 0), @("narrow cut 150", 0.6, 0.36, 0.82, 0.7, 1, 150), @("narrow double", 0.6, 0.36, 0.82, 0.7, 2, 0), @("narrow double cut 150", 0.6, 0.36, 0.82, 0.7, 2, 150), @("narrow double cut 190", 0.6, 0.36, 0.82, 0.7, 2, 190))
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new("en-US"))
$score = @{}; $took = @{}
foreach ($id in 423,575,1038,1831,4728,5223,6470,6641,7500,50189,50191,64969,72090,72112,72762,72777,72824,79339,79489,88448,106932) {
  $url = (Invoke-RestMethod "https://sg-public-api.hoyolab.com/common/map_user/ys_obc/v1/map/point/info?map_id=2&point_id=$id&app_sn=ys_obc&lang=en-us").data.info.img
  $bytes = (Invoke-WebRequest $url -UseBasicParsing).Content
  try { $b = New-Object Drawing.Bitmap (New-Object IO.MemoryStream (, $bytes)) } catch { "$id can't be opened"; continue }
  $line = "$id $($b.Width)x$($b.Height)"
  foreach ($way in $ways) {
    $w = 0; $h = 0
    $p = [Pic]::Cut($b, $way[1], $way[2], $way[3], $way[4], $way[5], $way[6], [ref]$w, [ref]$h)
    $s = [Windows.Graphics.Imaging.SoftwareBitmap]::CreateCopyFromBuffer([Windows.Security.Cryptography.CryptographicBuffer]::CreateFromByteArray($p), "Bgra8", $w, $h)
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $r = $asTask.Invoke($null, @($engine.RecognizeAsync($s))); $null = $r.Wait(20000)
    $took[$way[0]] += $clock.ElapsedMilliseconds
    $text = ($r.Result.Text -replace "[^A-Za-z]", "").ToLower()
    $ok = $text -match "(common|exquisite|precious|luxurious|remarkable)chest"
    if ($ok) { $score[$way[0]] += 1 }
    $line += " | " + $(if ($ok) { "yes" } else { "NO '" + $r.Result.Text + "'" })
  }
  $line
}
foreach ($way in $ways) { "$($way[0]): $($score[$way[0]]) read, $($took[$way[0]]) ms in all" }
