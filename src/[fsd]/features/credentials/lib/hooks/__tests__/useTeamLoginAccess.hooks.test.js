// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useTeamLoginAccess } from '../useTeamLoginAccess.hooks';

// A team credential is one shared account kept up by project editors and admins, so Viewers cannot sign in or out of it.
// The owner of a personal credential always may.
const mocks = vi.hoisted(() => ({
  isAdmin: false,
  personalItems: [],
  isFetching: false,
  permissionsLoaded: true,
  lookup: vi.fn(),
}));

vi.mock('@/[fsd]/shared/config/store', () => ({ default: {} }));
vi.mock('react-redux', () => ({ useSelector: selector => selector({ user: { personal_project_id: 77 } }) }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({
    checkPermission: permission => permission === 'configurations.configuration.update' && mocks.isAdmin,
    permissionsLoaded: mocks.permissionsLoaded,
  }),
}));
vi.mock('@/api/configurations', async importOriginal => ({
  ...(await importOriginal()),
  useGetConfigurationsByTypeQuery: (args, options) => {
    mocks.lookup(args, options);
    return { data: options?.skip ? undefined : { items: mocks.personalItems }, isFetching: mocks.isFetching };
  },
}));
vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));

const HINT = 'Viewers cannot log in or out on a team credential';
const run = options => renderHook(() => useTeamLoginAccess(options)).result.current;

describe('useTeamLoginAccess', () => {
  beforeEach(() => {
    mocks.isAdmin = false;
    mocks.personalItems = [];
    mocks.isFetching = false;
    mocks.permissionsLoaded = true;
    mocks.lookup.mockClear();
  });

  it('blocks a member on a team credential whose project is known, with the admin-only hint', () => {
    expect(run({ toolkitType: 'outlook', credentialUuid: 'uuid-1', credentialProjectId: 596 })).toMatchObject(
      {
        isBlocked: true,
        hint: HINT,
      },
    );
  });

  it('lets a project admin sign in', () => {
    mocks.isAdmin = true;
    expect(run({ toolkitType: 'outlook', credentialUuid: 'uuid-1', credentialProjectId: 596 })).toMatchObject(
      {
        isBlocked: false,
        hint: '',
      },
    );
  });

  it('lets the owner sign in on a credential of their own personal project', () => {
    expect(run({ toolkitType: 'teams', credentialUuid: 'uuid-1', credentialProjectId: 77 }).isBlocked).toBe(
      false,
    );
    // the project id may arrive as text
    expect(run({ toolkitType: 'teams', credentialUuid: 'uuid-1', credentialProjectId: '77' }).isBlocked).toBe(
      false,
    );
  });

  it('finds a personal credential by its uuid when the surface does not know the project', () => {
    mocks.personalItems = [{ uuid: 'uuid-1' }];
    expect(run({ toolkitType: 'sharepoint', credentialUuid: 'uuid-1' }).isBlocked).toBe(false);
    expect(mocks.lookup).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 77, type: 'sharepoint' }),
      expect.objectContaining({ skip: false }),
    );
  });

  it('treats a credential that is not in the personal project as a team credential', () => {
    mocks.personalItems = [{ uuid: 'someone-elses' }];
    expect(run({ toolkitType: 'sharepoint', credentialUuid: 'uuid-1' }).isBlocked).toBe(true);
  });

  it('never looks the personal list up for an admin, or when the project is known', () => {
    mocks.isAdmin = true;
    run({ toolkitType: 'outlook', credentialUuid: 'uuid-1' });
    expect(mocks.lookup).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ skip: true }));

    mocks.isAdmin = false;
    run({ toolkitType: 'outlook', credentialUuid: 'uuid-1', credentialProjectId: 596 });
    expect(mocks.lookup).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ skip: true }));
  });

  it.each([
    ['a type that keeps no Microsoft login', { toolkitType: 'jira', credentialUuid: 'uuid-1' }],
    ['a toolkit type that is not given', { credentialUuid: 'uuid-1' }],
    ['a sign-in that names no credential', { toolkitType: 'outlook' }],
    ['no options at all', undefined],
  ])('blocks nothing for %s', (_name, options) => {
    expect(run(options)).toMatchObject({ isBlocked: false, hint: '' });
  });

  it('stays blocked while the personal list is still loading', () => {
    mocks.isFetching = true;
    expect(run({ toolkitType: 'outlook', credentialUuid: 'uuid-1' })).toMatchObject({
      isBlocked: true,
      isChecking: true,
    });
  });

  it('reports it is still checking while the permission list loads, so an admin is not judged early', () => {
    mocks.permissionsLoaded = false;
    const result = run({ toolkitType: 'outlook', credentialUuid: 'uuid-1', credentialProjectId: 596 });

    expect(result.isChecking).toBe(true);
    expect(mocks.lookup).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: false }),
    );
  });

  it('is done checking once permissions are loaded and the credential project is known', () => {
    expect(
      run({ toolkitType: 'outlook', credentialUuid: 'uuid-1', credentialProjectId: 596 }).isChecking,
    ).toBe(false);
  });

  it('never reports checking for a credential type that has no stored login', () => {
    mocks.permissionsLoaded = false;
    expect(run({ toolkitType: 'jira', credentialUuid: 'uuid-1' }).isChecking).toBe(false);
  });
});
