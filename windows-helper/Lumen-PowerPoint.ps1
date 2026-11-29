#requires -Version 5.1
param([string]$SiteUrl = 'https://lumen-church-283052.netlify.app', [switch]$SelfTest)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# Only our slideshow window is moved/hidden. Never send global keystrokes, run
# uploaded macros, invoke a shell command from a request, or close other documents.
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class LumenWindow {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT point);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
  public static bool CoversPoint(IntPtr hwnd, int x, int y) {
    POINT point = new POINT(); point.X = x; point.Y = y;
    return GetAncestor(WindowFromPoint(point), 2) == GetAncestor(hwnd, 2);
  }
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int command);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hgt, uint flags);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int index);
  [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h, int index, int value);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
}
'@

$Port = 47631
$MaxBytes = 250MB
$AllowedOrigins = @('http://127.0.0.1:4173', 'http://localhost:4173', 'http://127.0.0.1:5173', 'http://localhost:5173')
$site = [Uri]$SiteUrl
if ($site.Scheme -ne 'https' -or $site.AbsolutePath -ne '/' -or $site.Query -or $site.Fragment -or $site.UserInfo) { throw 'SiteUrl debe ser el origen HTTPS exacto del sitio, sin ruta ni credenciales.' }
$AllowedOrigins += $site.GetLeftPart([UriPartial]::Authority)
$Root = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'LumenChurch\PowerPoint'
$Cache = Join-Path $Root 'presentaciones'
$script:App = $null
$script:Decks = @{}
$script:Show = $null
$script:CurrentDeck = ''
$script:Visible = $false
$script:Owner = ''
$script:LastSeen = [DateTime]::UtcNow
$script:PausedPlayers = @()
$script:Monitor = ''
$script:Stage = 'INICIO'
$script:Responses = @{}
$script:ResponseOrder = New-Object 'System.Collections.Generic.Queue[string]'

function Read-SafeXml([IO.Stream]$Stream) {
  $settings = New-Object Xml.XmlReaderSettings
  $settings.DtdProcessing = [Xml.DtdProcessing]::Prohibit
  $settings.XmlResolver = $null
  $settings.MaxCharactersInDocument = 5MB
  $reader = [Xml.XmlReader]::Create($Stream, $settings)
  try { $doc = New-Object Xml.XmlDocument; $doc.XmlResolver = $null; $doc.Load($reader); return ,$doc }
  finally { $reader.Dispose() }
}

function Test-Pptx([byte[]]$Bytes) {
  if ($Bytes.Length -lt 4 -or $Bytes.Length -gt $MaxBytes -or $Bytes[0] -ne 80 -or $Bytes[1] -ne 75) { throw 'Selecciona un PPTX valido de hasta 250 MB.' }
  $memory = New-Object IO.MemoryStream(,$Bytes)
  $zip = $null
  try {
    $zip = New-Object IO.Compression.ZipArchive($memory, [IO.Compression.ZipArchiveMode]::Read)
    if ($zip.Entries.Count -gt 10000) { throw 'El PPTX contiene demasiados archivos internos.' }
    $names = @{}; [long]$total = 0
    foreach ($entry in $zip.Entries) {
      $name = $entry.FullName
      if ($names.ContainsKey($name) -or $name -match '(^/|\\|(^|/)\.\.(/|$))') { throw 'El PPTX tiene rutas internas no validas.' }
      $names[$name] = $true; $total += $entry.Length
      if ($total -gt 1GB -or $entry.Length -gt 250MB) { throw 'El PPTX descomprimido supera el limite seguro.' }
      if ($name -match '(?i)(vbaProject|activeX/|embeddings/|customUI/|\.exe$|\.dll$|\.ps1$|\.cmd$)') { throw 'No se admiten macros, controles ActiveX ni objetos OLE. Guarda una copia PPTX sin esos elementos.' }
      if ($name -match '(?i)(\.xml$|\.rels$)') {
        if ($entry.Length -gt 5MB) { throw 'Un XML del PPTX supera el limite seguro.' }
        $stream = $entry.Open()
        try {
          $doc = Read-SafeXml $stream
          if ($name -match '(?i)\.rels$') {
            if ($doc.SelectNodes('//*[local-name()="Relationship" and translate(@TargetMode,"EXTERNAL","external")="external"]').Count -gt 0) { throw 'El PPTX tiene enlaces externos. Incrusta los medios y retira hipervinculos externos en una copia antes de importarla.' }
          }
          if ($name -eq '[Content_Types].xml') {
            if ($doc.OuterXml -match '(?i)(macroEnabled|vbaProject|oleObject|activeX)') { throw 'El contenido no es un PPTX sin macros.' }
            if ($doc.OuterXml -notmatch 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main\+xml') { throw 'El archivo no es una presentacion PPTX estandar.' }
          }
        } finally { $stream.Dispose() }
      }
    }
    if (!$names.ContainsKey('[Content_Types].xml') -or !$names.ContainsKey('ppt/presentation.xml')) { throw 'Faltan partes obligatorias del PPTX.' }
  } finally { if ($zip) { $zip.Dispose() }; $memory.Dispose() }
}

function Get-Sha([byte[]]$Bytes) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return ([BitConverter]::ToString($sha.ComputeHash($Bytes))).Replace('-', '').ToLowerInvariant() }
  finally { $sha.Dispose() }
}

