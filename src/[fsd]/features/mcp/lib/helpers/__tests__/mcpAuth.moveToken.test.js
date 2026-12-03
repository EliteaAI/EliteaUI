// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getRefreshToken, moveToken, setAccessToken } from '../mcpAuth.helpers';

vi.hoisted(() => {
  const buildStorage = () => {
    const values = new Map();
    return {
      clear: () => values.clear(),
      getItem: key => (values.has(key) ? values.get(key) : null),
      removeItem: key => values.delete(key),
      setItem: (key, value) => values.set(key, String(value)),
    };
  };
  Object.defineProperty(globalThis, 'localStorage', { value: buildStorage(), configurable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: buildStorage(), configurable: true });
});

vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuthFlow.helpers', () => ({ triggerProactiveRefresh: vi.fn() }));

// #7869: a sign-in on an unsaved credential form is keyed by the bare authority (no uuid yet);
// after the first Save it must move to "<uuid>:<authority>" so the saved form finds it.
const AUTHORITY = 'https://login.microsoftonline.com/tenant-1';
const SCOPED = `uuid-1:${AUTHORITY}`;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('moveToken (#7869)', () => {
  it('re-keys a bare-authority token to the credential-scoped key', () => {
    setAccessToken(AUTHORITY, 'access', 3600, null, null, 'rt-1');

    expect(moveToken(AUTHORITY, SCOPED)).toBe(true);
    expect(getRefreshToken(SCOPED)).toBe('rt-1');
    expect(getRefreshToken(AUTHORITY)).toBeNull();
  });

  it('does nothing when there is no token to move', () => {
    expect(moveToken(AUTHORITY, SCOPED)).toBe(false);
    expect(getRefreshToken(SCOPED)).toBeNull();
  });
});
