// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useStoredOAuthLogin } from '../useStoredOAuthLogin.hooks';

// #7917: the toolkit-page login bar. The sign-in is exchanged and saved on the server; the browser never
// holds a token, "Connected" comes from the credential's `saved_login`, log out is a server call.
const mocks = vi.hoisted(() => ({
  items: [],
  testConnection: vi.fn(),
  logoutSavedLogin: vi.fn(),
  refetch: vi.fn(),
  handleConfigAuthRequired: vi.fn(),
  modalOptions: null,
  browserLogout: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  canManage: true,
}));

vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useCanManageTeamLogin: () => ({ canManageTeamLogin: mocks.canManage }),
}));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ user: { personal_project_id: 77 } }),
}));
vi.mock('@/api/configurations', () => ({
  useGetConfigurationsByTypeQuery: () => ({ data: { items: mocks.items }, refetch: mocks.refetch }),
  useTestConfigurationConnectionMutation: () => [mocks.testConnection],
}));
vi.mock('@/api/mcpOAuth', () => ({
  useLogoutMcpSavedLoginMutation: () => [mocks.logoutSavedLogin],
}));
vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthHelpers: { logout: mocks.browserLogout },
  useConfigOAuthModal: options => {
    mocks.modalOptions = options;
    return {
      handleConfigAuthRequired: mocks.handleConfigAuthRequired,
      getModalProps: () => ({ open: false }),
    };
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useToast: () => ({ toastSuccess: mocks.toastSuccess, toastError: mocks.toastError }),
}));

const AUTHORITY = 'https://login.microsoftonline.com/tenant-1';
const CREDENTIAL = {
  id: 3102,
  uuid: 'uuid-1',
  type: 'outlook',
  project_id: 77,
  elitea_title: 'outlook_team',
  data: { oauth_discovery_endpoint: AUTHORITY, client_id: 'client-1', saved_login: false },
  meta: {},
};
const CONNECTED = {
  ...CREDENTIAL,
  data: { ...CREDENTIAL.data, saved_login: true },
  meta: { login: { account: 'bot@x' } },
};
const REF = { elitea_title: 'outlook_team', private: true };
const getAuthority = credential => credential.data.oauth_discovery_endpoint;

const render = (extra = {}) =>
  renderHook(() =>
    useStoredOAuthLogin({
      configurationType: 'outlook',
      credentialRef: REF,
      projectId: 5,
      getAuthority,
      ...extra,
    }),
  );

describe('useStoredOAuthLogin (#7917)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.items = [CREDENTIAL];
    mocks.canManage = true;
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mocks.logoutSavedLogin.mockReturnValue({ unwrap: () => Promise.resolve({ ok: true }) });
  });

  it('is connected only by the saved login and shows its account', () => {
    mocks.items = [CONNECTED];
    const { result } = render();
    expect(result.current.isConnected).toBe(true);
    expect(result.current.account).toBe('bot@x');
  });

  it('is not connected while validation reports the saved login expired', () => {
    mocks.items = [CONNECTED];
    expect(render({ loginExpired: true }).result.current.isConnected).toBe(false);
  });

  it('asks the server to save the sign-in on this credential, in its own project', () => {
    render();
    expect(mocks.modalOptions.saveLogin).toEqual({ configurationUuid: 'uuid-1', credentialType: 'outlook' });
    expect(mocks.modalOptions.projectId).toBe(77);
    // The browser never sends the stored secret; the server reads it
    expect(mocks.modalOptions.credentials.client_secret).toBeUndefined();
  });

  it('tells the sign-in window whether the credential stores a client secret', () => {
    render();
    expect(mocks.modalOptions.credentials.has_mcp_client_secret).toBe(false);
    mocks.items = [{ ...CREDENTIAL, data: { ...CREDENTIAL.data, client_secret: '{{secret.cs}}' } }];
    render();
    expect(mocks.modalOptions.credentials.has_mcp_client_secret).toBe(true);
  });

  it('reloads the credential and reports success once the server saved the login', () => {
    const onLoginChange = vi.fn();
    render({ onLoginChange });
    act(() => mocks.modalOptions.onSaved());
    expect(mocks.refetch).toHaveBeenCalled();
    expect(onLoginChange).toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      'Connected! The login is saved for chats and scheduled runs.',
    );
  });

  it('opens the sign-in when the connection test asks for authorization', async () => {
    const authError = { status: 401, data: { requires_authorization: true, auth_metadata: {} } };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(authError) });
    const { result } = render();
    await act(() => result.current.login());
    expect(mocks.handleConfigAuthRequired).toHaveBeenCalledWith(
      authError.data,
      AUTHORITY,
      `uuid-1:${AUTHORITY}`,
    );
  });

  it('logs out on the server and drops any leftover browser token', async () => {
    mocks.items = [CONNECTED];
    const { result } = render();
    await act(() => result.current.logout());
    expect(mocks.logoutSavedLogin).toHaveBeenCalledWith({
      projectId: 77,
      configurationUuid: 'uuid-1',
      credentialType: 'outlook',
    });
    expect(mocks.browserLogout).toHaveBeenCalledWith(`uuid-1:${AUTHORITY}`);
  });

  it('reports a refused log out and keeps the login', async () => {
    mocks.items = [CONNECTED];
    mocks.logoutSavedLogin.mockReturnValue({
      unwrap: () =>
        Promise.reject({ data: { error_description: 'Viewers cannot log in or out on a team credential' } }),
    });
    const { result } = render();
    await act(() => result.current.logout());
    expect(mocks.toastError).toHaveBeenCalledWith('Viewers cannot log in or out on a team credential');
    expect(mocks.browserLogout).not.toHaveBeenCalled();
  });

  it('lets a Viewer neither log in nor out of a team credential', async () => {
    mocks.canManage = false;
    mocks.items = [CONNECTED];
    const { result } = renderHook(() =>
      useStoredOAuthLogin({
        configurationType: 'outlook',
        credentialRef: { elitea_title: 'outlook_team', private: false },
        projectId: 5,
        getAuthority,
      }),
    );
    expect(result.current.canManageLogin).toBe(false);
    await act(() => result.current.login());
    await act(() => result.current.logout());
    expect(mocks.testConnection).not.toHaveBeenCalled();
    expect(mocks.logoutSavedLogin).not.toHaveBeenCalled();
  });
});