function Get-PowerPoint {
  if (!$script:App) {
    try { $script:App = New-Object -ComObject PowerPoint.Application }
    catch { throw 'No se pudo abrir PowerPoint. Comprueba que esta instalado, activado y puede presentar con F5.' }
  }
  return $script:App
}

function Open-Deck([string]$Id) {
  if ($Id -notmatch '^[a-f0-9]{64}$') { throw 'Identificador de presentacion no valido.' }
  if ($script:Decks.ContainsKey($Id)) { return $script:Decks[$Id] }
  $path = Join-Path $Cache ($Id + '.pptx')
  if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw 'Falta el PPTX en esta Windows. Vuelve a importar el archivo original desde Lumen.' }
  $bytes = [IO.File]::ReadAllBytes($path)
  if ((Get-Sha $bytes) -ne $Id) { throw 'La copia local del PPTX cambio. No se abrira.' }
  Test-Pptx $bytes
  $app = Get-PowerPoint
  $security = $app.AutomationSecurity
  try {
    $app.AutomationSecurity = 3 # msoAutomationSecurityForceDisable
    $presentation = $app.Presentations.Open($path, -1, 0, 0) # ReadOnly, not Untitled, no edit window
  } finally { $app.AutomationSecurity = $security }
  if ($presentation.Slides.Count -lt 1 -or $presentation.Slides.Count -gt 80) { $presentation.Close(); throw 'Se admiten entre 1 y 80 diapositivas.' }
  $slides = @()
  for ($i = 1; $i -le $presentation.Slides.Count; $i++) {
    if ($presentation.Slides.Item($i).SlideShowTransition.Hidden -ne -1) { $slides += $i }
  }
  if ($slides.Count -eq 0) { $presentation.Close(); throw 'Todas las diapositivas estan ocultas.' }
  $deck = @{ Presentation = $presentation; Slides = $slides }
  $script:Decks[$Id] = $deck
  return $deck
}

