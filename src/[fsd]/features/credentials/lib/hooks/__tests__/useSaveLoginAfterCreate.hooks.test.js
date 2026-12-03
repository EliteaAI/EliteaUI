// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useSaveLoginAfterCreate } from '../useSaveLoginAfterCreate.hooks';

// #7869: Login before the first Save left the token in the browser only. These tests pin that the
// first create follows up with a PUT carrying refresh_token, then re-keys the browser token.
const mocks = vi.hoisted(() => ({
  getRefreshToken: vi.fn(),
  moveToken: vi.fn(),
  removeToken: vi.fn(),
  updateConfiguration: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/api/configurations', () => ({
  useUpdateConfigurationMutation: () => [mocks.updateConfiguration],
}));
vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/mcp/lib/helpers', () => ({
  McpAuthHelpers: {
    getRefreshToken: mocks.getRefreshToken,
    moveToken: mocks.moveToken,
    removeToken: mocks.removeToken,
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToast: () => ({ toastError: mocks.toastError }) }));

const AUTHORITY = 'https://login.microsoftonline.com/tenant-1';
const SETTINGS = { oauth_discovery_endpoint: AUTHORITY };
const CREATED = {
  id: 42,
  uuid: 'uuid-42',
  project_id: 3,
  type: 'teams',
  data: { oauth_app_id: 'app-1', oauth_discovery_endpoint: AUTHORITY, scopes: ['x'] },
};

const SIGNED_IN = JSON.stringify([AUTHORITY, '', '', []]);

const run = async (created, settings = SETTINGS, preSaveLogin = SIGNED_IN) => {
  const { result } = renderHook(() => useSaveLoginAfterCreate());
  await act(() => result.current(created, settings, preSaveLogin));
};

describe('useSaveLoginAfterCreate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getRefreshToken.mockReturnValue('rt-browser');
    mocks.updateConfiguration.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  });

  it('stores the pre-save login on the new credential and re-keys the browser token', async () => {
    await run(CREATED);

    expect(mocks.getRefreshToken).toHaveBeenCalledWith(AUTHORITY);
    expect(mocks.updateConfiguration).toHaveBeenCalledWith({
      projectId: 3,
      configId: 42,
      body: { data: { ...CREATED.data, refresh_token: 'rt-browser' } },
    });
    expect(mocks.moveToken).toHaveBeenCalledWith(AUTHORITY, `uuid-42:${AUTHORITY}`);
    expect(mocks.removeToken).not.toHaveBeenCalled();
  });

  // Dataverse keeps no browser token once its login is saved (keepBrowserToken: false)
  it('drops the browser token instead of re-keying it for Dataverse', async () => {
    const tenantAuthority = 'https://login.microsoftonline.com/tenant-1';
    await run({ ...CREATED, type: 'dataverse' }, { tenant_id: 'tenant-1' });

    expect(mocks.updateConfiguration).toHaveBeenCalled();
    expect(mocks.moveToken).not.toHaveBeenCalled();
    expect(mocks.removeToken).toHaveBeenCalledWith(tenantAuthority);
  });

  it('does nothing when there was no sign-in before Save', async () => {
    mocks.getRefreshToken.mockReturnValue(null);
    await run(CREATED);
    expect(mocks.updateConfiguration).not.toHaveBeenCalled();
  });

  it('ignores a browser token when nobody signed in on this form', async () => {
    await run(CREATED, SETTINGS, null);
    expect(mocks.getRefreshToken).not.toHaveBeenCalled();
    expect(mocks.updateConfiguration).not.toHaveBeenCalled();
    expect(mocks.moveToken).not.toHaveBeenCalled();
  });

  it('skips the login when the sign-in settings changed before Save', async () => {
    await run(CREATED, { ...SETTINGS, client_id: 'another-app' });
    expect(mocks.updateConfiguration).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalled();
    // The unused sign-in is removed from the authority it was made with, so no orphan is left behind
    expect(mocks.removeToken).toHaveBeenCalledWith(AUTHORITY);
  });

  it('removes the orphan from the sign-in authority when the endpoint changed before Save', async () => {
    await run(CREATED, { oauth_discovery_endpoint: 'https://login.microsoftonline.com/tenant-2' });
    expect(mocks.removeToken).toHaveBeenCalledWith(AUTHORITY);
    expect(mocks.removeToken).not.toHaveBeenCalledWith('https://login.microsoftonline.com/tenant-2');
  });

  it('ignores types without a stored login', async () => {
    await run({ ...CREATED, type: 'github' });
    expect(mocks.getRefreshToken).not.toHaveBeenCalled();
  });

  it('drops the orphan browser token and warns when the login save fails', async () => {
    mocks.updateConfiguration.mockReturnValue({
      unwrap: () =>
        Promise.reject({ data: { error: 'Only project admins can log in or out on a team credential' } }),
    });
    await run(CREATED);

    expect(mocks.moveToken).not.toHaveBeenCalled();
    expect(mocks.removeToken).toHaveBeenCalledWith(AUTHORITY);
    expect(mocks.toastError).toHaveBeenCalledWith(
      'Only project admins can log in or out on a team credential',
    );
  });
});
