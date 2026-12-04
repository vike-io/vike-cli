---
"@vike-io/cli": patch
---

Skills keep secrets out of the agent's context: an API key is saved by the user (`vike-data init` or `VIKE_API_KEY`), never typed by the agent, and an archive download link goes to `link.json` and from there to curl, never into the conversation (`vike`, `vike-core`, `vike-pm-l2-archive`, `vike-hl-archive`, `vike-hl-cohort-screener`, `vike-hl-cohort-trend`).
