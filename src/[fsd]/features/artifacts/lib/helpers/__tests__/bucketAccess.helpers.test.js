import { describe, expect, it } from 'vitest';

import { hasBucketWriteAccess } from '../bucketAccess.helpers';

describe('hasBucketWriteAccess', () => {
  it('allows read/write buckets', () => {
    expect(hasBucketWriteAccess(['read', 'write'])).toBe(true);
  });

  it('denies read-only buckets and buckets with no access', () => {
    expect(hasBucketWriteAccess(['read'])).toBe(false);
    expect(hasBucketWriteAccess([])).toBe(false);
  });

  it('does not restrict a bucket that reports no permission list', () => {
    expect(hasBucketWriteAccess(undefined)).toBe(true);
  });
});
