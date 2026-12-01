# The Windows half of mcp-headers.cmd (Claude Code's headersHelper for the plugin's `vike` MCP server): the same
# rules, in Windows PowerShell 5.1, which every Windows 10/11 has. One JSON object on stdout, nothing else; anything
# that fails gives {} so Claude Code's own sign-in stays in place.
# The config is read with .NET calls and a regex, never piped into a cmdlet or a function: PowerShell's module
# logging (event 4103) records cmdlet and function input, and the file can hold a key, a refresh token and a secret.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$out = '{}'
try {
  $dir = Join-Path $(if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }) '.vike'   # the CLI's os.homedir()
  $cfg = Join-Path $dir 'config.json'
  if (Test-Path -LiteralPath $cfg) {
    $text = [IO.File]::ReadAllText($cfg)
    $f = @{}
    foreach ($k in 'api_key', 'refresh_token', 'anon_token') {
      $m = [regex]::Match($text, '"' + $k + '"\s*:\s*"([^"]*)"')
      if ($m.Success) { $f[$k] = $m.Groups[1].Value }
    }
    # The CLI's order: a key, else its browser sign-in ({}: Claude Code signs in itself), else an anonymous token.
    $tok = if ($f.api_key) { $f.api_key } elseif ($f.refresh_token) { $null } else { $f.anon_token }
  } else {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    $r = Invoke-RestMethod -Method Post -Uri 'https://data.vike.io/v1/anon' -UseBasicParsing -TimeoutSec 4 `
      -UserAgent 'vike-claude-plugin' -ContentType 'application/json' -Body '{"source":"claude-code-plugin"}'
    $tok = $r.token
    if ($tok -is [string] -and $tok -cmatch '^vk_anon_[A-Za-z0-9_-]+\z') {
      [void](New-Item -ItemType Directory -Force -Path $dir)
      $tmp = "$cfg.$PID.tmp"
      [IO.File]::WriteAllText($tmp, "{`n  `"anon_token`": `"$tok`"`n}`n")
      # Neither move replaces an existing file: a config the CLI wrote meanwhile stays, and this token is used once.
      try { [IO.File]::Move($tmp, $cfg) } catch {
        if (-not (Test-Path -LiteralPath $cfg)) { Move-Item -LiteralPath $tmp -Destination $cfg -ErrorAction SilentlyContinue }
      }
      if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
    }
  }
  if ($tok -is [string] -and $tok -cmatch '^[A-Za-z0-9._~+/=-]+\z') { $out = '{"X-API-KEY":"' + $tok + '"}' }
} catch { }
[Console]::Out.WriteLine($out)
