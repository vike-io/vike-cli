// Output formatting — pretty-print for humans, JSON for pipes.

export function isJsonMode(opts) {
  return Boolean(opts?.json) || !process.stdout.isTTY;
}

export function emit(data, opts = {}) {
  if (isJsonMode(opts)) {
    process.stdout.write(JSON.stringify(data, null, 2) + '\n');
    return;
  }
  // Human mode: light formatting for arrays of objects (most MCP responses).
  if (Array.isArray(data)) {
    if (data.length === 0) {
      console.log('(no results)');
      return;
    }
    printTable(data);
    return;
  }
  if (data && typeof data === 'object') {
    if (data.error) {
      console.error(`error: ${data.error}`);
      process.exitCode = 1;
      return;
    }
    // If it has a single array prop, print that as table.
    const arrayKey = Object.keys(data).find((k) => Array.isArray(data[k]));
    if (arrayKey && Object.keys(data).length <= 3) {
      printTable(data[arrayKey]);
      return;
    }
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  console.log(String(data));
}

function printTable(rows) {
  if (!rows.length) {
    console.log('(empty)');
    return;
  }
  // Collect a stable column order from the first row, then keep any
  // new keys at the end. Truncate values >80 chars.
  const cols = [];
  const seen = new Set();
  for (const row of rows) {
    for (const k of Object.keys(row || {})) {
      if (!seen.has(k)) { seen.add(k); cols.push(k); }
    }
  }
  const widths = cols.map((c) => Math.min(40, Math.max(c.length, ...rows.map((r) => fmt(r?.[c], c).length))));
  const sep = '  ';
  console.log(cols.map((c, i) => c.padEnd(widths[i])).join(sep));
  console.log(widths.map((w) => '-'.repeat(w)).join(sep));
  for (const row of rows) {
    console.log(cols.map((c, i) => fmt(row?.[c], c).padEnd(widths[i])).join(sep));
  }
}

// A number in a table cell (never JSON): K/M/B from a thousand up, else at most 6 significant digits with the
// float noise gone (0.10950000000000001 -> 0.1095; 0.0000259 stays 0.0000259, an integer stays whole).
export function fmtNum(v) {
  if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (Math.abs(v) >= 1e3) return (v / 1e3).toFixed(2) + 'K';
  return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(6)));
}

// A column that holds a point in time, told by its NAME (never by the size of the number): ts, time, timestamp,
// expiry, as_of, since, until, ts_ms / from_ms / to_ms / since_ms / time_ms, block / chain / open / close _time,
// and any *_ts, *_at, *_since, *_until (with an optional _ms). Not *_time in general (revenue_all_time is dollars),
// not *_ms in general (ping_ms is a duration), not days_to_expiry.
const TIME_FIELD = /^(ts|time|timestamp|expiry|as_of|since|until|(ts|time|from|to|since)_ms|(block|chain|open|close)_time)$|_(ts|at|since|until)(_ms)?$/;

// An epoch number in a table cell as UTC: "2026-12-01 08:00 UTC", seconds shown when not :00. Seconds or
// milliseconds by size, because one name carries either (next_ts is ms on funding/current, next_funding_ts
// seconds on carry); 0 is "none"; anything that is not a date between 1990 and 2100 prints as a number.
export function fmtTime(v) {
  if (v === 0) return '';
  const ms = Math.abs(v) >= 1e11 ? v : v * 1000;
  if (!(ms >= 631152000000 && ms < 4102444800000)) return fmtNum(v);
  const s = new Date(ms).toISOString();
  return `${s.slice(0, 10)} ${s.slice(11, s.slice(17, 23) === '00.000' ? 16 : 19)} UTC`;
}

function fmt(v, key = '') {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return TIME_FIELD.test(key) ? fmtTime(v) : fmtNum(v);
  if (typeof v === 'object') return JSON.stringify(v);
  const s = String(v);
  return s.length > 80 ? s.slice(0, 77) + '...' : s;
}

export function emitError(err, opts = {}) {
  const msg = err?.message ?? String(err);
  if (isJsonMode(opts)) process.stdout.write(JSON.stringify({ error: msg }) + '\n');
  // An anonymous token's limit (its own exit code) reaches the terminal even when stdout is a pipe.
  if (!isJsonMode(opts) || err?.exitCode) console.error(`vike: ${msg}`);
  process.exitCode = err?.exitCode ?? 1;
}
