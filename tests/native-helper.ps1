# Cross-platform protocol/security tests for the actual helper functions.
# This is not a COM/Windows display test; no PowerPoint or user files are opened.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot '../windows-helper/Lumen-PowerPoint.ps1'
$tokens = $null; $errors = $null
$ast = [Management.Automation.Language.Parser]::ParseFile($source, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw ($errors | Out-String) }
$functions = @('Read-SafeXml', 'Test-Pptx', 'Get-Sha', 'Read-Http', 'Send-Http', 'Step-Show', 'Handle-Request', 'Pause-Players', 'Resume-Players', 'Stop-Show', 'Confirm-ShowWindow', 'Activate-Show', 'Show-Deck')
foreach ($node in $ast.FindAll({ param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] }, $true)) {
  if ($functions -contains $node.Name) { . ([ScriptBlock]::Create($node.Extent.Text)) }
}
$Port = 47631; $MaxBytes = 30MB; $AllowedOrigins = @('https://lumen-church-283052.netlify.app')
$script:Token = 'a' * 64
$script:Passed = 0
function Assert($Condition, [string]$Message) { if (!$Condition) { throw $Message }; $script:Passed++ }
function Reject([ScriptBlock]$Work, [string]$Message) { $rejected = $false; try { & $Work } catch { $rejected = $true }; Assert $rejected $Message }
function Zip-Bytes($Files) {
  $memory = New-Object IO.MemoryStream
  $zip = New-Object IO.Compression.ZipArchive($memory, [IO.Compression.ZipArchiveMode]::Create, $true)
  foreach ($key in $Files.Keys) {
    $entry = $zip.CreateEntry($key); $stream = $entry.Open()
    $bytes = [Text.Encoding]::UTF8.GetBytes($Files[$key]); $stream.Write($bytes, 0, $bytes.Length); $stream.Dispose()
  }
  $zip.Dispose(); $result = $memory.ToArray(); $memory.Dispose(); return ,$result
}
$files = @{
  '[Content_Types].xml' = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/></Types>'
  'ppt/presentation.xml' = '<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" />'
}
Assert ((Get-Sha ([Text.Encoding]::UTF8.GetBytes('abc'))) -eq 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad') 'SHA mismatch'
Test-Pptx (Zip-Bytes $files); $script:Passed++
Test-Pptx ([IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'fixtures/master-slides.pptx'))); $script:Passed++
Reject { Test-Pptx ([byte[]](1, 2, 3)) } 'Invalid zip accepted'
foreach ($unsafe in @('ppt/vbaProject.bin', 'ppt/activeX/control.xml', 'ppt/embeddings/oleObject.bin', '../escape.xml')) {
  $copy = $files.Clone(); $copy[$unsafe] = 'unsafe'
  Reject { Test-Pptx (Zip-Bytes $copy) } ('Unsafe entry accepted: ' + $unsafe)
}
$copy = $files.Clone(); $copy['ppt/_rels/presentation.xml.rels'] = '<Relationships><Relationship TargetMode="External" Target="https://example.com/external" /></Relationships>'
Reject { Test-Pptx (Zip-Bytes $copy) } 'External relationships accepted'
$copy = $files.Clone(); $copy['ppt/test.xml'] = '<!DOCTYPE x [<!ENTITY secret SYSTEM "file:///etc/passwd">]><x>&secret;</x>'
Reject { Test-Pptx (Zip-Bytes $copy) } 'DTD accepted'
$copy = $files.Clone(); $copy['ppt/test.xml'] = '<x>'
Reject { Test-Pptx (Zip-Bytes $copy) } 'Malformed XML accepted'
$copy = $files.Clone(); $copy['[Content_Types].xml'] = '<Types><Override ContentType="application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml" /></Types>'
Reject { Test-Pptx (Zip-Bytes $copy) } 'Macro-enabled content type accepted'

