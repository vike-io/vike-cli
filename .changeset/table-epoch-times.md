---
"@vike-io/cli": patch
---

Table output (every command; never `--json` or piped output) prints time columns as UTC, e.g. `2026-12-01 08:00 UTC`, with seconds when they are not `:00`. Before, they printed as shortened numbers, such as `next_ts` as `1796.08B`.

- **Which columns:** told by name, never by the size of the number. `ts`, `time`, `timestamp`, `expiry`, `as_of`, `since`, `until`, `ts_ms` / `from_ms` / `to_ms` / `since_ms` / `time_ms`, `block_time` / `chain_time` / `open_time` / `close_time`, and every `*_ts`, `*_at`, `*_since`, `*_until` (`next_ts`, `delist_ts`, `long_next_funding_ts`, `created_at`, ...).
- **Not time columns:** `days_to_expiry`, `age_s`, `ping_ms` and `revenue_all_time` stay numbers.
- **Unit:** seconds or milliseconds is read from the value, because one name carries either. `next_ts` is milliseconds on `md funding-now`; `next_funding_ts` is seconds on `md carry`.
- **Special values:** 0 prints empty. A value that is no date between 1990 and 2100 prints as a number.
