# Serves the app on this computer only (localhost).
param([int]$Port = 8765, [switch]$NoBrowser)

$url = "http://localhost:$Port/"
$files = @{
  '/'           = @('index.html', 'text/html; charset=utf-8')
  '/index.html' = @('index.html', 'text/html; charset=utf-8')
  '/takip.js'   = @('takip.js', 'text/javascript; charset=utf-8')
  '/app.js'     = @('app.js', 'text/javascript; charset=utf-8')
  '/dil.js'     = @('dil.js', 'text/javascript; charset=utf-8')
  '/style.css'  = @('style.css', 'text/css; charset=utf-8')
  '/test.html'  = @('test.html', 'text/html; charset=utf-8')
  '/takip.test.js' = @('takip.test.js', 'text/javascript; charset=utf-8')
}

function Open-App {
  if ($NoBrowser) { return }
  foreach ($browser in 'chrome', 'msedge') {
    try { Start-Process $browser $url -ErrorAction Stop; return } catch {}
  }
  Start-Process $url
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try { $listener.Start() }
catch {
  Write-Host "Port $Port is in use; the app may already be running. Opening it."
  Open-App
  exit
}

Write-Host "Teleprompter: $url"
Write-Host "Keep this window open while you use the app. Close it to stop."
Open-App

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $entry = $files[$ctx.Request.Url.AbsolutePath]
    if ($entry) {
      $bytes = [IO.File]::ReadAllBytes((Join-Path $PSScriptRoot $entry[0]))
      $ctx.Response.ContentType = $entry[1]
      $ctx.Response.Headers.Add('Cache-Control', 'no-store')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $ctx.Response.StatusCode = 404
    }
  } catch {} finally { try { $ctx.Response.Close() } catch {} }
}
