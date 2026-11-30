import { describe, expect, it } from 'vitest';

import { parseServerDate, serverDateToMs } from '../serverDate.helpers';

const UTC_MS = Date.UTC(2026, 10, 23, 6, 51, 1, 85);

describe('parseServerDate', () => {
  it('reads a date-time without a zone as UTC', () => {
    expect(serverDateToMs('2026-11-23T06:51:01.085')).toBe(UTC_MS);
  });

  it('reads the microseconds Python sends', () => {
    expect(serverDateToMs('2026-11-23T06:51:01.085266')).toBe(UTC_MS);
  });

  it('reads a space-separated date-time without a zone as UTC', () => {
    expect(serverDateToMs('2026-11-23 06:51:01.085')).toBe(UTC_MS);
  });

  it('keeps the zone a date-time already carries', () => {
    expect(serverDateToMs('2026-11-23T06:51:01.085Z')).toBe(UTC_MS);
    expect(serverDateToMs('2026-11-23T08:51:01.085+02:00')).toBe(UTC_MS);
    expect(serverDateToMs('2026-11-23T06:51:01.085+00:00')).toBe(UTC_MS);
  });

  it('accepts dates and epoch milliseconds', () => {
    expect(serverDateToMs(new Date(UTC_MS))).toBe(UTC_MS);
    expect(serverDateToMs(UTC_MS)).toBe(UTC_MS);
  });

  it('returns null for a missing or broken value', () => {
    expect(parseServerDate(null)).toBeNull();
    expect(parseServerDate(undefined)).toBeNull();
    expect(parseServerDate('')).toBeNull();
    expect(parseServerDate('not a date')).toBeNull();
    expect(serverDateToMs(null)).toBeNaN();
  });
});