function Http-Bytes([string]$Path = '/status', [string]$Body = '{}', [hashtable]$Overrides = @{}) {
  $headers = @{ Host = '127.0.0.1:47631'; Origin = $AllowedOrigins[0]; 'X-Lumen-Token' = $script:Token; 'X-Lumen-Client' = '12345678-1234-1234-1234-123456789abc'; 'X-Lumen-Request' = '12345678-1234-1234-1234-123456789abc'; 'Content-Type' = 'application/json'; 'Content-Length' = [Text.Encoding]::UTF8.GetByteCount($Body).ToString() }
  foreach ($key in $Overrides.Keys) { $headers[$key] = $Overrides[$key] }
  $text = "POST $Path HTTP/1.1`r`n"
  foreach ($key in $headers.Keys) { $text += "${key}: $($headers[$key])`r`n" }
  return ,([Text.Encoding]::UTF8.GetBytes($text + "`r`n" + $Body))
}
function Parse-Http([byte[]]$Bytes) { $stream = New-Object IO.MemoryStream(,$Bytes); try { return Read-Http $stream } finally { $stream.Dispose() } }
$request = Parse-Http (Http-Bytes)
Assert ($request.Path -eq '/status' -and $request.Bytes.Length -eq 2) 'HTTP parse failed'
foreach ($override in @(@{ Host = 'evil.example' }, @{ Origin = 'https://evil.example' }, @{ Origin = 'null' }, @{ 'X-Lumen-Token' = 'bad' }, @{ 'Content-Length' = '999999999' }, @{ 'Transfer-Encoding' = 'chunked' }, @{ 'Content-Type' = 'text/plain' }, @{ 'Content-Length' = '5' })) {
  Reject { Parse-Http (Http-Bytes -Overrides $override) } 'Unsafe HTTP accepted'
}
Reject { Parse-Http (Http-Bytes -Path '/execute') } 'Arbitrary command route accepted'
$memory = New-Object IO.MemoryStream
Send-Http $memory 200 @{ ok = $true } $AllowedOrigins[0]
$response = [Text.Encoding]::UTF8.GetString($memory.ToArray()); $memory.Dispose()
Assert ($response.Contains('Access-Control-Allow-Private-Network: true') -and $response.Contains('Cache-Control: no-store')) 'CORS/cache headers missing'

# Mock only the COM surface. Exercise the real animation-step and request handler.
$view = [PSCustomObject]@{ State = 1; Slide = [PSCustomObject]@{ SlideIndex = 1 }; Index = 0; Count = 2 }
$view | Add-Member ScriptMethod GetClickIndex { return $this.Index }
$view | Add-Member ScriptMethod GetClickCount { return $this.Count }
$view | Add-Member ScriptMethod GotoClick { param($Index) $this.Index = $Index }
$view | Add-Member ScriptMethod GotoSlide { param($Slide, $Reset) $this.Slide.SlideIndex = $Slide; $this.Index = 0 }
$script:Show = [PSCustomObject]@{ View = $view }; $script:Visible = $true; $script:CurrentDeck = 'c' * 64
$script:Activations = 0
$script:Show | Add-Member ScriptMethod Activate { $script:Activations++ }
$script:Monitor = 'projector'
$script:WindowState = @{ visible = $true; monitor = 'projector' }
function Get-ShowWindowState { return $script:WindowState }
$script:Decks = @{ $script:CurrentDeck = @{ Slides = @(1, 3) } }
Step-Show 1; Assert ($view.Index -eq 1 -and $view.Slide.SlideIndex -eq 1) 'First click skipped animation'
Assert ($script:Activations -eq 1) 'Did not activate the slideshow before animation'
Step-Show 1; Assert ($view.Index -eq 2 -and $view.Slide.SlideIndex -eq 1) 'Second click skipped animation'
Step-Show 1; Assert ($view.Index -eq 0 -and $view.Slide.SlideIndex -eq 3) 'Did not skip hidden slide'
Step-Show -1; Assert ($view.Slide.SlideIndex -eq 1) 'Previous slide failed'
$view.Index = 0; Step-Show -1; Assert ($view.Slide.SlideIndex -eq 1) 'Left first slide'
$view.Slide.SlideIndex = 3; $view.Index = 2; Step-Show 1; Assert ($view.Slide.SlideIndex -eq 3 -and $view.Index -eq 2) 'Exited last slide'
$view.State = 3; Reject { Step-Show 1 } 'Advanced while blacked out'; $view.State = 1
$script:WindowState.visible = $false
Reject { Step-Show 1 } 'Advanced a hidden or minimized PowerPoint window'
$script:WindowState.visible = $true; $script:WindowState.monitor = 'wrong-screen'
Reject { Step-Show 1 } 'Advanced PowerPoint on the wrong screen'
$script:WindowState.monitor = 'projector'
Assert ($script:Activations -eq 6) 'Hidden/misplaced window was activated'
function Get-Status { return @{ slide = $script:Show.View.Slide.SlideIndex; click = $script:Show.View.Index } }
$script:Owner = '12345678-1234-1234-1234-123456789abc'; $script:LastSeen = [DateTime]::UtcNow
$script:Responses = @{}; $script:ResponseOrder = New-Object 'System.Collections.Generic.Queue[string]'
$view.Index = 0
$request = Parse-Http (Http-Bytes -Path '/command' -Body '{"action":"next"}')
$first = Handle-Request $request; $second = Handle-Request $request
Assert ($view.Index -eq 1 -and $first.click -eq $second.click) 'Repeated request advanced twice'
$request.Bytes = [Text.Encoding]::UTF8.GetBytes('{"action":"previous"}')
Reject { Handle-Request $request } 'Different body reused request id'
$request = Parse-Http (Http-Bytes -Path '/connect' -Overrides @{ 'X-Lumen-Client' = '22345678-1234-1234-1234-123456789abc' })
Reject { Handle-Request $request } 'Second controller took the lease'

