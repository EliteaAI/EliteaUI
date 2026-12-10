// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useStoredOAuthLogin } from '../useStoredOAuthLogin.hooks';

const mocks = vi.hoisted(() => ({
  items: [],
  testConnection: vi.fn(),
  updateConfiguration: vi.fn(),
  handleConfigAuthRequired: vi.fn(),
  onOAuthSuccess: null,
  getRefreshToken: vi.fn(),
  logout: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  browserLoggedIn: false,
  isAdmin: true,
}));

vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));

vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({
    checkPermission: permission => permission === 'configurations.configuration.update' && mocks.isAdmin,
  }),
}));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ user: { personal_project_id: 77 } }),
}));

vi.mock('@/api/configurations', () => ({
  useGetConfigurationsByTypeQuery: () => ({ data: { items: mocks.items } }),
  useTestConfigurationConnectionMutation: () => [mocks.testConnection],
  useUpdateConfigurationMutation: () => [mocks.updateConfiguration],
}));

vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthHelpers: { getRefreshToken: mocks.getRefreshToken, logout: mocks.logout },
  useMcpTokenChange: () => ({ isLoggedIn: mocks.browserLoggedIn }),
  useConfigOAuthModal: options => {
    mocks.onOAuthSuccess = options.onSuccess;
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
  id: 3094,
  uuid: 'uuid-1',
  project_id: 77,
  elitea_title: 'onecrm_dataverse',
  data: { url: 'https://org.crm4.dynamics.com', client_id: 'client-1', client_secret: '{{secret.s}}' },
};
const CONNECTED = { ...CREDENTIAL, data: { ...CREDENTIAL.data, refresh_token: '{{secret.r}}' } };
const REF = { elitea_title: 'onecrm_dataverse', private: true };

const getAuthority = (_credential, errorData) => errorData.auth_metadata.server_url;

const render = (ref = REF, onLoginChange, extra = {}) =>
  renderHook(() =>
    useStoredOAuthLogin({
      configurationType: 'dataverse',
      credentialRef: ref,
      projectId: 5,
      getAuthority,
      onLoginChange,
      ...extra,
    }),
  );

