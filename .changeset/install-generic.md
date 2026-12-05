---
"@vike-io/cli": minor
---

`vike-data install --generic` writes `vike-generic.md`: instructions to paste into ChatGPT, Gemini or any other
assistant, with how to connect the MCP server and which tool answers which question. The README shows the one-command
install without a global CLI (`npx @vike-io/cli install --cursor`).

`vike-data mcp add --cursor|--vscode|--claude-code|--gemini|--codex` writes the Vike MCP server into that client's settings
with the CLI's credential (a saved key or a free anonymous token; after a browser login none, the client signs in itself).

`vike-data completion bash|zsh|powershell` prints a Tab-completion script built from the command tree. The repository is
also a Gemini CLI extension (`gemini extensions install https://github.com/vike-io/vike-data-cli`): the MCP server and
`vike-generic.md` as its context; its `gemini-extension.json` version follows the package version like `plugin.json`.
