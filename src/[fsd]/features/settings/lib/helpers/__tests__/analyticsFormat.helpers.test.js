import { describe, expect, it } from 'vitest';

import { delta, int, money, percent, share, short, toChipDelta, toNumber } from '../analyticsFormat.helpers';

describe('analyticsFormat.helpers', () => {
  describe('toNumber', () => {
    it('reads a number from what the answer holds', () => {
      expect(toNumber('12.5')).toBe(12.5);
      expect(toNumber(7)).toBe(7);
    });

    it('reads a missing or not numeric value as 0', () => {
      expect(toNumber(undefined)).toBe(0);
      expect(toNumber(null)).toBe(0);
      expect(toNumber('abc')).toBe(0);
      expect(toNumber(NaN)).toBe(0);
    });
  });

  describe('money', () => {
    it('shows two digits, a bound under one cent and K from a thousand', () => {
      expect(money(0)).toBe('$0.00');
      expect(money(0.004)).toBe('< $0.01');
      expect(money(12.345)).toBe('$12.35');
      expect(money(1500)).toBe('$1.50K');
    });
  });

  describe('short', () => {
    it('uses K from a thousand and M from a million', () => {
      expect(short(999)).toBe('999');
      expect(short(1200)).toBe('1.20K');
      expect(short(2_500_000)).toBe('2.50M');
    });
  });

  it('int groups thousands and treats a missing value as zero', () => {
    expect(int(12345.6)).toBe('12,346');
    expect(int(undefined)).toBe('0');
  });

  it('share and percent guard an empty total', () => {
    expect(share(1, 0)).toBe(0);
    expect(percent(share(1, 3))).toBe('33%');
    expect(percent(4.56)).toBe('4.6%');
  });

  describe('delta', () => {
    it('has nothing to say when both periods are empty', () => {
      expect(delta(0, 0)).toEqual({ text: '—', tone: 'flat', arrow: '' });
    });

    it('calls a value with nothing before it new', () => {
      expect(delta(5, 0).text).toBe('New');
    });

    it('treats a change under one percent as no change', () => {
      expect(delta(100.5, 100).text).toBe('no change');
    });

    it('shows a rise of cost as a warning and a rise of a good number as good', () => {
      expect(delta(150, 100, 'cost')).toMatchObject({ text: '+50%', tone: 'up', arrow: '▲ ' });
      expect(delta(150, 100, 'good')).toMatchObject({ text: '+50%', tone: 'good' });
    });

    it('shows a fall of cost as success and a fall of a good number as flat', () => {
      expect(delta(50, 100, 'cost')).toMatchObject({ text: '−50%', tone: 'down', arrow: '▼ ' });
      expect(delta(50, 100, 'good')).toMatchObject({ tone: 'flat' });
    });

    it('writes a doubling as a multiple', () => {
      expect(delta(300, 100).text).toBe('×3');
      expect(delta(250, 100).text).toBe('×2.5');
    });
  });

  it('toChipDelta maps a change to the shape of the Usage delta chip', () => {
    expect(toChipDelta({ text: '+5%', tone: 'good', arrow: '▲ ' })).toEqual({
      direction: 'good',
      label: '+5%',
      glyph: '▲',
    });
    expect(toChipDelta({ text: '+5%', tone: 'good', arrow: '▲ ' }, false).glyph).toBe('');
  });
});
