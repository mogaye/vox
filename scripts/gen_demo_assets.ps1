param(
  [Parameter(Mandatory=$true)][string]$OutDir
)

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Speech

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

function Save-Jpg($bmp, $path) {
  $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
  $encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
  $encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 90L)
  $bmp.Save($path, $codec, $encParams)
  $bmp.Dispose()
}

function Save-Png($bmp, $path) {
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

function New-Avatar([string]$file, [string]$initials, [string]$c1, [string]$c2) {
  $bmp = New-Object System.Drawing.Bitmap 320, 320
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $rect = New-Object System.Drawing.Rectangle 0, 0, 320, 320
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.ColorTranslator]::FromHtml($c1), [System.Drawing.ColorTranslator]::FromHtml($c2), 45)
  $g.FillRectangle($brush, $rect)
  $orb = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(45, 255, 255, 255))
  $g.FillEllipse($orb, 160, -40, 210, 210)
  $g.FillEllipse($orb, -60, 170, 180, 180)
  $font = New-Object System.Drawing.Font('Segoe UI', 102, [System.Drawing.FontStyle]::Bold)
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = 'Center'
  $sf.LineAlignment = 'Center'
  $txtBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $g.DrawString($initials, $font, $txtBrush, [System.Drawing.RectangleF]::new(0, 0, 320, 320), $sf)
  $g.Dispose()
  Save-Png $bmp $file
}

function New-Cover([string]$file, [string]$c1, [string]$c2, [string]$c3) {
  $bmp = New-Object System.Drawing.Bitmap 1200, 400
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $rect = New-Object System.Drawing.Rectangle 0, 0, 1200, 400
  $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.ColorTranslator]::FromHtml($c1), [System.Drawing.ColorTranslator]::FromHtml($c2), 20)
  $g.FillRectangle($brush, $rect)
  $accent = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(95, [System.Drawing.ColorTranslator]::FromHtml($c3)))
  $g.FillEllipse($accent, 680, -120, 560, 560)
  $g.FillEllipse($accent, -140, 160, 420, 420)
  $g.Dispose()
  Save-Jpg $bmp $file
}

function New-LandscapePhoto([string]$file, [string]$skyTop, [string]$skyBot, [string]$sunColor, [string]$hill1, [string]$hill2) {
  $bmp = New-Object System.Drawing.Bitmap 1200, 800
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $skyRect = New-Object System.Drawing.Rectangle 0, 0, 1200, 800
  $skyBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($skyRect, [System.Drawing.ColorTranslator]::FromHtml($skyTop), [System.Drawing.ColorTranslator]::FromHtml($skyBot), 90)
  $g.FillRectangle($skyBrush, $skyRect)

  $sunGlow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(70, [System.Drawing.ColorTranslator]::FromHtml($sunColor)))
  $g.FillEllipse($sunGlow, 410, 150, 380, 380)
  $sunBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($sunColor))
  $g.FillEllipse($sunBrush, 490, 230, 220, 220)

  $pts1 = [System.Drawing.Point[]]@(
    (New-Object System.Drawing.Point 0, 520),
    (New-Object System.Drawing.Point 280, 430),
    (New-Object System.Drawing.Point 640, 500),
    (New-Object System.Drawing.Point 960, 410),
    (New-Object System.Drawing.Point 1200, 490),
    (New-Object System.Drawing.Point 1200, 800),
    (New-Object System.Drawing.Point 0, 800)
  )
  $h1Brush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($hill1))
  $g.FillPolygon($h1Brush, $pts1)

  $pts2 = [System.Drawing.Point[]]@(
    (New-Object System.Drawing.Point 0, 610),
    (New-Object System.Drawing.Point 340, 560),
    (New-Object System.Drawing.Point 760, 640),
    (New-Object System.Drawing.Point 1200, 550),
    (New-Object System.Drawing.Point 1200, 800),
    (New-Object System.Drawing.Point 0, 800)
  )
  $h2Brush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($hill2))
  $g.FillPolygon($h2Brush, $pts2)
  $g.Dispose()
  Save-Jpg $bmp $file
}

