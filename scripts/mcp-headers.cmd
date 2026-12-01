:<<"::CMD_END"
@echo off
powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "%~dp0mcp-headers.ps1" 2>nul || echo {}
exit /b 0
::CMD_END
# Claude Code's headersHelper for the plugin's `vike` MCP server (.claude-plugin/plugin.json): prints the headers to
# send as one JSON object on stdout, and nothing else. One file, two languages: Claude Code runs a helper through
# cmd.exe on Windows (the batch lines above hand over to mcp-headers.ps1, which does the same as below) and through
# sh on macOS and Linux (everything below; sh skips the batch lines as a here-document).
#
# ~/.vike/config.json (the vike-data CLI's), in the CLI's order:
# - `api_key`: send it as X-API-KEY.
# - the CLI's browser sign-in (`refresh_token`): {}, so Claude Code signs in with its own OAuth.
# - `anon_token`: send it as X-API-KEY.
# - none of them: {}.
# No file: a free anonymous token from POST /v1/anon, saved in a NEW file (an existing file is never written: it may
# hold a sign-in). Anything fails: {} and exit 0, which leaves Claude Code's own sign-in in place. Well inside Claude
# Code's 10 s limit.

cfg="$HOME/.vike/config.json"

header() {      # a value that could break the JSON (or is empty) is not sent
  case $1 in
    '' | *[!A-Za-z0-9._~+/=-]*) echo '{}' ;;
    *) printf '{"X-API-KEY":"%s"}\n' "$1" ;;
  esac
}

field() {       # a string field, as the CLI writes the file (JSON.stringify, one key a line)
  sed -n "s/.*\"$1\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" "$cfg" 2>/dev/null | head -n 1
}

if [ -e "$cfg" ]; then
  key=$(field api_key)
  [ -z "$key" ] && [ -z "$(field refresh_token)" ] && key=$(field anon_token)
  header "$key"
  exit 0
fi

tok=$(curl -fs --connect-timeout 3 --max-time 5 -X POST -A vike-claude-plugin -H 'Content-Type: application/json' \
  -d '{"source":"claude-code-plugin"}' https://data.vike.io/v1/anon 2>/dev/null \
  | sed -n 's/.*"token"[[:space:]]*:[[:space:]]*"\(vk_anon_[A-Za-z0-9_-]*\)".*/\1/p')
if [ -n "$tok" ]; then
  umask 077
  tmp="$cfg.$$.tmp"
  # Neither ln nor mv -n replaces a config the CLI wrote meanwhile (the token is then still used this time); mv -n is
  # for a filesystem without hard links.
  mkdir -p "$HOME/.vike" && printf '{\n  "anon_token": "%s"\n}\n' "$tok" > "$tmp" \
    && { ln "$tmp" "$cfg" 2>/dev/null || mv -n "$tmp" "$cfg" 2>/dev/null; }
  rm -f "$tmp"
fi
header "$tok"
