// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { store } from '@/[fsd]/shared/config';
import { mcpOAuthApi } from '@/api/mcpOAuth';

import * as McpAuthHelpers from '../mcpAuth.helpers';
import { refreshAccessToken, startMcpAuthFlow } from '../mcpAuthFlow.helpers';
import * as McpAuthWindowHelpers from '../mcpAuthWindow.helpers';

vi.mock('@/[fsd]/shared/config', () => ({ store: { dispatch: vi.fn() } }));
vi.mock('@/api/toolkits', () => ({ toolkitsApi: {} }));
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
  isPrebuildMcpType: () => false,
  canonicalizeServerUrl: url => url,
  getTokenInfo: vi.fn(),
  getRefreshToken: () => 'refresh-me',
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

const SERVER_URL = 'https://mcp.monday.com/mcp';

const authorizationServer = authorizationEndpoint => ({
  issuer: 'https://auth.example.test',
  authorization_endpoint: authorizationEndpoint,
  token_endpoint: 'https://auth.example.test/token',
  registration_endpoint: 'https://auth.example.test/register',
  code_challenge_methods_supported: ['S256'],
});

const authorize = async ({
  resource = SERVER_URL,
  authorizationEndpoint = 'https://auth.monday.com/oauth2/authorize',
  clientId,
  onAuthCode,
} = {}) => {
  await startMcpAuthFlow({
    onAuthCode,
    serverUrl: SERVER_URL,
    resourceMetadata: {
      authorization_servers: ['https://auth.example.test'],
      oauth_authorization_server: authorizationServer(authorizationEndpoint),
      resource,
    },
    clientId,
    authWindow: { closed: false },
    projectId: 2,
  });
  const [, authUrl] = McpAuthWindowHelpers.navigateAuthPopup.mock.calls[0];
  const [exchangeBody] = mcpOAuthApi.endpoints.exchangeMcpOAuthToken.initiate.mock.calls[0];
  const [, , , , , , storedMetadata] = McpAuthHelpers.setAccessToken.mock.calls[0];
  return { authParams: new URL(authUrl).searchParams, exchangeBody, storedMetadata };
};

beforeEach(() => {
  vi.clearAllMocks();
  store.dispatch.mockImplementation(async action =>
    action.register
      ? { data: { client_id: 'dcr-client' } }
      : { data: { access_token: 'issued', expires_in: 3600 } },
  );
});

describe('RFC 8707 resource indicator in the MCP OAuth flow (#6688)', () => {
  it('names the protected resource for a dynamically registered client on the authorization request, the code exchange and the stored token', async () => {
    const { authParams, exchangeBody, storedMetadata } = await authorize();

    expect(authParams.get('client_id')).toBe('dcr-client');
    expect(authParams.get('resource')).toBe(SERVER_URL);
    expect(exchangeBody.resource).toBe(SERVER_URL);
    expect(storedMetadata.resource).toBe(SERVER_URL);
  });

  it('sends no resource for a pre-registered OAuth app, which monday.com rejects it from', async () => {
    const { authParams, exchangeBody, storedMetadata } = await authorize({ clientId: 'developer-app' });

    expect(authParams.get('client_id')).toBe('developer-app');
    expect(authParams.has('resource')).toBe(false);
    expect(exchangeBody.resource).toBeUndefined();
    expect(storedMetadata.resource).toBeUndefined();
  });

  it('sends no resource when the protected resource metadata declares none', async () => {
    const { authParams, exchangeBody } = await authorize({ resource: null });

    expect(authParams.has('resource')).toBe(false);
    expect(exchangeBody.resource).toBeUndefined();
  });

  it('sends no resource to Microsoft Entra, whose v2 endpoints reject the parameter', async () => {
    const { authParams, exchangeBody } = await authorize({
      authorizationEndpoint: 'https://login.microsoftonline.com/tenant/oauth2/v2.0/authorize',
    });

    expect(authParams.has('resource')).toBe(false);
    expect(exchangeBody.resource).toBeUndefined();
  });

  it('tells the caller that the code arrived before the token exchange', async () => {
    const onAuthCode = vi.fn();

    await authorize({ onAuthCode });

    expect(onAuthCode).toHaveBeenCalledTimes(1);
    expect(onAuthCode.mock.invocationCallOrder[0]).toBeLessThan(
      mcpOAuthApi.endpoints.exchangeMcpOAuthToken.initiate.mock.invocationCallOrder[0],
    );
  });

  it('repeats the stored resource on a refresh', async () => {
    McpAuthHelpers.getTokenInfo.mockReturnValue({ resource: SERVER_URL });

    await refreshAccessToken({ serverUrl: SERVER_URL, tokenEndpoint: 'https://auth.example.test/token' });

    const [refreshBody] = mcpOAuthApi.endpoints.refreshMcpOAuthToken.initiate.mock.calls[0];
    expect(refreshBody.resource).toBe(SERVER_URL);
  });
});
