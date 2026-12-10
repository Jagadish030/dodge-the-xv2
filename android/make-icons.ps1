# Draws the Dodge the X tile logo as PNG icons (web app icons + Android TV launcher icon and banner).
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
function New-RoundPath([float]$x,[float]$y,[float]$w,[float]$h,[float]$r){
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath; $d=$r*2
  $p.AddArc($x,$y,$d,$d,180,90); $p.AddArc($x+$w-$d,$y,$d,$d,270,90); $p.AddArc($x+$w-$d,$y+$h-$d,$d,$d,0,90); $p.AddArc($x,$y+$h-$d,$d,$d,90,90); $p.CloseFigure(); return $p }
function Draw-Tile($g,[float]$x,[float]$y,[float]$s){
  $outer = New-RoundPath $x $y $s $s ($s*.16)
  $g.SetClip($outer); $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)),$outer)
  $blue = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#2b7bff')); $st=$s*.1
  for($k=-12;$k -lt 24;$k++){ $pts = @((New-Object System.Drawing.PointF ($x+$k*$st*2),$y),(New-Object System.Drawing.PointF ($x+$k*$st*2+$st),$y),(New-Object System.Drawing.PointF ($x+$k*$st*2+$st-$s),($y+$s)),(New-Object System.Drawing.PointF ($x+$k*$st*2-$s),($y+$s))); $g.FillPolygon($blue,$pts) }
  $g.ResetClip()
  $inner = New-RoundPath ($x+$s*.16) ($y+$s*.16) ($s*.68) ($s*.68) ($s*.1)
  $g.FillPath((New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#d6e8ff'))),$inner)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#ff4fb8')),($s*.13); $pen.StartCap='Round'; $pen.EndCap='Round'
  $g.DrawLine($pen,$x+$s*.32,$y+$s*.32,$x+$s*.68,$y+$s*.68); $g.DrawLine($pen,$x+$s*.68,$y+$s*.32,$x+$s*.32,$y+$s*.68) }
function Save-Icon([int]$size,[string]$path,[float]$pad,[bool]$bg){
  $b = New-Object System.Drawing.Bitmap $size,$size; $g=[System.Drawing.Graphics]::FromImage($b); $g.SmoothingMode='AntiAlias'
  if($bg){ $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#140d26')) } else { $g.Clear([System.Drawing.Color]::Transparent) }
  Draw-Tile $g ($size*$pad) ($size*$pad) ($size*(1-2*$pad)); $b.Save($path,[System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose() }
Save-Icon 192 "$root\web\icons\icon-192.png" .04 $false
Save-Icon 512 "$root\web\icons\icon-512.png" .04 $false
Save-Icon 512 "$root\web\icons\icon-maskable-512.png" .2 $true
Save-Icon 180 "$root\web\icons\apple-touch-icon.png" .1 $true
foreach($d in @(@('mdpi',48),@('hdpi',72),@('xhdpi',96),@('xxhdpi',144),@('xxxhdpi',192))){ New-Item -ItemType Directory -Force "$root\android\res\mipmap-$($d[0])" | Out-Null; Save-Icon $d[1] "$root\android\res\mipmap-$($d[0])\ic_launcher.png" .06 $false }
# Android TV banner 320x180 (xhdpi)
$b = New-Object System.Drawing.Bitmap 320,180; $g=[System.Drawing.Graphics]::FromImage($b); $g.SmoothingMode='AntiAlias'; $g.TextRenderingHint='AntiAliasGridFit'
$lg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0,0),(New-Object System.Drawing.Point 320,180),([System.Drawing.ColorTranslator]::FromHtml('#6a22e0')),([System.Drawing.ColorTranslator]::FromHtml('#140d26'))
$g.FillRectangle($lg,0,0,320,180)
$glow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(90,212,42,142)); $g.FillEllipse($glow,180,-80,220,200)
Draw-Tile $g 18 40 100
$f1 = New-Object System.Drawing.Font 'Segoe UI Black',34,([System.Drawing.FontStyle]::Bold),([System.Drawing.GraphicsUnit]::Pixel)
$f2 = New-Object System.Drawing.Font 'Segoe UI Black',26,([System.Drawing.FontStyle]::Bold),([System.Drawing.GraphicsUnit]::Pixel)
$g.DrawString('DODGE',$f1,(New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)),130,48)
$g.DrawString('the X',$f2,(New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#ffc83d'))),132,88)
$b.Save("$root\android\res\drawable-xhdpi\banner.png",[System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()
Write-Output 'icons done'
