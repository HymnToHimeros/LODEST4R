# For a throwaway Windows machine only: installs an older LODEST4R and lets update.mjs bring it up to date.
$ErrorActionPreference = "Stop"
$policy = "HKLM:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments"
New-Item $policy -Force | Out-Null
Set-ItemProperty $policy "lodest4r.exe" "--remote-debugging-port=0"
try { Set-DisplayResolution -Width 1920 -Height 1080 -Force } catch { Write-Host "The screen keeps its size: $_" }
npm install --no-save --ignore-scripts --prefix tests/windows playwright-core@1
node tests/windows/update.mjs (Get-ChildItem made/LODEST4R-before/*.exe)[0].FullName (Get-ChildItem made/LODEST4R-installer/*.exe)[0].FullName made/LODEST4R-seal/seal.txt
exit $LASTEXITCODE
