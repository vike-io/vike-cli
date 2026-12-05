---
"@vike-io/cli": minor
---

`vike-data install --generic` writes `vike-generic.md`: instructions to paste into ChatGPT, Gemini or any other
assistant, with how to connect the MCP server and which tool answers which question. The README shows the one-command
install without a global CLI (`npx @vike-io/cli install --cursor`).

`vike-data mcp add --cursor|--vscode|--claude-code|--gemini` writes the Vike MCP server into that client's settings
with the CLI's credential (a saved key or a free anonymous token; after a browser login none, the client signs in itself).
