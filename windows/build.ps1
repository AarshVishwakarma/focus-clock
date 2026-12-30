$ErrorActionPreference="Stop"
$project=(Get-Location).Path
Push-Location "$project/windows"
try {
if (!(Test-Path sdk/lib/net462/Microsoft.Web.WebView2.Core.dll)){throw "Follow the WebView2 SDK instructions in README.md first."}
if (Test-Path release){throw "Move the previous windows/release folder before building again."}
New-Item -ItemType Directory -Force release/assets | Out-Null
Copy-Item -Path "$project/tools.js","$project/tools.css","$project/studio.js","$project/studio.css","$project/mini.html" -Destination release/assets -Force
Copy-Item -Path "$project/index.html","$project/clock.css","$project/dial.js","$project/app.js","$project/colors.js","$project/audio.js","$project/fonts" -Destination release/assets -Recurse -Force
Copy-Item -Path sdk/lib/net462/Microsoft.Web.WebView2.Core.dll,sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll,sdk/runtimes/win-x64/native/WebView2Loader.dll,sdk/LICENSE.txt,sdk/NOTICE.txt -Destination release -Force
$js=Get-Content release/assets/app.js -Raw -Encoding utf8
$js=$js.Replace('let session=','let nativeMini=false;let session=').Replace('if(miniWin&&!miniWin.closed&&miniWin.document.body){','if(nativeMini)window.chrome.webview.postMessage("time="+label+"\n"+status);if(miniWin&&!miniWin.closed&&miniWin.document.body){')
$js=[regex]::Replace($js,"(?s)#mini'.*?(?=document.addEventListener\('keydown')",@'
#mini').onclick=()=>{nativeMini=!nativeMini;window.chrome.webview.postMessage('toggle');queuePaint()}
window.chrome.webview.addEventListener('message',e=>{if(e.data==='closed')nativeMini=false})
'@ + [Environment]::NewLine)
Set-Content release/assets/app.js $js -Encoding utf8
node --check release/assets/app.js
if($LASTEXITCODE){throw 'script check failed'}
Add-Type -AssemblyName System.Drawing
$bmp=[Drawing.Bitmap]::new(256,256)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode='AntiAlias'
$g.FillEllipse([Drawing.Brushes]::WhiteSmoke,9,9,238,238)
$g.DrawEllipse([Drawing.Pen]::new([Drawing.Color]::FromArgb(38,37,36),9),10,10,236,236)
$ink=[Drawing.Pen]::new([Drawing.Color]::FromArgb(29,28,27),13)
$ink.StartCap='Round';$ink.EndCap='Round'
$red=[Drawing.Pen]::new([Drawing.Color]::FromArgb(185,60,48),7)
$g.TranslateTransform(128,128)
for($i=0;$i -lt 12;$i++){$g.DrawLine([Drawing.Pen]::new([Drawing.Color]::Black,6),0,-103,0,-88);$g.RotateTransform(30)}
$g.DrawLine($ink,0,0,-46,-25);$g.DrawLine($ink,0,0,60,-51);$g.DrawLine($red,0,0,30,88)
$g.FillEllipse($red.Brush,-11,-11,22,22)
$mem=[IO.MemoryStream]::new();$bmp.Save($mem,[Drawing.Imaging.ImageFormat]::Png)
$bw=[IO.BinaryWriter]::new([IO.File]::Create("$PWD\clock.ico"))
$bw.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0));$bw.Write([int]$mem.Length);$bw.Write([int]22);$bw.Write($mem.ToArray());$bw.Dispose()
$g.Dispose();$bmp.Dispose()
$csc="C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /optimize+ /win32icon:clock.ico /win32manifest:clock.manifest /out:release/FocusClock.exe /r:release/Microsoft.Web.WebView2.Core.dll /r:release/Microsoft.Web.WebView2.WinForms.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll Clock.cs
if($LASTEXITCODE){throw 'desktop build failed'}
Compress-Archive -Path release/* -DestinationPath package.zip -CompressionLevel Fastest -Force
$id=(Get-FileHash package.zip).Hash.Substring(0,10)
(Get-Content Launch.cs -Raw).Replace('BUILDID',$id) | Set-Content Launcher.cs
& $csc /nologo /target:winexe /platform:x64 /optimize+ /win32icon:clock.ico /out:FocusClockDesktop.exe /resource:package.zip,ClockPackage /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Windows.Forms.dll Launcher.cs
if($LASTEXITCODE){throw 'package build failed'}
Copy-Item FocusClockDesktop.exe "$project\Focus Clock.exe" -Force
Get-Item "$project\Focus Clock.exe" | Select-Object FullName,Length
Set-Content build-id.txt $id
Write-Output $id

} finally { Pop-Location }
