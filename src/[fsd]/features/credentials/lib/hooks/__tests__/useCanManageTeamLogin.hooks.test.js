// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useCanManageTeamLogin } from '../useCanManageTeamLogin.hooks';

const mocks = vi.hoisted(() => ({ permissions: [], permissionsLoaded: true }));

vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({
    checkPermission: permission => mocks.permissions.includes(permission),
    permissionsLoaded: mocks.permissionsLoaded,
  }),
}));

const run = () => renderHook(() => useCanManageTeamLogin()).result.current;

describe('useCanManageTeamLogin', () => {
  beforeEach(() => {
    mocks.permissions = [];
    mocks.permissionsLoaded = true;
  });

  it('allows editors and admins, who hold the configuration update permission', () => {
    mocks.permissions = ['configurations.configuration.update'];
    expect(run().canManageTeamLogin).toBe(true);
  });

  it('refuses Viewers, who only read configurations', () => {
    mocks.permissions = ['configurations.configuration.details', 'configurations.configurations.list'];
    expect(run().canManageTeamLogin).toBe(false);
  });

  it('does not treat the user-management permission as the login permission', () => {
    mocks.permissions = ['configuration.users.users.edit'];
    expect(run().canManageTeamLogin).toBe(false);
  });

  it('reports whether the permission list has loaded', () => {
    mocks.permissionsLoaded = false;
    expect(run().permissionsLoaded).toBe(false);
  });
});
