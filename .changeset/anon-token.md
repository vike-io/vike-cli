---
"@vike-io/cli": minor
---

Works with no account: with no API key and no sign-in, the first command that calls the API gets a free anonymous token (`POST /v1/anon`, 50 requests a day, reset at 00:00 UTC), saves it to `~/.vike/config.json` and says so once on stderr.

- **Credential order:** `VIKE_API_KEY` > saved key > browser sign-in > anonymous token. `VIKE_NO_ANON=1` turns the anonymous token off; `VIKE_ANON_SOURCE=<name>` (`[a-z0-9-]{1,40}`) tags the tokens a skill pack creates.
- **A saved anonymous token the server no longer knows** (401) is dropped and replaced once (under the lock), and the request sent once more.
- **Limits in the docs:** no account 50 requests a day, free account 400 a day, paid plans at https://vike.io/pricing (the old 20,000 an hour is gone).
- **Warnings and limits:** the server's warning (`X-Vike-Notice`, or the extra MCP text item) goes to stderr once per command and never into the data. An anonymous limit or refused tool prints the server's message on stderr and exits with code **3**; it is never retried.
- **`login`** (browser or `--api-key`) replaces the anonymous token and claims it for the account (`POST /v1/anon/claim`, best effort: `anon_claimed` in the output). `logout` removes it; `whoami` shows `auth: "anonymous"` and `remaining_today`; `doctor` names the credential type.
- The `vike-core` skill no longer requires `VIKE_API_KEY`.