describe('useStoredOAuthLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.browserLoggedIn = false;
    mocks.isAdmin = true;
    mocks.items = [CREDENTIAL];
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.resolve({ success: true }) });
    mocks.updateConfiguration.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  });

  it('reports connected only when the credential holds a saved login', () => {
    expect(render().result.current.isConnected).toBe(false);
    mocks.items = [CONNECTED];
    expect(render().result.current.isConnected).toBe(true);
  });

  it('renders nothing for a toolkit without a resolvable credential', () => {
    mocks.items = [];
    expect(render().result.current.hasCredential).toBe(false);
  });

  it('opens the Authorize modal with a credential-scoped token key when the backend asks for login', async () => {
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: AUTHORITY } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    const { result } = render();

    await act(async () => result.current.login());

    expect(mocks.testConnection).toHaveBeenCalledWith({
      projectId: 77,
      configType: 'dataverse',
      body: { ...CREDENTIAL.data, configuration_uuid: 'uuid-1' },
    });
    expect(mocks.handleConfigAuthRequired).toHaveBeenCalledWith(error.data, AUTHORITY, `uuid-1:${AUTHORITY}`);
  });

  it('only tests the connection when a login is already saved', async () => {
    mocks.items = [CONNECTED];
    const { result } = render();

    await act(async () => result.current.login());

    expect(mocks.toastSuccess).toHaveBeenCalledWith('The connection is OK!');
    expect(mocks.handleConfigAuthRequired).not.toHaveBeenCalled();
  });

  it('saves the refresh token on the credential after Authorize, then clears it from the browser', async () => {
    // Scheduled runs read the vault copy, so the browser-held token is dropped once it is stored.
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: AUTHORITY } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    mocks.getRefreshToken.mockReturnValue('refresh-abc');
    const { result } = render();
    await act(async () => result.current.login());

    await act(async () => mocks.onOAuthSuccess());

    expect(mocks.getRefreshToken).toHaveBeenCalledWith(`uuid-1:${AUTHORITY}`);
    expect(mocks.updateConfiguration).toHaveBeenCalledWith({
      projectId: 77,
      configId: 3094,
      body: { data: { ...CREDENTIAL.data, refresh_token: 'refresh-abc' } },
    });
    expect(mocks.logout).toHaveBeenCalledWith(`uuid-1:${AUTHORITY}`);
    expect(mocks.toastSuccess).toHaveBeenCalled();
  });

  it('tells the user when Microsoft returned no refresh token', async () => {
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: AUTHORITY } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    mocks.getRefreshToken.mockReturnValue(null);
    const { result } = render();
    await act(async () => result.current.login());

    await act(async () => mocks.onOAuthSuccess());

    expect(mocks.updateConfiguration).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalled();
    // Browser-held OAuth state is cleared even though nothing was saved
    expect(mocks.logout).toHaveBeenCalledWith(`uuid-1:${AUTHORITY}`);
  });

  it('clears the browser token and reports failure when saving to the credential fails', async () => {
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: AUTHORITY } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    mocks.getRefreshToken.mockReturnValue('refresh-abc');
    mocks.updateConfiguration.mockReturnValue({ unwrap: () => Promise.reject(new Error('save failed')) });
    const { result } = render();
    await act(async () => result.current.login());

    await act(async () => mocks.onOAuthSuccess());

    expect(mocks.toastError).toHaveBeenCalledWith('Could not save the login to the credential.');
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.logout).toHaveBeenCalledWith(`uuid-1:${AUTHORITY}`);
  });

  it('signs in by the reference of the credential, not by its vault reference', () => {
    render();

    expect(mocks.modalOptions.credentials.configuration_uuid).toBe('uuid-1');
    expect(mocks.modalOptions.credentials.configuration_project_id).toBe(77);
    expect(mocks.modalOptions.credentials.credential_type).toBe('dataverse');
  });

  it('references the team project for a team credential', () => {
    mocks.items = [{ ...CREDENTIAL, project_id: 5 }];
    render({ elitea_title: 'onecrm_dataverse', private: false });

    expect(mocks.modalOptions.credentials.configuration_project_id).toBe(5);
  });

  it('references the project of a shared credential, not the open project', () => {
    mocks.items = [{ ...CREDENTIAL, project_id: 1 }];
    render({ elitea_title: 'onecrm_dataverse', private: false });

    expect(mocks.modalOptions.credentials.configuration_project_id).toBe(1);
  });

  it('omits the project when the credential row holds no project id', () => {
    mocks.items = [{ ...CREDENTIAL, project_id: undefined }];
    render({ elitea_title: 'onecrm_dataverse', private: false });

    expect(mocks.modalOptions.credentials.configuration_uuid).toBe('uuid-1');
    expect(mocks.modalOptions.credentials.configuration_project_id).toBeUndefined();
  });

  it('sends no reference while the credential is not loaded', () => {
    mocks.items = [];
    render();

    expect(mocks.modalOptions.credentials.configuration_uuid).toBeUndefined();
  });

  it('suppresses the generic modal toast so success is reported only after saving', () => {
    render();
    expect(mocks.modalOptions.showSuccessToast).toBe(false);
  });

  it('logout removes the saved login by leaving the key out of the update', async () => {
    mocks.items = [CONNECTED];
    const { result } = render();

    await act(async () => result.current.logout());

    expect(mocks.updateConfiguration).toHaveBeenCalledWith({
      projectId: 77,
      configId: 3094,
      body: { data: CREDENTIAL.data },
    });
  });

  it('updates a non-private credential in the toolkit project', async () => {
    mocks.items = [CONNECTED];
    const { result } = render({ elitea_title: 'onecrm_dataverse', private: false });

    await act(async () => result.current.logout());

    expect(mocks.updateConfiguration).toHaveBeenCalledWith(expect.objectContaining({ projectId: 5 }));
  });

  it('runs the code exchange in the project that owns a private credential, not the page project', () => {
    // The client secret is a vault reference that only resolves in its own (personal) project.
    render();
    expect(mocks.modalOptions.projectId).toBe(77);
  });

  it('runs the code exchange in the page project for a project credential', () => {
    render({ elitea_title: 'onecrm_dataverse', private: false });
    expect(mocks.modalOptions.projectId).toBe(5);
  });

  it('notifies the page after a saved login so stale validation warnings are refreshed', async () => {
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: AUTHORITY } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    mocks.getRefreshToken.mockReturnValue('refresh-abc');
    const onLoginChange = vi.fn();
    const { result } = render(REF, onLoginChange);
    await act(async () => result.current.login());

    await act(async () => mocks.onOAuthSuccess());

    expect(onLoginChange).toHaveBeenCalledTimes(1);
  });

  it('does not notify the page when saving the login fails', async () => {
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: AUTHORITY } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    mocks.getRefreshToken.mockReturnValue('refresh-abc');
    mocks.updateConfiguration.mockReturnValue({ unwrap: () => Promise.reject(new Error('save failed')) });
    const onLoginChange = vi.fn();
    const { result } = render(REF, onLoginChange);
    await act(async () => result.current.login());

    await act(async () => mocks.onOAuthSuccess());

    expect(onLoginChange).not.toHaveBeenCalled();
  });

  it('notifies the page after logout', async () => {
    mocks.items = [CONNECTED];
    const onLoginChange = vi.fn();
    const { result } = render(REF, onLoginChange);

    await act(async () => result.current.logout());

    expect(onLoginChange).toHaveBeenCalledTimes(1);
  });

  it('treats a saved login the last validation rejected as not connected, so Login reopens the popup', () => {
    mocks.items = [CONNECTED];
    expect(render(REF, undefined, { loginExpired: true }).result.current.isConnected).toBe(false);
  });

  it('counts a live browser token as connected only when the browser token is kept', () => {
    mocks.browserLoggedIn = true;
    expect(render().result.current.isConnected).toBe(false);
    expect(render(REF, undefined, { keepBrowserToken: true }).result.current.isConnected).toBe(true);
  });

  it('keeps the browser token after saving the login when asked to', async () => {
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: AUTHORITY } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    mocks.getRefreshToken.mockReturnValue('refresh-abc');
    const { result } = render(REF, undefined, { keepBrowserToken: true });
    await act(async () => result.current.login());

    await act(async () => mocks.onOAuthSuccess());

    expect(mocks.updateConfiguration).toHaveBeenCalled();
    expect(mocks.logout).not.toHaveBeenCalled();
  });

  it('keys the login by the authority the caller derives from the credential, not the 401 server_url', async () => {
    // Outlook, Teams and SharePoint 401s name Graph or the site as server_url, not the Entra authority.
    const error = {
      status: 401,
      data: { requires_authorization: true, auth_metadata: { server_url: 'https://graph.microsoft.com' } },
    };
    mocks.testConnection.mockReturnValue({ unwrap: () => Promise.reject(error) });
    mocks.items = [{ ...CREDENTIAL, data: { ...CREDENTIAL.data, oauth_discovery_endpoint: AUTHORITY } }];
    const { result } = render(REF, undefined, {
      getAuthority: credential => credential.data.oauth_discovery_endpoint,
    });

    await act(async () => result.current.login());

    expect(mocks.handleConfigAuthRequired).toHaveBeenCalledWith(error.data, AUTHORITY, `uuid-1:${AUTHORITY}`);
  });

  it('passes the credential scopes to the authorize dialog', () => {
    mocks.items = [{ ...CREDENTIAL, data: { ...CREDENTIAL.data, scopes: ['Mail.Read'] } }];
    render();
    expect(mocks.modalOptions.credentials.scopes).toEqual(['Mail.Read']);
  });

  it('logout also removes the kept browser token', async () => {
    mocks.items = [{ ...CONNECTED, data: { ...CONNECTED.data, oauth_discovery_endpoint: AUTHORITY } }];
    mocks.browserLoggedIn = true;
    const { result } = render(REF, undefined, { keepBrowserToken: true });

    await act(async () => result.current.logout());

    expect(mocks.logout).toHaveBeenCalledWith(`uuid-1:${AUTHORITY}`);
    expect(mocks.updateConfiguration).toHaveBeenCalled();
  });

  it('logout leaves the browser store alone when there is no browser token', async () => {
    mocks.items = [{ ...CONNECTED, data: { ...CONNECTED.data, oauth_discovery_endpoint: AUTHORITY } }];
    const { result } = render(REF, undefined, { keepBrowserToken: true });

    await act(async () => result.current.logout());

    expect(mocks.logout).not.toHaveBeenCalled();
    expect(mocks.updateConfiguration).toHaveBeenCalled();
  });

  it('never builds a token key from a credential without an authority', async () => {
    mocks.items = [CONNECTED];
    mocks.browserLoggedIn = true;
    const { result } = render(REF, undefined, { keepBrowserToken: true });

    await act(async () => result.current.logout());

    expect(mocks.logout).not.toHaveBeenCalledWith('uuid-1:undefined');
  });

  describe('who may log in or out', () => {
    // Everyone in a team project runs on a team credential's stored login, so only admins manage it.
    const TEAM_REF = { elitea_title: 'onecrm_dataverse', private: false };

    it('an editor on a team credential can neither log in nor out', async () => {
      mocks.isAdmin = false;
      mocks.items = [CONNECTED];
      const { result } = render(TEAM_REF);

      expect(result.current.canManageLogin).toBe(false);
      await act(async () => result.current.login());
      await act(async () => result.current.logout());

      expect(mocks.testConnection).not.toHaveBeenCalled();
      expect(mocks.updateConfiguration).not.toHaveBeenCalled();
    });

    it('an editor still sees whether the team credential is connected', () => {
      mocks.isAdmin = false;
      mocks.items = [CONNECTED];
      expect(render(TEAM_REF).result.current.isConnected).toBe(true);
    });

    it('a project admin manages the team credential login', () => {
      expect(render(TEAM_REF).result.current.canManageLogin).toBe(true);
    });

    it('anyone manages the login of their own private credential', () => {
      mocks.isAdmin = false;
      expect(render(REF).result.current.canManageLogin).toBe(true);
    });

    it('shows the server refusal when a save is rejected', async () => {
      mocks.items = [CONNECTED];
      mocks.updateConfiguration.mockReturnValue({
        unwrap: () =>
          Promise.reject({ status: 403, data: { error: 'Only project admins can log in or out' } }),
      });
      const { result } = render(TEAM_REF);

      await act(async () => result.current.logout());

      expect(mocks.toastError).toHaveBeenCalledWith('Only project admins can log in or out');
    });
  });
});