function Pause-Players {
  if (!$script:Show) { return }
  foreach ($shape in $script:Show.View.Slide.Shapes) {
    if ($shape.Type -eq 16) {
      try { $player = $script:Show.View.Player($shape.Id); if ($player.State -eq 0) { $player.Pause(); if ($script:PausedPlayers -notcontains $shape.Id) { $script:PausedPlayers += $shape.Id } } } catch { } # ppPlaying = 0
    }
  }
}
function Resume-Players {
  foreach ($id in $script:PausedPlayers) { try { $script:Show.View.Player($id).Play() } catch { } }
  $script:PausedPlayers = @()
}
function Hide-Show {
  if ($script:Show) { Pause-Players; $script:Show.View.State = 2; [void][LumenWindow]::ShowWindow([IntPtr]$script:Show.HWND, 0) }
  if ($script:Show -and [LumenWindow]::IsWindowVisible([IntPtr]$script:Show.HWND)) { throw 'PowerPoint no confirmo que su ventana se oculto. Pulsa Esc en PowerPoint antes de cambiar a Biblia.' }
  $script:Visible = $false
}
function Black-Show {
  if ($script:Show) { Pause-Players; $script:Show.View.State = 3 }
}
function Stop-Show {
  if ($script:Show) { $script:Show.View.Exit(); $script:Show = $null }
  $script:CurrentDeck = ''; $script:Visible = $false; $script:PausedPlayers = @()
  $script:Monitor = ''
}
function Get-ProjectorScreen([string]$Monitor) {
  return [Windows.Forms.Screen]::AllScreens | Where-Object { $_.DeviceName -ceq $Monitor } | Select-Object -First 1
}
function Get-ShowWindowState {
  if (!$script:Show) { return @{ visible = $false; monitor = '' } }
  $hwnd = [IntPtr]$script:Show.HWND
  return @{ visible = ([LumenWindow]::IsWindowVisible($hwnd) -and ![LumenWindow]::IsIconic($hwnd)); monitor = [Windows.Forms.Screen]::FromHandle($hwnd).DeviceName }
}
function Confirm-ShowWindow([string]$Monitor) {
  $window = Get-ShowWindowState
  if (!$window.visible) { throw 'La ventana de PowerPoint no esta visible. Revisa PowerPoint en Windows y pulsa Reanudar PowerPoint.' }
  if ($window.monitor -cne $Monitor) { throw 'PowerPoint no quedo en el proyector elegido. Revisa Extender y selecciona la pantalla correcta.' }
}
function Activate-Show {
  # Activate the actual slideshow, not the editor. Do not immediately restore
  # browser focus: that could deactivate the show before its effects execute.
  $script:Show.Activate()
}
function Get-Status {
  $slide = 0; $click = 0; $count = 0
  if ($script:Show) {
    try { $slide = [int]$script:Show.View.Slide.SlideIndex; $click = [int]$script:Show.View.GetClickIndex(); $count = [int]$script:Show.View.GetClickCount() }
    catch { $script:Show = $null; $script:CurrentDeck = ''; $script:Visible = $false }
  }
  $monitors = @([Windows.Forms.Screen]::AllScreens | ForEach-Object { @{ id = $_.DeviceName; label = ('{0} - {1} x {2}{3}' -f $_.DeviceName, $_.Bounds.Width, $_.Bounds.Height, $(if ($_.Primary) { ' (principal)' } else { '' })); primary = $_.Primary } })
  $window = Get-ShowWindowState
  return @{ protocol = 1; helperRevision = 3; computerId = $script:ComputerId; monitors = $monitors; monitorId = $window.monitor; visible = [bool]($script:Visible -and $window.visible); black = [bool]($script:Show -and $script:Show.View.State -eq 3); deckId = $script:CurrentDeck; slide = $slide; click = $click; clickCount = $count }
}

