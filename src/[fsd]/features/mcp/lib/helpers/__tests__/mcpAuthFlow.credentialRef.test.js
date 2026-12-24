// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { store } from '@/[fsd]/shared/config';
import { mcpOAuthApi } from '@/api/mcpOAuth';

import * as McpAuthHelpers from '../mcpAuth.helpers';
import { refreshAccessToken, startMcpAuthFlow, triggerProactiveRefresh } from '../mcpAuthFlow.helpers';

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

vi.mock('@/[fsd]/shared/config', () => ({ store: { dispatch: vi.fn() } }));
vi.mock('@/api/toolkits', () => ({
  toolkitsApi: { endpoints: { toolkitsDetails: { initiate: vi.fn(args => ({ toolkit: args })) } } },
}));
vi.mock('@/api/mcpOAuth', () => ({
  mcpOAuthApi: {
    endpoints: {
      exchangeMcpOAuthToken: { initiate: vi.fn(body => ({ exchange: body })) },
      refreshMcpOAuthToken: { initiate: vi.fn(body => ({ refresh: body })) },
      registerMcpDynamicClient: { initiate: vi.fn(body => ({ register: body })) },
    },
  },
}));
vi.mock('../mcpAuth.helpers', () => ({
  isPrebuildMcpType: type => Boolean(type?.startsWith('mcp_')),
  canonicalizeServerUrl: url => url,
  getTokenInfo: vi.fn(),
  getRefreshToken: () => 'refresh-me',
  getSavedCredentials: vi.fn(),
  markRefreshPending: vi.fn(),
  clearRefreshPending: vi.fn(),
  setAccessToken: vi.fn(),
  logout: vi.fn(),
}));
vi.mock('../mcpAuthWindow.helpers', () => ({
  navigateAuthPopup: vi.fn(),
  createAuthorizationMonitor: (_authWindow, _state, onSuccess) => {
    onSuccess({ code: 'auth-code' });
    return () => {};
  },
}));

const SERVER_URL = 'https://teams.example.test/oauth';
const TOKEN_ENDPOINT = 'https://login.microsoftonline.com/tenant/oauth2/v2.0/token';
const VAULT_REFERENCE = '{{secret.teams_client_secret}}';
const CREDENTIAL_REF = {
  configurationUuid: 'cfg-uuid-1',
  configurationProjectId: 42,
  credentialType: 'teams',
};

const authorizationServer = {
  issuer: 'https://login.microsoftonline.com/tenant/v2.0',
  authorization_endpoint: 'https://login.microsoftonline.com/tenant/oauth2/v2.0/authorize',
  token_endpoint: TOKEN_ENDPOINT,
  registration_endpoint: 'https://login.microsoftonline.com/register',
  code_challenge_methods_supported: ['S256'],
};

const signIn = async (extra = {}) => {
  await startMcpAuthFlow({
    serverUrl: SERVER_URL,
    resourceMetadata: {
      authorization_servers: ['https://login.microsoftonline.com/tenant/v2.0'],
      oauth_authorization_server: authorizationServer,
    },
    clientId: 'own-client',
    clientSecret: VAULT_REFERENCE,
    authWindow: { closed: false },
    projectId: 42,
    ...extra,
  });
  const [exchangeBody] = mcpOAuthApi.endpoints.exchangeMcpOAuthToken.initiate.mock.calls[0];
  const [, , , , , , storedMetadata] = McpAuthHelpers.setAccessToken.mock.calls[0] || [];
  return { exchangeBody, storedMetadata };
};

const lastRefreshBody = () => {
  const calls = mcpOAuthApi.endpoints.refreshMcpOAuthToken.initiate.mock.calls;
  return calls[calls.length - 1][0];
};

