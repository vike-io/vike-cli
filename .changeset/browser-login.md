---
"@vike-io/cli": minor
---

`vike-data login` with no flags signs in with the browser: it opens vike.io, you sign in (Google, GitHub, X or email) and click Allow, and the CLI saves the sign-in to `~/.vike/config.json` and refreshes it by itself.

- **API keys still work:** `vike-data login --api-key vk_...` and `VIKE_API_KEY` are unchanged; `VIKE_API_KEY` wins over everything. The config holds one credential at a time: saving a key removes a browser sign-in, and the other way round.
- **`--no-browser`** prints the sign-in URL instead of opening a browser, with the `ssh -L <port>:127.0.0.1:<port>` line for its port; **`--port <n>`** picks that port. The browser returns to `http://127.0.0.1:<port>` on the machine running the CLI, so on a server with no browser use `--api-key`, or `--no-browser --port <n>` over an SSH tunnel.
- **`logout`** reports `revoked: true|false`; a `VIKE_API_KEY` in the environment is named on `login` and `logout`, since it still wins.
- **Requests** send the sign-in as `Authorization: Bearer` (MCP, `/v1` REST and `stream`), refreshed a minute before it expires; a 401 refreshes it once and retries once. Parallel `vike-data` processes refresh one at a time.
- **`whoami`** shows `auth` (`oauth` or `api_key`), the source, the masked token and its expiry. **`logout`** revokes the browser sign-in on vike.io and removes it. **`doctor`** reports the credential in use.