function Show-Deck([string]$Id, [int]$Slide, [string]$Monitor) {
  $script:Stage = 'PPTX-PANTALLA'
  $screen = Get-ProjectorScreen $Monitor
  if (!$screen) { throw 'La pantalla seleccionada ya no esta conectada. Selecciona el proyector otra vez.' }
  $script:Stage = 'PPTX-ABRIR'
  $deck = Open-Deck $Id
  if ($deck.Slides -notcontains $Slide) { throw 'La diapositiva no existe o esta oculta.' }
  $resetSlide = $false
  if (!$script:Show -or $script:CurrentDeck -ne $Id) {
    Stop-Show
    $script:Stage = 'PPTX-CONFIGURAR'
    $settings = $deck.Presentation.SlideShowSettings
    $settings.ShowType = 2 # ppShowTypeWindow: owned window positioned on the chosen display
    $settings.ShowScrollbar = 0
    $settings.ShowWithAnimation = -1
    $settings.ShowWithNarration = -1
    $settings.ShowPresenterView = 0
    $settings.AdvanceMode = 1 # ppSlideShowManualAdvance, no accidental timed slide skips
    $settings.LoopUntilStopped = 0
    $settings.RangeType = 1
    $script:Stage = 'PPTX-INICIAR'
    $script:Show = $settings.Run()
    $script:CurrentDeck = $Id
    $resetSlide = $true
  } elseif ([int]$script:Show.View.Slide.SlideIndex -ne $Slide) {
    $resetSlide = $true
  }
  $script:Stage = 'PPTX-MOSTRAR'
  $hwnd = [IntPtr]$script:Show.HWND
  # Restore a minimized show before positioning it. SW_SHOWNOACTIVATE alone
  # could leave a minimized window minimized while reporting logical success.
  [void][LumenWindow]::ShowWindow($hwnd, 9) # SW_RESTORE
  $style = [LumenWindow]::GetWindowLong($hwnd, -16)
  [void][LumenWindow]::SetWindowLong($hwnd, -16, ($style -band (-bnot 0x00CF0000)))
  if (![LumenWindow]::SetWindowPos($hwnd, [IntPtr](-1), $screen.Bounds.X, $screen.Bounds.Y, $screen.Bounds.Width, $screen.Bounds.Height, 0x0060)) { throw 'No se pudo colocar PowerPoint en el proyector. Revisa las pantallas y pulsa Esc en PowerPoint.' }
  Activate-Show
  $script:Show.View.State = 1
  if ($resetSlide) { $script:Show.View.GotoSlide($Slide, -1); $script:PausedPlayers = @() }
  Resume-Players
  # Activation can reorder windows. Reassert the slideshow above the browser,
  # then test the projector center instead of trusting IsWindowVisible alone.
  [void][LumenWindow]::SetForegroundWindow($hwnd)
  [void][LumenWindow]::SetWindowPos($hwnd, [IntPtr](-1), $screen.Bounds.X, $screen.Bounds.Y, $screen.Bounds.Width, $screen.Bounds.Height, 0x0060)
  $covered = $false
  for ($attempt = 0; $attempt -lt 10; $attempt++) {
    [Windows.Forms.Application]::DoEvents()
    $covered = [LumenWindow]::CoversPoint($hwnd, [int]($screen.Bounds.X + $screen.Bounds.Width / 2), [int]($screen.Bounds.Y + $screen.Bounds.Height / 2))
    if ($covered) { break }
    Start-Sleep -Milliseconds 50
  }
  if (!$covered) { throw 'Otra ventana esta cubriendo PowerPoint en el proyector. Sal de pantalla completa en la salida de Lumen y pulsa Proyectar otra vez. Revisa tambien la pantalla seleccionada.' }
  Confirm-ShowWindow $Monitor
  $script:Monitor = $Monitor
  $script:Visible = $true
}

function Step-Show([int]$Direction) {
  if (!$script:Show -or !$script:Visible -or $script:Show.View.State -ne 1) { throw 'Pulsa Proyectar antes de avanzar PowerPoint.' }
  $script:Stage = 'PPTX-ANIMACION'
  Confirm-ShowWindow $script:Monitor
  Activate-Show
  $view = $script:Show.View
  $index = [int]$view.GetClickIndex(); $count = [int]$view.GetClickCount()
  $slides = $script:Decks[$script:CurrentDeck].Slides
  $position = [Array]::IndexOf($slides, [int]$view.Slide.SlideIndex)
  if ($position -lt 0) { throw 'La diapositiva actual no pertenece al recorrido de Lumen. Vuelve a proyectar una miniatura.' }
  if ($Direction -gt 0) {
    if ($count -gt 0 -and $index -lt $count) { $view.GotoClick([Math]::Max(0, $index) + 1) }
    elseif ($position -lt $slides.Count - 1) { $view.GotoSlide($slides[$position + 1], -1) }
    # Last slide remains visible; never fall through into another service item.
  } else {
    if ($index -gt 0) { $view.GotoClick($index - 1) }
    elseif ($position -gt 0) { $view.GotoSlide($slides[$position - 1], -1) }
  }
}

