# Builds the Dodge the X Google TV app (APK) without Gradle, using the tools in D:\DevTools.
#   .\build.ps1                                   # QR address learned from the phone (or set in the app)
#   .\build.ps1 -Site "https://your-site.netlify.app","https://you.github.io/repo/" -VersionCode 2 -VersionName "2.1"
# Output: ..\dist\DodgeTheX-TV.apk
param(
  [string[]]$Site = @("https://dodge-the-xv2.netlify.app"),
  [int]$VersionCode = 1,
  [string]$VersionName = "2.0"
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$root = Split-Path -Parent $here
$tools = 'D:\DevTools'
$jdk = "$tools\jdk17"
$bt = "$tools\android-sdk\build-tools\34.0.0"
$jar = "$tools\android-sdk\platforms\android-34\android.jar"
$env:JAVA_HOME = $jdk
$env:Path = "$jdk\bin;$bt;$env:Path"
$env:ANDROID_USER_HOME = "$tools\.android"   # keep Android's settings folder on D:
foreach ($p in @($jdk, $bt, $jar)) { if (-not (Test-Path $p)) { throw "Missing $p - the build tools must be in D:\DevTools" } }

$build = "$here\build"
if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force "$build\assets\web", "$build\obj", "$build\dex" | Out-Null

# 1. game files for the TV (the phone half and the 25 MB body-tracking files are not needed on the TV)
$web = "$root\web"
$files = @('tv.html', 'shared.js', 'track.js', 'scene3d.js', 'ui.css', 'manifest.webmanifest')
foreach ($f in $files) { Copy-Item "$web\$f" "$build\assets\web\$f" }
foreach ($d in @('fonts', 'icons')) { Copy-Item -Recurse "$web\$d" "$build\assets\web\$d" }
New-Item -ItemType Directory -Force "$build\assets\web\vendor" | Out-Null
Copy-Item "$web\vendor\peerjs.min.js", "$web\vendor\qrcode.min.js", "$web\vendor\three.module.min.js", "$web\vendor\three.LICENSE.txt" "$build\assets\web\vendor\"
$list = @($Site | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() -replace '["\\]', '' } | Where-Object { $_ })
$arr = ($list | ForEach-Object { '"' + $_ + '"' }) -join ','
$first = if ($list.Count) { $list[0] } else { '' }
Set-Content -Encoding utf8 "$build\assets\web\config.js" "/* Written by build.ps1 for the TV app: game websites, first one that answers is used. */`nwindow.DX_CONFIG={site:`"$first`",sites:[$arr]};"

# 2. resources + manifest
& "$bt\aapt2.exe" compile --dir "$here\res" -o "$build\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 compile failed' }
& "$bt\aapt2.exe" link -o "$build\base.apk" -I $jar --manifest "$here\AndroidManifest.xml" `
  --min-sdk-version 24 --target-sdk-version 34 --version-code $VersionCode --version-name $VersionName "$build\res.zip"
if ($LASTEXITCODE) { throw 'aapt2 link failed' }

# 3. Java -> dex
$srcs = Get-ChildItem -Recurse "$here\src" -Filter *.java | ForEach-Object { $_.FullName }
& "$jdk\bin\javac.exe" --release 8 -nowarn -encoding UTF-8 -classpath $jar -d "$build\obj" $srcs
if ($LASTEXITCODE) { throw 'javac failed' }
$classes = Get-ChildItem -Recurse "$build\obj" -Filter *.class | ForEach-Object { $_.FullName }
& "$bt\d8.bat" --release --min-api 24 --lib $jar --output "$build\dex" $classes
if ($LASTEXITCODE) { throw 'd8 failed' }

# 4. add classes.dex and the game files to the package
#    (added here rather than by aapt2 so the paths inside the APK use "/" - Android cannot read "assets/web\tv.html")
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$build\base.apk", 'Update')
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$build\dex\classes.dex", 'classes.dex') | Out-Null
$base = (Resolve-Path "$build\assets").Path.TrimEnd('\') + '\'
Get-ChildItem -Recurse -File "$build\assets" | ForEach-Object {
  $name = 'assets/' + $_.FullName.Substring($base.Length).Replace('\', '/')
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $name) | Out-Null }
$zip.Dispose()

# 5. sign with the app's own key (made once, kept in .\keystore - keep it safe: updates must use the same key)
$ks = "$here\keystore"
New-Item -ItemType Directory -Force $ks | Out-Null
if (-not (Test-Path "$ks\dodgex-release.jks")) {
  $bytes = New-Object byte[] 18; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $pw = [Convert]::ToBase64String($bytes) -replace '[+/=]', 'x'
  & "$jdk\bin\keytool.exe" -genkeypair -keystore "$ks\dodgex-release.jks" -storepass $pw -keypass $pw -alias dodgex `
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Dodge the X, O=Home, C=IN"
  if ($LASTEXITCODE) { throw 'keytool failed' }
  Set-Content -Encoding ascii "$ks\keystore.properties" "storePassword=$pw`nkeyAlias=dodgex"
}
$pw = ((Get-Content "$ks\keystore.properties" | Where-Object { $_ -like 'storePassword=*' }) -split '=', 2)[1]
& "$bt\zipalign.exe" -p -f 4 "$build\base.apk" "$build\aligned.apk"
if ($LASTEXITCODE) { throw 'zipalign failed' }
New-Item -ItemType Directory -Force "$root\dist" | Out-Null
$out = "$root\dist\DodgeTheX-TV.apk"
& "$bt\apksigner.bat" sign --ks "$ks\dodgex-release.jks" --ks-pass "pass:$pw" --ks-key-alias dodgex --out $out "$build\aligned.apk"
if ($LASTEXITCODE) { throw 'apksigner failed' }
& "$bt\apksigner.bat" verify $out
if ($LASTEXITCODE) { throw 'signature check failed' }
Remove-Item -Recurse -Force $build
$kb = [math]::Round((Get-Item $out).Length / 1KB)
Write-Output "Built $out ($kb KB)"