const storedToken = (extra = {}) => ({
  refresh_token: 'refresh-me',
  token_endpoint: TOKEN_ENDPOINT,
  client_id: 'own-client',
  project_id: 42,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  McpAuthHelpers.getSavedCredentials.mockReturnValue(null);
  store.dispatch.mockImplementation(async action => {
    if (action.register) return { data: { client_id: 'dcr-client', client_secret: 'dcr-secret' } };
    return { data: { access_token: 'issued', refresh_token: 'next-refresh', expires_in: 3600 } };
  });
});

describe('#8086 the client of a pre-configured server', () => {
  const withoutRegistration = { ...authorizationServer, registration_endpoint: undefined };
  const signInToCatalogue = extra =>
    signIn({
      toolkitType: 'mcp_example',
      clientSecret: undefined,
      resourceMetadata: { oauth_authorization_server: withoutRegistration },
      ...extra,
    });

  it('typed into the sign-in window reaches the server when the login is saved', async () => {
    const { exchangeBody } = await signInToCatalogue({ saveLogin: { configurationUuid: 'cfg-uuid-1' } });

    expect(exchangeBody).toMatchObject({ save_login: true, client_id: 'own-client' });
  });

  it('is looked up by the server for a browser sign-in', async () => {
    const { exchangeBody } = await signInToCatalogue();

    expect(exchangeBody.client_id).toBeUndefined();
    expect(exchangeBody.toolkit_type).toBe('mcp_example');
  });
});

describe('sign in with a credential reference', () => {
  it('sends the credential reference and no vault reference in the code exchange', async () => {
    const { exchangeBody } = await signIn({ credentialRef: CREDENTIAL_REF });

    expect(exchangeBody.configuration_uuid).toBe('cfg-uuid-1');
    expect(exchangeBody.configuration_project_id).toBe(42);
    expect(exchangeBody.credential_type).toBe('teams');
    expect(exchangeBody.client_secret).toBeUndefined();
    expect(exchangeBody.client_id).toBe('own-client');
  });

  it('stores the three reference fields and no secret in the token', async () => {
    const { storedMetadata } = await signIn({ credentialRef: CREDENTIAL_REF });

    expect(storedMetadata.configuration_uuid).toBe('cfg-uuid-1');
    expect(storedMetadata.configuration_project_id).toBe(42);
    expect(storedMetadata.credential_type).toBe('teams');
    expect(storedMetadata.client_secret).toBeUndefined();
  });

  it('still sends the secret that a dynamic client registration issued', async () => {
    const { exchangeBody, storedMetadata } = await signIn({
      credentialRef: CREDENTIAL_REF,
      clientId: undefined,
    });

    expect(exchangeBody.client_secret).toBe('dcr-secret');
    expect(exchangeBody.used_dcr).toBe(true);
    expect(exchangeBody.configuration_uuid).toBe('cfg-uuid-1');
    expect(storedMetadata.client_secret).toBe('dcr-secret');
  });

  it('keeps sending a typed secret when there is no credential reference', async () => {
    const { exchangeBody, storedMetadata } = await signIn({ clientSecret: 'typed-secret' });

    expect(exchangeBody.client_secret).toBe('typed-secret');
    expect(exchangeBody.configuration_uuid).toBeUndefined();
    expect(exchangeBody.configuration_project_id).toBeUndefined();
    expect(storedMetadata.client_secret).toBe('typed-secret');
  });

  it('sends a reference without a project when the credential has none', async () => {
    const { exchangeBody } = await signIn({
      credentialRef: { configurationUuid: 'cfg-uuid-1', credentialType: 'teams' },
    });

    expect(exchangeBody.configuration_uuid).toBe('cfg-uuid-1');
    expect(exchangeBody.configuration_project_id).toBeUndefined();
  });

  it('lets a saved login keep its own uuid and sends no stored-credential fields', async () => {
    const { exchangeBody } = await signIn({
      saveLogin: { configurationUuid: 'saved-uuid' },
      credentialRef: CREDENTIAL_REF,
    });

    expect(exchangeBody.save_login).toBe(true);
    expect(exchangeBody.configuration_uuid).toBe('saved-uuid');
    expect(exchangeBody.configuration_project_id).toBeUndefined();
  });
});