function New-NightStreetPhoto([string]$file) {
  $bmp = New-Object System.Drawing.Bitmap 1080, 1080
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $rect = New-Object System.Drawing.Rectangle 0, 0, 1080, 1080
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.ColorTranslator]::FromHtml('#0B132B'), [System.Drawing.ColorTranslator]::FromHtml('#1C2541'), 90)
  $g.FillRectangle($bg, $rect)

  $bBrush1 = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#0A0E1A'))
  $g.FillRectangle($bBrush1, 40, 180, 240, 720)
  $g.FillRectangle($bBrush1, 320, 110, 290, 790)
  $g.FillRectangle($bBrush1, 660, 240, 360, 660)

  $winAmber = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, 255, 183, 77))
  $winCyan = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(190, 56, 189, 248))
  for ($y = 230; $y -lt 620; $y += 58) {
    $g.FillRectangle($winAmber, 75, $y, 38, 28)
    $g.FillRectangle($winCyan, 150, $y, 38, 28)
    $g.FillRectangle($winCyan, 360, $y, 44, 28)
    $g.FillRectangle($winAmber, 450, $y, 44, 28)
    $g.FillRectangle($winAmber, 710, $y + 50, 54, 30)
  }
  $road = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#080B12'))
  $g.FillRectangle($road, 0, 760, 1080, 320)
  $refl1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(110, 251, 146, 60))
  $refl2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(110, 56, 189, 248))
  $g.FillEllipse($refl1, 160, 810, 280, 90)
  $g.FillEllipse($refl2, 540, 840, 360, 110)
  $g.Dispose()
  Save-Jpg $bmp $file
}

function New-Poster([string]$file, [string]$badge, [string]$title, [string]$subtitle, [string]$footer, [string]$c1, [string]$c2, [string]$accentHex) {
  $bmp = New-Object System.Drawing.Bitmap 900, 1200
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  $rect = New-Object System.Drawing.Rectangle 0, 0, 900, 1200
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.ColorTranslator]::FromHtml($c1), [System.Drawing.ColorTranslator]::FromHtml($c2), 55)
  $g.FillRectangle($bg, $rect)

  $accent = [System.Drawing.ColorTranslator]::FromHtml($accentHex)
  $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(120, $accent), 4)
  $g.DrawEllipse($ringPen, 160, 180, 580, 580)
  $g.DrawEllipse($ringPen, 240, 260, 420, 420)
  $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(75, $accent))
  $g.FillEllipse($glow, 310, 330, 280, 280)

  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(110, 255, 255, 255), 3)
  $g.DrawRectangle($borderPen, 38, 38, 824, 1124)

  $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
  $accBrush = New-Object System.Drawing.SolidBrush($accent)
  $grayBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 235, 235, 245))

  $fBadge = New-Object System.Drawing.Font('Segoe UI', 22, [System.Drawing.FontStyle]::Bold)
  $fTitle = New-Object System.Drawing.Font('Segoe UI', 58, [System.Drawing.FontStyle]::Bold)
  $fSub = New-Object System.Drawing.Font('Segoe UI', 26, [System.Drawing.FontStyle]::Regular)
  $fFoot = New-Object System.Drawing.Font('Segoe UI', 20, [System.Drawing.FontStyle]::Bold)

  $g.DrawString($badge.ToUpper(), $fBadge, $accBrush, [System.Drawing.RectangleF]::new(80, 95, 740, 50))
  $g.DrawString($title, $fTitle, $white, [System.Drawing.RectangleF]::new(80, 520, 740, 260))
  $g.DrawString($subtitle, $fSub, $grayBrush, [System.Drawing.RectangleF]::new(80, 800, 740, 180))
  $g.DrawString($footer, $fFoot, $accBrush, [System.Drawing.RectangleF]::new(80, 1060, 740, 60))
  $g.Dispose()
  Save-Png $bmp $file
}

function New-VoiceMp3([string]$mp3Path, [string]$voicePattern, [string]$text, [int]$fallbackFreq) {
  $wavPath = [System.IO.Path]::ChangeExtension($mp3Path, '.wav')
  $spoke = $false
  try {
    $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $match = $synth.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like $voicePattern } | Select-Object -First 1
    if ($match) { $synth.SelectVoice($match.VoiceInfo.Name) }
    $synth.SetOutputToWaveFile($wavPath)
    $synth.Speak($text)
    $synth.SetOutputToNull()
    $synth.Dispose()
    $spoke = $true
  } catch {
    $spoke = $false
  }
  if ($spoke -and (Test-Path $wavPath)) {
    ffmpeg -y -v error -i $wavPath -c:a libmp3lame -q:a 3 $mp3Path
    Remove-Item $wavPath -Force -ErrorAction SilentlyContinue
  } else {
    ffmpeg -y -v error -f lavfi -i "sine=frequency=${fallbackFreq}:duration=5" -c:a libmp3lame -q:a 3 $mp3Path
  }
}

