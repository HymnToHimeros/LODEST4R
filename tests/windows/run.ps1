# For a throwaway Windows machine only: installs the program and lets check.mjs look inside its windows.
$ErrorActionPreference = "Stop"
$policy = "HKLM:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments"
New-Item $policy -Force | Out-Null
Set-ItemProperty $policy "lodest4r.exe" "--remote-debugging-port=0"
$exe = "$env:LOCALAPPDATA\LODEST4R\lodest4r.exe"
$before = Get-ChildItem installer-before/*.exe -ErrorAction SilentlyContinue | Select-Object -First 1
if ($before) {
  Start-Process $before.FullName "/S" -Wait
  Write-Host "Installed before: $((Get-Item $exe).VersionInfo.ProductVersion)"
}
# What version 1.5.1 leaves on a computer: listeners of their own beside the program, one of them deleted by hand, and a permission.
$here = "$env:LOCALAPPDATA\LODEST4R"; $there = "$env:ProgramFiles\LODEST4R listening"
New-Item $here, $there -ItemType Directory -Force | Out-Null
foreach ($f in "$here\lodest4r-traffic.exe", "$here\lodest4r-trafficstarrail.exe", "$there\lodest4r-traffic.exe", "$there\lodest4r-trafficzenless.exe") { Set-Content $f "old" }
schtasks /create /f /tn "LODEST4R listening\lodest4r-traffic" /sc once /st 00:00 /tr "$there\lodest4r-traffic.exe" | Out-Null
Start-Process (Get-ChildItem installer/*.exe)[0].FullName "/S" -Wait
# A made-up game where the real one would be: a window with the game's title, so the start button has something to find and to start.
$game = "C:\HoYoPlay\games\Genshin Impact game"
New-Item $game -ItemType Directory -Force | Out-Null
Set-Content "$game\config.ini" "[General]`r`ngame_version=99.0.0"
Set-Content "$env:TEMP\game.cs" 'using System.Windows.Forms; public class P { [System.STAThread] public static void Main() { Application.Run(new Form { Text = "Genshin Impact", Width = 900, Height = 600 }); } }'
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /r:System.Windows.Forms.dll "/out:$game\GenshinImpact.exe" "$env:TEMP\game.cs"
if (-not (Test-Path "$game\GenshinImpact.exe")) { throw "The made-up game wasn't built" }
Write-Host "Installed now: $((Get-Item $exe).VersionInfo.ProductVersion)"
# The size most people play at. The map is tried with real players' pictures of that size.
try { Set-DisplayResolution -Width 1920 -Height 1080 -Force } catch { Write-Host "The screen keeps its size: $_" }
npm install --no-save --ignore-scripts --prefix tests/windows playwright-core@1
node tests/windows/check.mjs "$env:LOCALAPPDATA\LODEST4R\lodest4r.exe"
exit $LASTEXITCODE