describe('refresh with a credential reference', () => {
  it('refreshAccessToken sends the reference from the token and no secret', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue({
      configuration_uuid: 'cfg-uuid-1',
      configuration_project_id: 42,
      credential_type: 'teams',
    });

    await refreshAccessToken({
      serverUrl: SERVER_URL,
      tokenEndpoint: TOKEN_ENDPOINT,
      clientId: 'own-client',
      clientSecret: VAULT_REFERENCE,
      projectId: 42,
    });

    const body = lastRefreshBody();
    expect(body.configuration_uuid).toBe('cfg-uuid-1');
    expect(body.configuration_project_id).toBe(42);
    expect(body.credential_type).toBe('teams');
    expect(body.client_secret).toBeUndefined();
    const [, , , , , , storedMetadata] = McpAuthHelpers.setAccessToken.mock.calls[0];
    expect(storedMetadata.configuration_uuid).toBe('cfg-uuid-1');
    expect(storedMetadata.configuration_project_id).toBe(42);
    expect(storedMetadata.credential_type).toBe('teams');
    expect(storedMetadata.client_secret).toBeUndefined();
  });

  it('refreshAccessToken keeps the DCR secret of a token that has a reference', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue({ configuration_uuid: 'cfg-uuid-1', used_dcr: true });

    await refreshAccessToken({
      serverUrl: SERVER_URL,
      tokenEndpoint: TOKEN_ENDPOINT,
      clientId: 'dcr-client',
      clientSecret: 'dcr-secret',
      projectId: 42,
      usedDcr: true,
    });

    expect(lastRefreshBody().client_secret).toBe('dcr-secret');
  });

  it('refreshAccessToken never sends a vault reference of an old token', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue({ client_secret: VAULT_REFERENCE });

    await refreshAccessToken({
      serverUrl: SERVER_URL,
      tokenEndpoint: TOKEN_ENDPOINT,
      clientId: 'own-client',
      clientSecret: VAULT_REFERENCE,
      projectId: 42,
    });

    const body = lastRefreshBody();
    expect(body.client_secret).toBeUndefined();
    expect(body.configuration_uuid).toBeUndefined();
    const [, , , , , , storedMetadata] = McpAuthHelpers.setAccessToken.mock.calls[0];
    expect(storedMetadata.client_secret).toBeUndefined();
  });

  it('refreshAccessToken keeps a literal secret of an old token', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue({ client_secret: 'literal-secret' });

    await refreshAccessToken({
      serverUrl: SERVER_URL,
      tokenEndpoint: TOKEN_ENDPOINT,
      clientId: 'own-client',
      clientSecret: 'literal-secret',
      projectId: 42,
    });

    expect(lastRefreshBody().client_secret).toBe('literal-secret');
  });

  it('the proactive refresh sends the reference from the token and no secret', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue(
      storedToken({
        configuration_uuid: 'cfg-uuid-1',
        configuration_project_id: 42,
        credential_type: 'teams',
        client_secret: 'left-over-secret',
      }),
    );

    triggerProactiveRefresh(SERVER_URL);
    await vi.waitFor(() => expect(McpAuthHelpers.setAccessToken).toHaveBeenCalled());

    const body = lastRefreshBody();
    expect(body.configuration_uuid).toBe('cfg-uuid-1');
    expect(body.configuration_project_id).toBe(42);
    expect(body.credential_type).toBe('teams');
    expect(body.client_secret).toBeUndefined();
    const [, , , , , , storedMetadata] = McpAuthHelpers.setAccessToken.mock.calls[0];
    expect(storedMetadata.configuration_uuid).toBe('cfg-uuid-1');
    expect(storedMetadata.client_secret).toBeUndefined();
  });

  it('the proactive refresh never sends a vault reference of an old token', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue(storedToken({ client_secret: VAULT_REFERENCE }));

    triggerProactiveRefresh(SERVER_URL);
    await vi.waitFor(() => expect(McpAuthHelpers.setAccessToken).toHaveBeenCalled());

    expect(lastRefreshBody().client_secret).toBeUndefined();
  });

  it('the proactive refresh never sends a vault reference from the saved client', async () => {
    McpAuthHelpers.getSavedCredentials.mockReturnValue({
      client_id: 'own-client',
      client_secret: VAULT_REFERENCE,
    });
    McpAuthHelpers.getTokenInfo.mockReturnValue(storedToken());

    triggerProactiveRefresh(SERVER_URL);
    await vi.waitFor(() => expect(McpAuthHelpers.setAccessToken).toHaveBeenCalled());

    expect(lastRefreshBody().client_secret).toBeUndefined();
  });

  it('the proactive refresh keeps the DCR secret of a token that has a reference', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue(
      storedToken({ configuration_uuid: 'cfg-uuid-1', used_dcr: true, client_secret: 'dcr-secret' }),
    );

    triggerProactiveRefresh(SERVER_URL);
    await vi.waitFor(() => expect(McpAuthHelpers.setAccessToken).toHaveBeenCalled());

    expect(lastRefreshBody().client_secret).toBe('dcr-secret');
  });

  it('the proactive refresh keeps a literal secret of an old token', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue(storedToken({ client_secret: 'literal-secret' }));

    triggerProactiveRefresh(SERVER_URL);
    await vi.waitFor(() => expect(McpAuthHelpers.setAccessToken).toHaveBeenCalled());

    expect(lastRefreshBody().client_secret).toBe('literal-secret');
  });
});

