// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useTeamLoginAccess } from '../useTeamLoginAccess.hooks';

// A team credential is one shared account kept up by project admins, so only they sign in or out of it.
// The owner of a personal credential always may.
const mocks = vi.hoisted(() => ({
  isAdmin: false,
  personalItems: [],
  isFetching: false,
  lookup: vi.fn(),
}));

vi.mock('react-redux', () => ({ useSelector: selector => selector({ user: { personal_project_id: 77 } }) }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({
    checkPermission: permission => permission === 'configuration.users.users.edit' && mocks.isAdmin,
  }),
}));
vi.mock('@/api/configurations', () => ({
  useGetConfigurationsByTypeQuery: (args, options) => {
    mocks.lookup(args, options);
    return { data: options?.skip ? undefined : { items: mocks.personalItems }, isFetching: mocks.isFetching };
  },
}));
vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));

const HINT = 'Only project admins can log in or out on a team credential';
const run = options => renderHook(() => useTeamLoginAccess(options)).result.current;

describe('useTeamLoginAccess', () => {
  beforeEach(() => {
    mocks.isAdmin = false;
    mocks.personalItems = [];
    mocks.isFetching = false;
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
});
