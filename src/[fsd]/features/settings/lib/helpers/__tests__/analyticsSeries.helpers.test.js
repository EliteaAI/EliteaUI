import { describe, expect, it } from 'vitest';

import { groupSeries, niceTicks } from '../analyticsSeries.helpers';

describe('analyticsSeries.helpers', () => {
  describe('groupSeries', () => {
    const dates = Array.from({ length: 10 }, (_, i) => `d${i}`);

    it('keeps one point per day for the daily view', () => {
      const result = groupSeries({ dates, series: dates.map(() => 1), grain: 'day' });
      expect(result.dates).toHaveLength(10);
    });

    it('ends the weeks on the last day, so the newest week is whole', () => {
      const result = groupSeries({ dates, series: dates.map(() => 1), grain: 'week' });
      expect(result.dates.map(week => week.length)).toEqual([3, 7]);
      expect(result.series).toEqual([3, 7]);
    });

    it('adds up stacked parts by position', () => {
      const result = groupSeries({
        dates: dates.slice(0, 2),
        series: [
          [1, 2],
          [3, 4],
        ],
        grain: 'week',
      });
      expect(result.series).toEqual([[4, 6]]);
    });
  });

  describe('niceTicks', () => {
    it('gives a flat axis for nothing', () => {
      expect(niceTicks(0)).toEqual([0, 1]);
    });

    it('covers the maximum in at most five round steps', () => {
      const ticks = niceTicks(37);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(37);
      expect(ticks.length - 1).toBeLessThanOrEqual(5);
      expect(ticks[0]).toBe(0);
    });
  });
});
