import { describe, expect, it, vi } from 'vitest';

import { TIME_FORMAT } from '@/common/constants';
import { timeFormatter } from '@/common/utils';

vi.mock('@/[fsd]/shared/config', () => ({ store: {} }));

describe('timeFormatter', () => {
  it('formats MMMDD without the year', () => {
    expect(timeFormatter('2024-06-07T12:00:00', TIME_FORMAT.MMMDD)).toBe('Jun, 07');
  });

  it('formats MMMDDYYYY with the year', () => {
    expect(timeFormatter('2024-06-07T12:00:00', TIME_FORMAT.MMMDDYYYY)).toBe('Jun 07, 2024');
  });
});