describe('proactive refresh of a token issued for a toolkit', () => {
  const LINKED = { mcp_login_configuration: { elitea_title: 'team_login', private: false } };

  it.each([
    ['the token client when a saved login is linked', LINKED, 'token-client', 'token-secret'],
    ['the toolkit client when no saved login is linked', {}, 'toolkit-client', 'toolkit-secret'],
  ])('uses %s', async (_case, link, expectedClient, expectedSecret) => {
    const settings = { client_id: 'toolkit-client', client_secret: 'toolkit-secret', ...link };
    store.dispatch.mockImplementation(async action =>
      action.toolkit ? { data: { settings } } : { data: { access_token: 'issued', expires_in: 3600 } },
    );
    McpAuthHelpers.getTokenInfo.mockReturnValue(
      storedToken({ toolkit_id: 7, client_id: 'token-client', client_secret: 'token-secret' }),
    );

    triggerProactiveRefresh(SERVER_URL);
    await vi.waitFor(() => expect(McpAuthHelpers.setAccessToken).toHaveBeenCalled());

    expect(lastRefreshBody()).toMatchObject({ client_id: expectedClient, client_secret: expectedSecret });
  });
});

describe('stored token keeps the credential reference', () => {
  it('setAccessToken stores the three fields and keeps them through a refresh that does not restate them', async () => {
    const { setAccessToken, getTokenInfo } = await vi.importActual('../mcpAuth.helpers');
    const signInToken = oauthMeta =>
      setAccessToken(SERVER_URL, 'access', 3600, null, null, 'refresh', oauthMeta);

    signInToken({
      token_endpoint: TOKEN_ENDPOINT,
      configuration_uuid: 'cfg-uuid-1',
      configuration_project_id: 42,
      credential_type: 'teams',
    });
    signInToken({ token_endpoint: TOKEN_ENDPOINT });

    const info = getTokenInfo(SERVER_URL);
    expect(info.configuration_uuid).toBe('cfg-uuid-1');
    expect(info.configuration_project_id).toBe(42);
    expect(info.credential_type).toBe('teams');
  });
});
