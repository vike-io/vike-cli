---
"@vike-io/cli": patch
---

A tool the free anonymous token may not call is refused the new way: the MCP server answers with a tool result (`isError`, the refusal in `structuredContent`, `error: "anon_scope"`) instead of HTTP 403. The CLI still prints the server's message and exits with code 3; the older shapes (HTTP 403, a JSON-RPC error's `data`) still work.
