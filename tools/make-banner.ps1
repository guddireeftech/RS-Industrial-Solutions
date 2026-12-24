# Regenerates www.swiftpack.in/gifs/banner.jpg (1200x180, used by every legacy
# inner page) as a clean RS banner: black-to-red gradient, RS logo medallion,
# company name + tagline + phones. The old file had a tiny, unreadable
# secondary-line thumbnail on the right. Original is kept as banner-old.jpg.
# Run: powershell -ExecutionPolicy Bypass -File tools/make-banner.ps1
Add-Type -AssemblyName System.Drawing

$site = Join-Path $PSScriptRoot "..\www.swiftpack.in"
$out  = Join-Path $site "gifs\banner.jpg"
$old  = Join-Path $site "gifs\banner-old.jpg"
if (-not (Test-Path $old)) { Copy-Item $out $old; Write-Output "backup: $old" }

$bmp = New-Object System.Drawing.Bitmap 1200, 180
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

# background: black -> deep red gradient
$rect = New-Object System.Drawing.Rectangle 0, 0, 1200, 180
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect,
  ([System.Drawing.Color]::FromArgb(22, 22, 26)),
  ([System.Drawing.Color]::FromArgb(181, 18, 34)), 18
$g.FillRectangle($bg, $rect)

# gold diagonal swoosh (echoes the original banner)
$goldPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(245, 197, 66)), 5
$g.DrawLine($goldPen, 700, 182, 1200, 52)
$redPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(120, 10, 22)), 14
$g.DrawLine($redPen, 716, 182, 1200, 68)

# logo medallion (circular crop of rs-logo.png with white ring)
$logo = [System.Drawing.Image]::FromFile((Join-Path $site "gifs\rs-logo.png"))
$circle = New-Object System.Drawing.Rectangle 26, 15, 150, 150
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddEllipse($circle)
$state = $g.Save()
$g.SetClip($path)
$g.DrawImage($logo, $circle)
$g.Restore($state)
$ringPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 3
$g.DrawEllipse($ringPen, $circle)

# text block
$fmt = New-Object System.Drawing.StringFormat
$fmt.FormatFlags = [System.Drawing.StringFormatFlags]::NoWrap
$white = [System.Drawing.Color]::White
$gold  = [System.Drawing.Color]::FromArgb(245, 197, 66)

$f1 = New-Object System.Drawing.Font("Arial", 39, [System.Drawing.FontStyle]::Bold)
$f2 = New-Object System.Drawing.Font("Arial", 18, [System.Drawing.FontStyle]::Bold)
$f3 = New-Object System.Drawing.Font("Arial", 17, [System.Drawing.FontStyle]::Regular)
$f4 = New-Object System.Drawing.Font("Arial", 16, [System.Drawing.FontStyle]::Regular)

$g.DrawString("RS INDUSTRIAL SOLUTIONS", $f1, (New-Object System.Drawing.SolidBrush $white), 200, 20, $fmt)
$g.DrawString("SALES, SERVICE & MANUFACTURING  |  MADE IN INDIA", $f2, (New-Object System.Drawing.SolidBrush $gold), 202, 76, $fmt)
$g.DrawString("Complete Packaging Solutions with Onsite Part Replacement Warranty", $f3, (New-Object System.Drawing.SolidBrush $white), 202, 106, $fmt)
$g.DrawString("Tel: 9582878796, 9818258113   |   www.rsindustrialsolutions.in", $f4, (New-Object System.Drawing.SolidBrush $white), 202, 136, $fmt)

# save as JPEG quality 90
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$q = [System.Drawing.Imaging.Encoder]::Quality
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter $q, 90L
$bmp.Save($out, $codec, $params)

$g.Dispose(); $bmp.Dispose(); $logo.Dispose()
Write-Output ("wrote {0} ({1} KB)" -f $out, [math]::Round((Get-Item $out).Length / 1KB, 1))