function Import-Deck([byte[]]$Bytes) {
  if ($script:Visible) { throw 'Proyecta un texto o PDF antes de importar otro PPTX.' }
  Test-Pptx $Bytes
  $id = Get-Sha $Bytes
  $path = Join-Path $Cache ($id + '.pptx')
  if (!(Test-Path -LiteralPath $path)) { [IO.File]::WriteAllBytes($path, $Bytes) }
  $deck = Open-Deck $id
  $temp = Join-Path $Root ('miniaturas-' + [Guid]::NewGuid().ToString('N'))
  [void][IO.Directory]::CreateDirectory($temp)
  $images = @(); [long]$total = 0
  try {
    $ratio = $deck.Presentation.PageSetup.SlideWidth / $deck.Presentation.PageSetup.SlideHeight
    $width = [int][Math]::Min(1920, [Math]::Round(1080 * $ratio)); $height = [int][Math]::Round($width / $ratio)
    if ($height -gt 1920) { $height = 1920; $width = [int][Math]::Round($height * $ratio) }
    if ($width -lt 1 -or $height -lt 1) { throw 'La presentacion tiene dimensiones no validas.' }
    foreach ($number in $deck.Slides) {
      $jpeg = Join-Path $temp ($number.ToString() + '.jpg')
      $deck.Presentation.Slides.Item($number).Export($jpeg, 'JPG', $width, $height)
      $data = [IO.File]::ReadAllBytes($jpeg); $total += $data.Length
      if ($data.Length -gt 8MB -or $total -gt 250MB) { throw 'Las miniaturas ocupan demasiado espacio. Divide la presentacion.' }
      $images += @{ number = $number; data = [Convert]::ToBase64String($data) }
      [Windows.Forms.Application]::DoEvents()
    }
    return @{ nativePowerPoint = @{ deckId = $id; computerId = $script:ComputerId }; slides = $images; warnings = @('PowerPoint reproduce el original; estas miniaturas son estaticas. Los medios vinculados, macros y objetos OLE no se admiten.', 'Guarda el .pptx original aparte. Los respaldos de Lumen no incluyen el archivo guardado por el auxiliar.') }
  } finally {
    # Only the fresh, private thumbnail directory created above is removed.
    if ([IO.Directory]::Exists($temp)) { [IO.Directory]::Delete($temp, $true) }
  }
}

function Read-Http([IO.Stream]$Stream) {
  $header = New-Object 'System.Collections.Generic.List[byte]'
  while ($header.Count -lt 16384) {
    $value = $Stream.ReadByte(); if ($value -lt 0) { throw 'Solicitud incompleta.' }; $header.Add([byte]$value)
    $n = $header.Count
    if ($n -ge 4 -and $header[$n-4] -eq 13 -and $header[$n-3] -eq 10 -and $header[$n-2] -eq 13 -and $header[$n-1] -eq 10) { break }
  }
  if ($header.Count -ge 16384) { throw 'Cabeceras demasiado grandes.' }
  $lines = [Text.Encoding]::ASCII.GetString($header.ToArray()).Split(@("`r`n"), [StringSplitOptions]::None)
  if ($lines[0] -notmatch '^(POST|OPTIONS) (/connect|/status|/command|/import|/disconnect) HTTP/1\.[01]$') { throw 'Ruta o metodo no admitido.' }
  $method = $Matches[1]; $path = $Matches[2]; $headers = @{}
  for ($i = 1; $i -lt $lines.Length; $i++) {
    if (!$lines[$i]) { continue }
    if ($lines[$i] -notmatch '^([A-Za-z0-9-]+):[ \t]*(.*)$') { throw 'Cabecera no valida.' }
    $key = $Matches[1].ToLowerInvariant(); if ($headers.ContainsKey($key)) { throw 'Cabecera duplicada.' }; $headers[$key] = $Matches[2].Trim()
  }
  if ($headers['host'] -cne ('127.0.0.1:' + $Port)) { throw 'Host no permitido.' }
  if ($AllowedOrigins -cnotcontains $headers['origin']) { throw 'Origen no autorizado.' }
  if ($headers.ContainsKey('transfer-encoding')) { throw 'No se admite transferencia fragmentada.' }
  if ($method -eq 'OPTIONS') { return @{ Method = $method; Path = $path; Headers = $headers; Bytes = [byte[]]@() } }
  # Authenticate BEFORE allocating or reading an upload body.
  if ($headers['x-lumen-token'] -cne $script:Token) { throw 'Codigo incorrecto. Copia el codigo de esta sesion del auxiliar.' }
  if ($headers['x-lumen-client'] -notmatch '^[a-f0-9-]{36}$' -or $headers['x-lumen-request'] -notmatch '^[a-f0-9-]{36}$') { throw 'Identificador de sesion no valido.' }
  [long]$length = 0
  if (![long]::TryParse($headers['content-length'], [ref]$length) -or $length -lt 0 -or $length -gt $(if ($path -eq '/import') { $MaxBytes } else { 4096 })) { throw 'Tamano de solicitud no admitido.' }
  $expectedType = $(if ($path -eq '/import') { 'application/octet-stream' } else { 'application/json' })
  if ($headers['content-type'] -cne $expectedType) { throw 'Tipo de contenido no admitido.' }
  $bytes = New-Object byte[] ([int]$length); $offset = 0
  while ($offset -lt $length) { $read = $Stream.Read($bytes, $offset, [int]$length - $offset); if ($read -le 0) { throw 'El archivo llego incompleto.' }; $offset += $read }
  return @{ Method = $method; Path = $path; Headers = $headers; Bytes = $bytes }
}

