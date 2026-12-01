---
"@vike-io/cli": minor
---

Install like a Claude Code plugin, and use the skills with no Node.

- **Claude Code plugin marketplace.** `.claude-plugin/marketplace.json` and `.claude-plugin/plugin.json` make the repo a marketplace (`vike-io`) with one plugin (`vike`): every skill under `skills/` plus the Vike MCP server at `https://data.vike.io/mcp` (Claude Code runs the sign-in itself). Install with `/plugin marketplace add vike-io/vike-data-cli`, then `/plugin install vike@vike-io`. `npx skills add vike-io/vike-data-cli` finds the same skills as before.
- **Three ways to call Vike.** The `vike` and `vike-core` skills now say which to use, in order: the Vike MCP tools when the agent has them, else the `vike-data` CLI, else `curl` (macOS, Linux, Windows 10+): a free anonymous token from `POST /v1/anon`, saved as `anon_token` in `~/.vike/config.json` so the CLI reuses it, then REST with `X-API-KEY`, with three examples and the 50-a-day limit. `vike-core` now requires `vike-data` or `curl` (OpenClaw `anyBins`) instead of `vike-data` alone.
- **README.** A new top: what it is, the free limits, a demo and the three install commands.
