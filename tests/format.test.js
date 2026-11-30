// Table cells print numbers at sensible precision; --json and piped output carry the value exactly as served.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { emit, fmtNum, fmtTime } from '../src/format.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fmtNum (table cells only)', () => {
  it.each([
    [0.10950000000000001, '0.1095'],
    [0.09025667857142856, '0.0902567'],
    [0.0000259, '0.0000259'],
    [-0.00075616, '-0.00075616'],
    [-5.3917, '-5.3917'],
    [0.1 + 0.2, '0.3'],
    [276, '276'],
    [0, '0'],
    [999.123456, '999.123'],
    [354049123.4, '354.05M'],
    [13.5e9, '13.50B'],
  ])('%s -> %s', (v, s) => {
    expect(fmtNum(v)).toBe(s);
  });
});

describe('emit', () => {
  const rows = [{ exchange: 'aster', apr: 0.10950000000000001, cum_1d: 0.0000259 }];

  it('rounds in the table', () => {
    const tty = process.stdout.isTTY;
    process.stdout.isTTY = true; // a terminal: the table, not JSON
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try { emit(rows, {}); } finally { process.stdout.isTTY = tty; }
    const table = log.mock.calls.map((c) => c[0]).join('\n');
    expect(table).toContain('0.1095');
    expect(table).toContain('0.0000259');
    expect(table).not.toContain('0.10950000000000001');
  });

  it('keeps the exact value with --json', () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    emit(rows, { json: true });
    expect(JSON.parse(write.mock.calls[0][0])[0].apr).toBe(0.10950000000000001);
  });
});

describe('epoch fields in the table (by column name, never by size)', () => {
  it.each([
    [1796054400000, '2026-11-30 16:00 UTC'],       // milliseconds (funding/current next_ts)
    [1796083200, '2026-12-01 00:00 UTC'],          // seconds (expiry, delist_ts, ts)
    [1796047213, '2026-11-30 14:00:13 UTC'],       // seconds shown when not :00
    [0, ''],                                       // a venue that reports no next settlement
    [1796054400000000, '1796054.40B'],             // not a 1990-2100 date in s or ms: stays a number
  ])('fmtTime(%s) -> %j', (v, s) => {
    expect(fmtTime(v)).toBe(s);
  });

  const rows = [{ exchange: 'aster', next_ts: 1796054400000, ts: 1796047213, expiry: 1798761600, days_to_expiry: 31,
    oi_usd: 6.16e9, long_next_funding_ts: 1796083200, created_at: 1796083200, ping_ms: 1500, revenue_all_time: 2.5e9,
    delist_ts: null }];

  it('prints time columns as UTC and leaves every other number a number', () => {
    const tty = process.stdout.isTTY;
    process.stdout.isTTY = true;
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try { emit(rows, {}); } finally { process.stdout.isTTY = tty; }
    const [head, dashes, line] = log.mock.calls.map((c) => c[0]);
    const spans = [...dashes.matchAll(/-+/g)].map((m) => [m.index, m.index + m[0].length]);
    const names = spans.map(([a, b]) => head.slice(a, b).trim());
    const cell = (name) => line.slice(...spans[names.indexOf(name)]).trim();
    expect(cell('next_ts')).toBe('2026-11-30 16:00 UTC');
    expect(cell('ts')).toBe('2026-11-30 14:00:13 UTC');
    expect(cell('expiry')).toBe('2027-01-01 00:00 UTC');
    expect(cell('long_next_funding_ts')).toBe('2026-12-01 00:00 UTC');
    expect(cell('created_at')).toBe('2026-12-01 00:00 UTC');
    expect(cell('days_to_expiry')).toBe('31');
    expect(cell('oi_usd')).toBe('6.16B');
    expect(cell('ping_ms')).toBe('1.50K');
    expect(cell('revenue_all_time')).toBe('2.50B');
  });

  it('keeps the raw epoch numbers with --json', () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    emit(rows, { json: true });
    expect(JSON.parse(write.mock.calls[0][0])).toEqual(rows);
  });
});
