# Throwaway: how does Windows read the same picture, prepared in different ways?
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing, System.Runtime.WindowsRuntime
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Storage.StorageFile, Windows.Foundation, ContentType = WindowsRuntime]
$as = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, $type) { $t = $as.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
function Read-Words($bmp) {
  $f = Join-Path $env:TEMP "w.png"; $bmp.Save($f, [System.Drawing.Imaging.ImageFormat]::Png)
  $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f)) ([Windows.Storage.StorageFile])
  $s = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $d = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $b = Await ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $sw = [Diagnostics.Stopwatch]::StartNew(); $r = Await ($engine.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult]); $s.Dispose()
  "$($sw.ElapsedMilliseconds) ms :: " + (($r.Lines | % { $_.Text }) -join ' | ')
}
function Cut($src, $r, $k, $how, $edge) {
  $w = [int]($r.Width * $k) + 2 * $edge; $h = [int]($r.Height * $k) + 2 * $edge
  $o = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb); $g = [System.Drawing.Graphics]::FromImage($o)
  $g.InterpolationMode = $(if ($how -match 'soft') { 'HighQualityBicubic' } else { 'HighQualityBilinear' })
  $at = New-Object System.Drawing.Imaging.ImageAttributes
  if ($how -match 'dark') {
    # Grey, turned round and with more contrast: dark letters on light.
    $c = 1.6; $m = New-Object System.Drawing.Imaging.ColorMatrix
    foreach ($i in 0..2) { $m.Matrix00 = -.3 * $c; $m.Matrix01 = -.3 * $c; $m.Matrix02 = -.3 * $c; $m.Matrix10 = -.59 * $c; $m.Matrix11 = -.59 * $c; $m.Matrix12 = -.59 * $c; $m.Matrix20 = -.11 * $c; $m.Matrix21 = -.11 * $c; $m.Matrix22 = -.11 * $c; $m.Matrix40 = 1.25; $m.Matrix41 = 1.25; $m.Matrix42 = 1.25 }
    $at.SetColorMatrix($m); $g.Clear([System.Drawing.Color]::White)
  }
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle $edge, $edge, ($w - 2 * $edge), ($h - 2 * $edge)), $r.X, $r.Y, $r.Width, $r.Height, [System.Drawing.GraphicsUnit]::Pixel, $at)
  $g.Dispose(); $o
}
$raw = 'https://raw.githubusercontent.com'
$zzz = "$raw/Jaky-gh/zzz-ocr-scanner/d3181bca18e0000ab508e78e78c3e53723a0a877/tests/fixtures/screenshots/disc_inventory_1920x1080_20260606_001555.png"
$ww = "$raw/threecrn/WuWa_Inventory_Kamera/11cc3a9ce80cc4e99d27879271d49d61b363f384/tests/data"
$all = @(
  @('genshin', "$raw/Kwuasimoto/OpenCollectionReader/7be4dedf8659efebd0433426c78af60059129e87/fixtures/samples/076.png", $null, @(0, 100, 260, 260)),
  @('zenless', $zzz, @(1340, 200, 560, 660), @(1425, 565, 440, 200)),
  @('waves1', "$ww/echo_0001_full.png", @(1300, 100, 560, 660), @(1375, 425, 460, 300)),
  @('waves2', "$ww/echo_0002_full.png", @(1300, 100, 560, 660), @(1375, 425, 460, 330)),
  @('starrail', "$raw/kel-z/HSR-Scanner/e443960df41d6cd08aee187f9e5779e1e22d9616/example.png", @(1380, 100, 500, 800), $null))
foreach ($p in $all) {
  $f = Join-Path $env:TEMP "$($p[0]).png"; Invoke-WebRequest $p[1] -OutFile $f -UseBasicParsing; $src = [System.Drawing.Image]::FromFile($f)
  $whole = New-Object System.Drawing.Rectangle 0, 0, $src.Width, $src.Height
  $panel = $(if ($p[2]) { New-Object System.Drawing.Rectangle $p[2] } else { $whole })
  "######## $($p[0]) $($src.Width)x$($src.Height)"
  foreach ($v in @(@(1, ''), @(1.5, ''), @(2, ''), @(2, 'soft'), @(3, 'soft'), @(2, 'dark'), @(1.5, 'dark'), @(3, 'dark soft'))) { $b = Cut $src $panel $v[0] $v[1] 0; "piece x$($v[0]) $($v[1]) $(Read-Words $b)"; $b.Dispose() }
  $b = Cut $src $panel 2 'dark' 40; "piece edge dark $(Read-Words $b)"; $b.Dispose()
  if ($p[2]) { foreach ($v in @(@(2, ''), @(2, 'dark'), @(1.5, 'dark'))) { $b = Cut $src $whole $v[0] $v[1] 0; $t = Read-Words $b; "whole x$($v[0]) $($v[1]) $($t.Substring(0, [Math]::Min(1500, $t.Length)))"; $b.Dispose() } }
  if ($p[3]) {
    foreach ($v in @(@(2, ''), @(2, 'dark'), @(3, 'dark soft'))) { $b = Cut $src (New-Object System.Drawing.Rectangle $p[3]) $v[0] $v[1] 20; "lines x$($v[0]) $($v[1]) $(Read-Words $b)"; $b.Dispose() }
  }
  $src.Dispose()
}
