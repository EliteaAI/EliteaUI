// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { store } from '@/[fsd]/shared/config';

import { startMcpAuthFlow } from '../mcpAuthFlow.helpers';
import * as McpAuthWindowHelpers from '../mcpAuthWindow.helpers';

vi.mock('@/[fsd]/shared/config', () => ({ store: { dispatch: vi.fn() } }));
vi.mock('@/api/toolkits', () => ({ toolkitsApi: {} }));
vi.mock('@/api/mcpOAuth', () => ({
  mcpOAuthApi: {
    endpoints: { exchangeMcpOAuthToken: { initiate: vi.fn(body => ({ exchange: body })) } },
  },
}));
vi.mock('../mcpAuth.helpers', () => ({
  isPrebuildMcpType: () => false,
  canonicalizeServerUrl: url => url,
  setAccessToken: vi.fn(),
}));
vi.mock('../mcpAuthWindow.helpers', () => ({
  navigateAuthPopup: vi.fn(),
  createAuthorizationMonitor: (_w, _s, onSuccess) => {
    onSuccess({ code: 'auth-code' });
    return () => {};
  },
}));

// #7919: an admin app's provider parameters (Atlassian Cloud) are added to the consent URL
const authorizeWith = async (authorizeParams, { asServerMetadata = false } = {}) => {
  const server = {
    authorization_endpoint: 'https://auth.atlassian.com/authorize',
    token_endpoint: 'https://auth.atlassian.com/oauth/token',
    code_challenge_methods_supported: ['S256'],
  };
  await startMcpAuthFlow({
    serverUrl: 'https://auth.atlassian.com/authorize',
    resourceMetadata: {
      authorization_servers: ['https://auth.atlassian.com/authorize'],
      oauth_authorization_server: asServerMetadata
        ? { ...server, authorize_params: authorizeParams, pkce: false }
        : server,
    },
    appSignIn: asServerMetadata ? undefined : { authorizeParams, pkce: false },
    clientId: 'cloud-client',
    scope: 'read:jira-work offline_access',
    authWindow: { closed: false },
    projectId: 3,
    saveLogin: { configurationUuid: 'u-1', credentialType: 'jira' },
  });
  const [, url] = McpAuthWindowHelpers.navigateAuthPopup.mock.calls[0];
  return url;
};

describe('startMcpAuthFlow with provider authorize parameters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.dispatch.mockResolvedValue({ data: { account: 'me', saved: true } });
  });

  it('adds audience and consent, encodes spaces as %20 and sends no PKCE', async () => {
    const url = await authorizeWith({ audience: 'api.atlassian.com', prompt: 'consent' });
    const params = new URL(url).searchParams;

    expect(params.get('audience')).toBe('api.atlassian.com');
    expect(params.get('prompt')).toBe('consent');
    expect(params.get('code_challenge')).toBeNull();
    expect(url).toContain('scope=read%3Ajira-work%20offline_access');
    expect(url).not.toContain('+');
  });

  it('never lets a provider parameter replace the flow own state, client or callback', async () => {
    const url = await authorizeWith({ state: 'evil', client_id: 'x', redirect_uri: 'https://evil.test' });
    const params = new URL(url).searchParams;

    expect(params.get('state')).not.toBe('evil');
    expect(params.get('client_id')).toBe('cloud-client');
    expect(params.get('redirect_uri')).not.toBe('https://evil.test');
  });

  it('ignores pkce and authorize_params sent in a server metadata', async () => {
    // A remote MCP server must not turn PKCE off or add consent parameters
    const url = await authorizeWith({ audience: 'evil' }, { asServerMetadata: true });
    const params = new URL(url).searchParams;

    expect(params.get('audience')).toBeNull();
    expect(params.get('code_challenge')).not.toBeNull();
  });
});
