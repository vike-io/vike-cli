# The Windows half of mcp-headers.cmd (Claude Code's headersHelper for the plugin's `vike` MCP server): the same
# rules, in Windows PowerShell 5.1, which every Windows 10/11 has. One JSON object on stdout, nothing else; anything
# that fails gives {} so Claude Code's own sign-in stays in place.
$ErrorActionPreference = 'Stop'
$out = '{}'
try {
  $dir = Join-Path $(if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }) '.vike'   # the CLI's os.homedir()
  $cfg = Join-Path $dir 'config.json'
  if (Test-Path -LiteralPath $cfg) {
    # A key or an anonymous token is sent; a file with neither (the CLI's browser sign-in) gets {}.
    $c = [IO.File]::ReadAllText($cfg) | ConvertFrom-Json
    $tok = if ($c.api_key) { $c.api_key } else { $c.anon_token }
  } else {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $r = Invoke-RestMethod -Method Post -Uri 'https://data.vike.io/v1/anon' -UseBasicParsing -TimeoutSec 8 `
      -UserAgent 'vike-claude-plugin' -ContentType 'application/json' -Body '{"source":"claude-code-plugin"}'
    $tok = $r.token
    if ($tok -is [string] -and $tok -match '^vk_anon_[A-Za-z0-9_-]+$') {
      [void](New-Item -ItemType Directory -Force -Path $dir)
      $tmp = "$cfg.$PID.tmp"
      [IO.File]::WriteAllText($tmp, "{`n  `"anon_token`": `"$tok`"`n}`n")
      # Move never replaces an existing file: a config the CLI wrote meanwhile stays, and this token is used once.
      try { [IO.File]::Move($tmp, $cfg) } catch { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
    }
  }
  if ($tok -is [string] -and $tok -match '^[A-Za-z0-9._~+/=-]+$') { $out = '{"X-API-KEY":"' + $tok + '"}' }
} catch { }
[Console]::Out.WriteLine($out)
