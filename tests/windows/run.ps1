# For a throwaway Windows machine only: installs the program and lets check.mjs look inside its windows.
$ErrorActionPreference = "Stop"
$policy = "HKLM:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments"
New-Item $policy -Force | Out-Null
Set-ItemProperty $policy "lodest4r.exe" "--remote-debugging-port=0"
Start-Process (Get-ChildItem installer/*.exe)[0].FullName "/S" -Wait
# The size most people play at. The map is tried with real players' pictures of that size.
try { Set-DisplayResolution -Width 1920 -Height 1080 -Force } catch { Write-Host "The screen keeps its size: $_" }
npm install --no-save --ignore-scripts --prefix tests/windows playwright-core@1
node tests/windows/check.mjs "$env:LOCALAPPDATA\LODEST4R\lodest4r.exe"
exit $LASTEXITCODE
