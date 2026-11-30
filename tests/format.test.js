// Table cells print numbers at sensible precision; --json and piped output carry the value exactly as served.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { emit, fmtNum } from '../src/format.js';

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