# Microsoft PpPlayerState: playing=0, paused=1, stopped=2. Do not resume
# a medium which the operator already paused before switching away.
$script:PausedPlayers = @()
$script:Players = @{}
foreach ($id in @(1, 2, 3)) {
  $player = [PSCustomObject]@{ State = $id - 1; Plays = 0; Pauses = 0 }
  $player | Add-Member ScriptMethod Pause { $this.State = 1; $this.Pauses++ }
  $player | Add-Member ScriptMethod Play { $this.State = 0; $this.Plays++ }
  $script:Players[$id] = $player
}
$view.Slide | Add-Member NoteProperty Shapes @([PSCustomObject]@{ Id = 1; Type = 16 }, [PSCustomObject]@{ Id = 2; Type = 16 }, [PSCustomObject]@{ Id = 3; Type = 16 })
$view | Add-Member ScriptMethod Player { param($Id) return $script:Players[$Id] }
Pause-Players
Assert ($script:Players[1].Pauses -eq 1 -and $script:Players[2].Pauses -eq 0 -and $script:Players[3].Pauses -eq 0) 'Wrong playing state used for pausing media'
Resume-Players
Assert ($script:Players[1].Plays -eq 1 -and $script:Players[2].Plays -eq 0 -and $script:PausedPlayers.Count -eq 0) 'Resumed a medium that was not playing before hide'
$view | Add-Member ScriptMethod Exit { throw 'Simulated busy COM' }
Reject { Stop-Show } 'Failed COM stop reported success'
Assert ($null -ne $script:Show -and $script:Visible) 'Failed stop discarded physical state'

# Exercise real Show-Deck orchestration with fake Windows/COM boundaries only.
Add-Type @'
using System;
public static class LumenWindow {
  public static int LastShowCommand; public static uint LastFlags;
  public static bool PositionSucceeds = true;
  public static bool ShowWindow(IntPtr h, int command) { LastShowCommand = command; return true; }
  public static int GetWindowLong(IntPtr h, int index) { return 0; }
  public static int SetWindowLong(IntPtr h, int index, int value) { return 0; }
  public static bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int width, int height, uint flags) { LastFlags = flags; return PositionSucceeds; }
}
'@
$script:Trace = New-Object 'System.Collections.Generic.List[string]'
$view | Add-Member -Force ScriptMethod GotoSlide { param($Slide, $Reset) $script:Trace.Add('goto'); $this.Slide.SlideIndex = $Slide; $this.Index = 0 }
$view | Add-Member -Force ScriptMethod Exit { }
$script:FakeShow = [PSCustomObject]@{ View = $view; HWND = 42 }
$script:FakeShow | Add-Member ScriptMethod Activate { $script:Trace.Add('activate') }
$settings = [PSCustomObject]@{ ShowType = 0; ShowScrollbar = 0; ShowWithAnimation = 0; ShowWithNarration = 0; ShowPresenterView = 0; AdvanceMode = 0; LoopUntilStopped = 0; RangeType = 0 }
$settings | Add-Member ScriptMethod Run { $script:Trace.Add('run'); return $script:FakeShow }
$script:FakeDeck = @{ Slides = @(1, 3); Presentation = [PSCustomObject]@{ SlideShowSettings = $settings } }
function Open-Deck([string]$Id) { return $script:FakeDeck }
function Get-ProjectorScreen([string]$Monitor) { return [PSCustomObject]@{ Bounds = [PSCustomObject]@{ X = 1920; Y = 0; Width = 1920; Height = 1080 } } }
$script:Show = $null; $script:Visible = $false; $script:CurrentDeck = ''; $script:PausedPlayers = @()
Show-Deck ('c' * 64) 3 'projector'
Assert (($script:Trace -join ',') -eq 'run,activate,goto') 'Effects started before slideshow activation'
Assert ($settings.ShowWithAnimation -eq -1 -and $settings.AdvanceMode -eq 1) 'Wrong animation/timing configuration'
Assert ([LumenWindow]::LastShowCommand -eq 9 -and ([LumenWindow]::LastFlags -band 0x40)) 'Did not restore/show the native window'
Assert ($script:Visible -and $script:Monitor -eq 'projector') 'Did not confirm the selected monitor'
$view.Index = 1; $script:Trace.Clear()
Show-Deck ('c' * 64) 3 'projector'
Assert (($script:Trace -join ',') -eq 'activate' -and $view.Index -eq 1) 'Resume reset animation progress'
$script:WindowState.visible = $false
Reject { Show-Deck ('c' * 64) 3 'projector' } 'Invisible show returned success'
$script:WindowState.visible = $true; [LumenWindow]::PositionSucceeds = $false
Reject { Show-Deck ('c' * 64) 3 'projector' } 'Failed positioning returned success'
Write-Host "$script:Passed helper assertions passed (protocol/security and mocked COM steps; not Windows rendering)."
