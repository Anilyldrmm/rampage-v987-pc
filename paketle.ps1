# Exe'yi derler ve Microsoft Store için RampageV987PC.msix ile RampageV987PC.msixupload üretir. İmzayı Store atar.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
.\derle.ps1
$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\makeappx.exe" | Select-Object -Last 1
if (-not $makeappx) { throw 'makeappx.exe bulunamadı (Windows SDK gerekli).' }
$dir = Join-Path $env:TEMP 'RampageV987PC-msix'
if (Test-Path $dir) { Remove-Item $dir -Recurse }
New-Item $dir -ItemType Directory | Out-Null
Copy-Item RampageV987PC.exe, lib\*, msix\* $dir -Recurse
& $makeappx.FullName pack /o /h SHA256 /d $dir /p RampageV987PC.msix
if ($LASTEXITCODE) { throw 'paketleme başarısız' }
Compress-Archive RampageV987PC.msix RampageV987PC.zip -Force
Move-Item RampageV987PC.zip RampageV987PC.msixupload -Force
Get-Item RampageV987PC.msix, RampageV987PC.msixupload | Select-Object Name, Length
