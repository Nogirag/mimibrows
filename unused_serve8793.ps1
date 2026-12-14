$prefix = 'http://127.0.0.1:8793/'
$root = 'C:\Users\val\Desktop\QODE\mimibrows'
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
$listener.Start()
while ($listener.IsListening) {
  try {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $localPath = $req.Url.LocalPath.TrimStart('/')
    if ([string]::IsNullOrEmpty($localPath)) { $localPath = 'index.html' }
    $file = Join-Path $root $localPath
    if (Test-Path $file -PathType Leaf) {
      $bytes = [System.IO.File]::ReadAllBytes($file)
      $ext = [System.IO.Path]::GetExtension($file).ToLower()
      $ct = switch ($ext) {
        '.html' {'text/html; charset=utf-8'}
        '.js' {'application/javascript; charset=utf-8'}
        '.css' {'text/css; charset=utf-8'}
        '.json' {'application/json; charset=utf-8'}
        '.csv' {'text/csv; charset=utf-8'}
        '.png' {'image/png'}
        '.jpg' {'image/jpeg'}
        '.jpeg' {'image/jpeg'}
        '.svg' {'image/svg+xml'}
        '.webp' {'image/webp'}
        default {'application/octet-stream'}
      }
      $ctx.Response.ContentType = $ct
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes,0,$bytes.Length)
    } else {
      $msg = [Text.Encoding]::UTF8.GetBytes('not found')
      $ctx.Response.StatusCode = 404
      $ctx.Response.OutputStream.Write($msg,0,$msg.Length)
    }
    $ctx.Response.Close()
  } catch { break }
}
