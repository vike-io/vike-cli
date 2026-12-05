---
"@vike-io/cli": patch
---

`vike-data stream hl --channel hl.book` works end to end: `--filter coin=BTC,ETH` makes one subscription per coin (the
server takes one coin each), a reconnect subscribes again without a cursor so a fresh snapshot follows (it used to send
the last cursor, which the server refuses, and exit), and `snapshot_unavailable` asks again after 1, 2, 4, 8, then
every 15 s. The vike-stream, vike-hl-order-book and vike skills and the README now name the live order book.
