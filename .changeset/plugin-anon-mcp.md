---
"@vike-io/cli": minor
---

The Claude Code plugin's MCP server works without signing in.

- **`headersHelper` on the `vike` MCP server** (`.claude-plugin/plugin.json`): before it connects, Claude Code runs `scripts/mcp-headers.cmd`, which sends the key or the free anonymous token from `~/.vike/config.json` as `X-API-KEY`. With no config file it gets a free anonymous token (`POST /v1/anon`, source `claude-code-plugin`) and saves it in a new `~/.vike/config.json`, which the CLI then shares (50 requests a day). A config holding the CLI's browser sign-in, or any failure, sends no header, and Claude Code's own sign-in (400 a day) works as before. An existing config file is never written.
- **One helper for every OS, no Node needed.** The file is a batch file and an sh script at once: Claude Code runs helpers through `cmd.exe` on Windows (it hands over to `scripts/mcp-headers.ps1`, Windows PowerShell 5.1) and through `sh` with `curl` on macOS and Linux.
