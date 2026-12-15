import { describe, expect, it } from 'vitest';

import {
  datesOf,
  daysLabel,
  emptyPeriod,
  previousRange,
  rangeDays,
  rangeLabel,
} from '../analyticsPeriod.helpers';

const range = (from, to) => ({ from: new Date(from), to: new Date(to) });

describe('analyticsPeriod.helpers', () => {
  it('counts both ends of the range', () => {
    expect(rangeDays(range('2026-03-01T00:00:00', '2026-03-07T23:59:59'))).toBe(7);
    expect(rangeDays(range('2026-03-01T00:00:00', '2026-03-01T23:59:59'))).toBe(1);
  });

  it('previousRange is the same number of days right before the range', () => {
    const before = previousRange(range('2026-03-08T00:00:00', '2026-03-14T23:59:59'));
    expect(before.from).toEqual(new Date('2026-03-01T00:00:00'));
    expect(before.to).toEqual(new Date('2026-03-07T23:59:59'));
  });

  it('daysLabel says «day» for one and a number otherwise', () => {
    expect(daysLabel(1)).toBe('day');
    expect(daysLabel(30)).toBe('30 days');
  });

  it('rangeLabel shows one date for one day and two for more', () => {
    expect(rangeLabel(range('2026-03-01T00:00:00', '2026-03-01T23:59:59'))).toBe('Mar 1');
    expect(rangeLabel(range('2026-03-01T00:00:00', '2026-03-07T23:59:59'))).toBe('Mar 1 – Mar 7');
  });
});

describe('emptyPeriod', () => {
  it('names the day for one day and the length for more', () => {
    expect(emptyPeriod({ from: new Date(2026, 10, 18), to: new Date(2026, 10, 18, 23) })).toBe('on Nov 18');
    expect(emptyPeriod({ from: new Date(2026, 10, 12), to: new Date(2026, 10, 18) })).toBe('in these 7 days');
  });
});

describe('datesOf', () => {
  it('lists every day of the range, the first and the last included', () => {
    expect(datesOf({ from: new Date(2026, 10, 28, 9), to: new Date(2026, 11, 1, 18) })).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
    ]);
  });

  it('lists one day for a range inside a day', () => {
    expect(datesOf({ from: new Date(2026, 11, 1, 0), to: new Date(2026, 11, 1, 23) })).toEqual([
      '2026-12-01',
    ]);
  });
});