function Send-Http([IO.Stream]$Stream, [int]$Code, $Payload, [string]$Origin) {
  $json = ConvertTo-Json -InputObject $Payload -Depth 12 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $header = "HTTP/1.1 $Code Result`r`nContent-Type: application/json; charset=utf-8`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`n"
  if ($AllowedOrigins -ccontains $Origin) { $header += "Access-Control-Allow-Origin: $Origin`r`nVary: Origin`r`nAccess-Control-Allow-Methods: POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type, X-Lumen-Token, X-Lumen-Client, X-Lumen-Request`r`nAccess-Control-Allow-Private-Network: true`r`n" }
  $head = [Text.Encoding]::ASCII.GetBytes($header + "`r`n")
  $Stream.Write($head, 0, $head.Length); $Stream.Write($bytes, 0, $bytes.Length); $Stream.Flush()
}

function Handle-Request($Request) {
  $script:Stage = 'SOLICITUD'
  $identity = $Request.Headers['x-lumen-client']
  if ($Request.Path -eq '/connect') {
    if ($script:Owner -and $script:Owner -ne $identity) { throw 'Otra pestana controla el auxiliar. Desconectala o espera 15 segundos despues de cerrarla.' }
    $script:Owner = $identity; $script:LastSeen = [DateTime]::UtcNow
    return Get-Status
  }
  if (!$script:Owner -or $script:Owner -ne $identity) { throw 'Vuelve a conectar el auxiliar desde Lumen.' }
  $script:LastSeen = [DateTime]::UtcNow
  if ($Request.Path -eq '/status') { return Get-Status }
  if ($Request.Path -eq '/disconnect') { Stop-Show; $script:Owner = ''; return Get-Status }
  if ($Request.Path -eq '/import') { return Import-Deck $Request.Bytes }
  $key = $identity + ':' + $Request.Headers['x-lumen-request']
  $fingerprint = Get-Sha $Request.Bytes
  if ($script:Responses.ContainsKey($key)) {
    if ($script:Responses[$key].Fingerprint -ne $fingerprint) { throw 'La orden repetida no coincide.' }
    return $script:Responses[$key].Value
  }
  $body = [Text.Encoding]::UTF8.GetString($Request.Bytes) | ConvertFrom-Json
  switch ($body.action) {
    'check' {
      $id = [string]$body.deckId
      if ($id -notmatch '^[a-f0-9]{64}$') { throw 'Identificador no valido.' }
      $path = Join-Path $Cache ($id + '.pptx')
      if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw 'Falta el PPTX original en el auxiliar. Vuelve a importarlo.' }
      $bytes = [IO.File]::ReadAllBytes($path)
      if ((Get-Sha $bytes) -ne $id) { throw 'El PPTX local no paso la verificacion.' }
      Test-Pptx $bytes
    }
    'show' { Show-Deck ([string]$body.deckId) ([int]$body.slide) ([string]$body.monitor) }
    'hide' { Hide-Show }
    'black' { Black-Show }
    'next' { Step-Show 1 }
    'previous' { Step-Show -1 }
    'stop' { Stop-Show }
    default { throw 'Orden no admitida.' }
  }
  $value = Get-Status
  $script:Responses[$key] = @{ Fingerprint = $fingerprint; Value = $value }; $script:ResponseOrder.Enqueue($key)
  while ($script:ResponseOrder.Count -gt 100) { $script:Responses.Remove($script:ResponseOrder.Dequeue()) }
  return $value
}

