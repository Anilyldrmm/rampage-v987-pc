# RampageV987PC.exe dosyasını Windows'un kendi C# derleyicisiyle üretir. Windows SDK'daki Windows.winmd gerekir.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$net = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$wmd = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\UnionMetadata\10.*\Windows.winmd" | Select-Object -Last 1
if (-not $wmd) { throw 'Windows SDK bulunamadı (Windows.winmd gerekli).' }
$rsp = @('/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/codepage:65001', '/out:RampageV987PC.exe', '/win32icon:app.ico', '/win32manifest:src\app.manifest')
$rsp += 'System', 'System.Core', 'System.Runtime', 'System.Runtime.WindowsRuntime', 'System.Runtime.InteropServices.WindowsRuntime', 'System.Threading.Tasks', 'System.IO', 'System.Windows.Forms', 'System.Drawing' |
  ForEach-Object { "/r:`"$net\$_.dll`"" }
$rsp += "/r:`"$($wmd.FullName)`""
$rsp += 'Core', 'WinForms' | ForEach-Object { "/r:lib\Microsoft.Web.WebView2.$_.dll" }
$rsp += Get-ChildItem lib -File | ForEach-Object { "/res:`"lib\$($_.Name)`",`"lib/$($_.Name)`"" }
$rsp += Get-ChildItem ui -File -Recurse | ForEach-Object { $n = $_.FullName.Substring("$PSScriptRoot\".Length); "/res:`"$n`",`"$($n.Replace('\', '/'))`"" }
$rsp += 'src\Program.cs', 'src\Ble.cs'
$file = Join-Path $env:TEMP 'direksiyonpc.rsp'
[IO.File]::WriteAllLines($file, $rsp)
& "$net\csc.exe" /noconfig "@$file"
if ($LASTEXITCODE) { throw 'derleme başarısız' }
Get-Item RampageV987PC.exe | Select-Object Name, Length