# 10 Avatars
New-Avatar (Join-Path $OutDir 'av_camille.png') 'CL' '#852BFF' '#20D9FF'
New-Avatar (Join-Path $OutDir 'av_tarek.png') 'TB' '#0F7B5F' '#20D9FF'
New-Avatar (Join-Path $OutDir 'av_elena.png') 'ER' '#D97706' '#EC4899'
New-Avatar (Join-Path $OutDir 'av_kenji.png') 'KT' '#1D4ED8' '#38BDF8'
New-Avatar (Join-Path $OutDir 'av_amina.png') 'AD' '#9333EA' '#F59E0B'
New-Avatar (Join-Path $OutDir 'av_lucas.png') 'LM' '#059669' '#315BFF'
New-Avatar (Join-Path $OutDir 'av_sofia.png') 'SM' '#E11D48' '#FB923C'
New-Avatar (Join-Path $OutDir 'av_noah.png') 'NR' '#0EA5E9' '#6366F1'
New-Avatar (Join-Path $OutDir 'av_leila.png') 'LM' '#B45309' '#10B981'
New-Avatar (Join-Path $OutDir 'av_hugo.png') 'HC' '#2563EB' '#14B8A6'

# Bannières de profil
New-Cover (Join-Path $OutDir 'cov_camille.jpg') '#12121D' '#315BFF' '#20D9FF'
New-Cover (Join-Path $OutDir 'cov_tarek.jpg') '#064E3B' '#0F172A' '#34D399'
New-Cover (Join-Path $OutDir 'cov_elena.jpg') '#4C1D95' '#9D174D' '#FBBF24'

# Photos naturelles
New-LandscapePhoto (Join-Path $OutDir 'ph_dunes.jpg') '#1E3A8A' '#FB923C' '#FDE047' '#B45309' '#78350F'
New-LandscapePhoto (Join-Path $OutDir 'ph_fjord.jpg') '#0F172A' '#0E7490' '#34D399' '#1E293B' '#090D16'
New-LandscapePhoto (Join-Path $OutDir 'ph_ocean.jpg') '#0C4A6E' '#38BDF8' '#FFFFFF' '#0369A1' '#075985'
New-NightStreetPhoto (Join-Path $OutDir 'ph_night.jpg')

# Posters / Affiches
New-Poster (Join-Path $OutDir 'poster_festival.png') 'FESTIVAL INTERNATIONAL VOX' 'Nuit des Ondes Libres' 'Creations sonores, lectures publiques et performances live à Lyon.' 'SAMEDI 24 MAI · 20H30 · ENTREE LIBRE' '#0B0F1F' '#1E1B4B' '#20D9FF'
New-Poster (Join-Path $OutDir 'poster_typo.png') 'EXPOSITION DESIGN & SON' 'Formes & Typographie' 'Rencontre entre affiches contemporaines et paysages acoustiques.' 'MILAN · GALERIE MONOLITHE · MAI 2026' '#2A0F18' '#581C87' '#FBBF24'
New-Poster (Join-Path $OutDir 'poster_archi.png') 'CYCLE CONFERENCES' 'Lumiere & Espace' 'Comment l architecture sculpte notre ecoute du monde urbain.' 'BERLIN · FORUM NORD · JUIN 2026' '#052E16' '#0F172A' '#34D399'

# Pochettes audio VOX
New-Avatar (Join-Path $OutDir 'aud_cov_1.png') 'VOX' '#0C4A6E' '#0F7B5F'
New-Avatar (Join-Path $OutDir 'aud_cov_2.png') 'KY' '#1E293B' '#D97706'

# Pistes audio VOX
New-VoiceMp3 (Join-Path $OutDir 'aud_chronique.mp3') 'fr*' "Bonjour la communauté VOX ! Voici une chronique test sur le pouvoir de l écoute attentive et du partage créatif." 440
New-VoiceMp3 (Join-Path $OutDir 'aud_poeme.mp3') 'fr*' "Sous le ciel immense d Atlantique, chaque voix porte une mémoire et éclaire l horizon de ceux qui écoutent." 494
New-VoiceMp3 (Join-Path $OutDir 'aud_kyoto.mp3') 'en*' "Early morning field note from Kyoto. Quiet temples, gentle breeze, and pure acoustic calm." 523
ffmpeg -y -v error -f lavfi -i "sine=frequency=220:duration=8" -f lavfi -i "sine=frequency=329.63:duration=8" -filter_complex "[0:a][1:a]amix=inputs=2:weights=1 0.7,afade=t=in:d=0.6,afade=t=out:st=6.5:d=1.5" -c:a libmp3lame -q:a 3 (Join-Path $OutDir 'aud_ambient.mp3')