if ($SelfTest) {
  # Offline smoke tests: no PowerPoint, network listener, credentials or user files.
  if ((Get-Sha ([Text.Encoding]::UTF8.GetBytes('abc'))) -ne 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') { throw 'SHA test failed' }
  $rejected = $false; try { Test-Pptx ([byte[]](1, 2, 3)) } catch { $rejected = $true }
  if (!$rejected) { throw 'Invalid PPTX accepted' }
  Write-Host 'Comprobaciones basicas correctas. Falta el ensayo con PowerPoint y proyector.'
  exit 0
}

[void][IO.Directory]::CreateDirectory($Cache)
$computerFile = Join-Path $Root 'equipo.txt'
if (!(Test-Path -LiteralPath $computerFile)) { [IO.File]::WriteAllText($computerFile, [Guid]::NewGuid().ToString('N')) }
$script:ComputerId = [IO.File]::ReadAllText($computerFile).Trim()
if ($script:ComputerId -notmatch '^[a-f0-9]{32}$') { throw 'El identificador local de Lumen esta danado.' }
$random = New-Object byte[] 32; $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($random) } finally { $rng.Dispose() }
$script:Token = ([BitConverter]::ToString($random)).Replace('-', '').ToLowerInvariant()
$listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $Port)
try {
  $listener.Start()
  Write-Host ''
  Write-Host 'LUMEN - POWERPOINT CON EFECTOS - AUXILIAR 3 (20 NOV 2026)' -ForegroundColor Green
  Write-Host 'En Lumen: Presentaciones > Codigo del auxiliar de Windows'
  Write-Host $script:Token -ForegroundColor Yellow
  Write-Host ''
  Write-Host 'No compartas el codigo. Cambia al reiniciar el auxiliar.'
  Write-Host 'Mantiene copias PPTX en tu perfil de Windows, no en internet.'
  Write-Host 'Cierra esta ventana o pulsa Ctrl+C para terminar. No necesita administrador.'
  while ($true) {
    [Windows.Forms.Application]::DoEvents()
    if ($script:Owner -and ([DateTime]::UtcNow - $script:LastSeen).TotalSeconds -gt 15) {
      try { Black-Show } catch { }
      $script:Owner = ''
    }
    if (!$listener.Pending()) { Start-Sleep -Milliseconds 50; continue }
    $connection = $listener.AcceptTcpClient(); $stream = $null; $origin = ''
    try {
      $connection.ReceiveTimeout = 15000; $connection.SendTimeout = 15000
      $stream = $connection.GetStream(); $stream.ReadTimeout = 15000; $stream.WriteTimeout = 15000
      $request = Read-Http $stream; $origin = $request.Headers['origin']
      if ($request.Method -eq 'OPTIONS') { Send-Http $stream 200 @{ ok = $true } $origin; continue }
      $result = Handle-Request $request
      $script:LastSeen = [DateTime]::UtcNow
      Send-Http $stream 200 $result $origin
    } catch {
      # Avoid leaking file paths, COM details, credentials or stack traces to sites.
      $message = $_.Exception.Message
      if ($message -match '(?i)(HRESULT|Exception|C:\\|System\.|property|propiedad|method|metodo|RPC)') { $message = 'PowerPoint no pudo completar la operacion. Revisa si hay un dialogo abierto, cierra esa presentacion y vuelve a intentarlo.' }
      if ($message.Length -gt 500) { $message = 'No se pudo completar la operacion con PowerPoint.' }
      $message = ('[{0}] {1}' -f $script:Stage, $message)
      if ($stream) { try { Send-Http $stream 400 @{ error = $message } $origin } catch { } }
      Write-Host ('Aviso: ' + $message) -ForegroundColor DarkYellow
    } finally { if ($stream) { $stream.Dispose() }; $connection.Close() }
  }
} finally {
  $listener.Stop(); try { Stop-Show } catch { }
  foreach ($deck in $script:Decks.Values) { try { $deck.Presentation.Saved = -1; $deck.Presentation.Close() } catch { } }
  # Deliberately do not call Application.Quit(): other PowerPoint windows may be the user's.
}
