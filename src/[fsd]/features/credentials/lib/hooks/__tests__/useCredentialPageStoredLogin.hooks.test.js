// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useCredentialPageStoredLogin } from '../useCredentialPageStoredLogin.hooks';

// #7917: the credential page reads the login from `saved_login` and logs out through the server.
const mocks = vi.hoisted(() => ({ logout: vi.fn(), toastError: vi.fn(), canManage: true }));

vi.mock('react-redux', () => ({ useSelector: selector => selector({ user: { personal_project_id: 77 } }) }));
vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useCanManageTeamLogin: () => ({ canManageTeamLogin: mocks.canManage }),
}));
vi.mock('@/api/mcpOAuth', () => ({ useLogoutMcpSavedLoginMutation: () => [mocks.logout] }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToast: () => ({ toastError: mocks.toastError }) }));

const TEAM = {
  id: 9,
  uuid: 'u-9',
  type: 'teams',
  project_id: 5,
  data: { saved_login: true },
  meta: { login: { account: 'bot@x' } },
};
const run = credential => renderHook(() => useCredentialPageStoredLogin({ credential })).result.current;

describe('useCredentialPageStoredLogin (#7917)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canManage = true;
    mocks.logout.mockReturnValue({ unwrap: () => Promise.resolve({ ok: true }) });
  });

  it('reports the saved login, its account and the save target of a saved credential', () => {
    const login = run(TEAM);
    expect(login).toMatchObject({ enabled: true, hasStoredLogin: true, account: 'bot@x' });
    expect(login.saveLogin).toEqual({ configurationUuid: 'u-9', credentialType: 'teams' });
  });

  it('is off for an unsaved credential and for types without a saved login', () => {
    expect(run({ ...TEAM, id: undefined }).enabled).toBe(false);
    expect(run({ ...TEAM, type: 'github' }).enabled).toBe(false);
  });

  it('never treats a leftover refresh_token field as a saved login', () => {
    expect(run({ ...TEAM, data: { refresh_token: 'x' } }).hasStoredLogin).toBe(false);
  });

  it('removes the login through the server', async () => {
    const login = run(TEAM);
    let removed;
    await act(async () => {
      removed = await login.removeLogin();
    });
    expect(removed).toBe(true);
    expect(mocks.logout).toHaveBeenCalledWith({
      projectId: 5,
      configurationUuid: 'u-9',
      credentialType: 'teams',
    });
  });

  it('keeps the dialog open when the server refuses the log out', async () => {
    mocks.logout.mockReturnValue({ unwrap: () => Promise.reject({ data: { error_description: 'no' } }) });
    const login = run(TEAM);
    let removed;
    await act(async () => {
      removed = await login.removeLogin();
    });
    expect(removed).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith('no');
  });

  it('lets a Viewer of a team credential not remove it, but the owner of a private one may', async () => {
    mocks.canManage = false;
    expect(await run(TEAM).removeLogin()).toBe(false);
    expect(run({ ...TEAM, project_id: 77 }).canManageLogin).toBe(true);
  });
});
