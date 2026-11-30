// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PERMISSIONS } from '@/common/constants';
import '@testing-library/jest-dom/vitest';
import { cleanup, renderHook } from '@testing-library/react';

import { useComplexityAccess } from '../hooks/useRunComplexityColumn.hooks';

// #7784 review: "still loading" must not read as "denied", or a list mounts unfiltered and then remounts

const fixture = vi.hoisted(() => ({
  settings: { data: undefined, isLoading: true },
  permissions: [],
  permissionsLoaded: false,
}));

vi.mock('react-redux', () => ({ useDispatch: () => vi.fn() }));
vi.mock('@/[fsd]/features/settings/api/analyticsApi', () => ({ analyticsApi: { endpoints: {} } }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 3 }));
vi.mock('@/[fsd]/entities/run-history/lib/helpers', () => ({ parseRunTimestamp: () => NaN }));
vi.mock('@/api/platformSettings', () => ({ useGetPlatformSettingsQuery: () => fixture.settings }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({
    checkPermission: permission => fixture.permissions.includes(permission),
    permissionsLoaded: fixture.permissionsLoaded,
  }),
}));

const access = ({ settings, permissions = [], loaded = true }) => {
  fixture.settings = settings;
  fixture.permissions = permissions;
  fixture.permissionsLoaded = loaded;
  return renderHook(() => useComplexityAccess()).result.current;
};

describe('useComplexityAccess (EL-7784)', () => {
  afterEach(cleanup);

  it('is unknown and not allowed while the platform settings load', () => {
    expect(access({ settings: { data: undefined, isLoading: true } })).toEqual({
      isKnown: false,
      isAllowed: false,
    });
  });

  it('is unknown while permissions load once complexity is switched on', () => {
    expect(
      access({ settings: { data: { complexity_enabled: true }, isLoading: false }, loaded: false }),
    ).toEqual({ isKnown: false, isAllowed: false });
  });

  it('is known and allowed for a role holding the complexity permission', () => {
    expect(
      access({
        settings: { data: { complexity_enabled: true }, isLoading: false },
        permissions: [PERMISSIONS.complexity.view],
      }),
    ).toEqual({ isKnown: true, isAllowed: true });
  });

  it('is known and denied for a viewer', () => {
    expect(
      access({
        settings: { data: { complexity_enabled: true }, isLoading: false },
        permissions: [PERMISSIONS.chat.list],
      }),
    ).toEqual({ isKnown: true, isAllowed: false });
  });

  it('is known and denied while complexity is switched off, without waiting for permissions', () => {
    expect(
      access({ settings: { data: { complexity_enabled: false }, isLoading: false }, loaded: false }),
    ).toEqual({ isKnown: true, isAllowed: false });
  });

  it('counts a failed settings call as known, with complexity off', () => {
    expect(access({ settings: { data: undefined, isLoading: false } })).toEqual({
      isKnown: true,
      isAllowed: false,
    });
  });
});
