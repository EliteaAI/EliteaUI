import { describe, expect, it } from 'vitest';

import { AppFrameConstants } from '../index.js';

const BASE_FLAGS = ['allow-same-origin', 'allow-scripts', 'allow-forms', 'allow-popups', 'allow-downloads'];

const flagsOf = value => value.split(' ');

describe('AppFrameConstants', () => {
  it('APP_FRAME_SANDBOX holds exactly the five flags and allows downloads', () => {
    const flags = flagsOf(AppFrameConstants.APP_FRAME_SANDBOX);

    expect(flags).toContain('allow-downloads');
    expect([...flags].sort()).toEqual([...BASE_FLAGS].sort());
  });

  it('APP_FRAME_SANDBOX_WITH_STORAGE_ACCESS is the base string plus the storage access flag', () => {
    const flags = flagsOf(AppFrameConstants.APP_FRAME_SANDBOX_WITH_STORAGE_ACCESS);

    expect(flags).toContain('allow-downloads');
    expect([...flags].sort()).toEqual([...BASE_FLAGS, 'allow-storage-access-by-user-activation'].sort());
  });

  it('keeps the storage access flag out of the base string', () => {
    expect(flagsOf(AppFrameConstants.APP_FRAME_SANDBOX)).not.toContain(
      'allow-storage-access-by-user-activation',
    );
  });

  it('has no duplicate flag and no extra space in either string', () => {
    [AppFrameConstants.APP_FRAME_SANDBOX, AppFrameConstants.APP_FRAME_SANDBOX_WITH_STORAGE_ACCESS].forEach(
      value => {
        const flags = flagsOf(value);

        expect(new Set(flags).size).toBe(flags.length);
        expect(flags.every(flag => flag.length > 0)).toBe(true);
      },
    );
  });
});
