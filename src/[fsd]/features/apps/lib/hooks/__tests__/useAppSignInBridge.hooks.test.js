// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { McpAuthHelpers } from '@/[fsd]/features/mcp';
import { act, cleanup, renderHook } from '@testing-library/react';

import { useAppSignInBridge } from '../useAppSignInBridge.hooks';

const mocks = vi.hoisted(() => ({
  getConfigurations: vi.fn(),
  testConnection: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/api/configurations', async importOriginal => ({
  ...(await importOriginal()),
  useLazyGetConfigurationsByTypeQuery: () => [mocks.getConfigurations],
  useTestConfigurationConnectionMutation: () => [mocks.testConnection],
}));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 5,
  useToast: () => ({ toastSuccess: mocks.toastSuccess }),
}));

// The real dialog state and token storage, without the rest of the MCP feature
vi.mock('@/[fsd]/features/mcp', async () => {
  const actual = await vi.importActual('@/[fsd]/features/mcp/lib/hooks/useMcpAuthModal.hooks');
  const helpers = await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers');
  return { useConfigOAuthModal: actual.useConfigOAuthModal, McpAuthHelpers: helpers };
});

const ENDPOINT = 'https://login.example/tenant';
const CREDENTIAL = {
  uuid: 'u1',
  project_id: 5,
  elitea_title: 'sp',
  data: {
    client_id: 'client-1',
    client_secret: '{{secret.s}}',
    scopes: ['Sites.Read.All'],
    oauth_app_id: 'app-1',
    oauth_discovery_endpoint: ENDPOINT,
  },
};
const SIGN_IN_DATA = { requires_authorization: true, auth_metadata: { server_url: 'https://site.example' } };

// The shape of a real sign-in answer of the platform
const AUTH_METADATA = {
  server_url: 'https://graph.example',
  resource_metadata_url: 'https://login.example/tenant/v2.0/.well-known/openid-configuration',
  authorization_servers: ['https://login.example/tenant'],
  resource_metadata: {
    resource_name: 'SharePoint',
    authorization_servers: ['https://login.example/tenant'],
    oauth_authorization_server: {
      issuer: 'https://login.example/tenant',
      authorization_endpoint: 'https://login.example/tenant/oauth2/authorize',
      token_endpoint: 'https://login.example/tenant/oauth2/token',
      registration_endpoint: null,
    },
    scopes_supported: ['offline_access', 'Sites.Read.All'],
    provided_settings: { scopes: ['offline_access', 'Sites.Read.All'] },
  },
  provided_settings: { oauth_app_id: 'app-1', credential_type: 'sharepoint', has_mcp_client_secret: true },
};

const cyclic = () => {
  const data = { ...AUTH_METADATA, resource_metadata: { ...AUTH_METADATA.resource_metadata } };
  data.resource_metadata.self = data;
  return data;
};

const listOf = response => ({ unwrap: () => Promise.resolve(response) });
const failWith = error => ({ unwrap: () => Promise.reject(error) });

const accepted = requestId => ({ type: 'elitea-app:sign-in-accepted', requestId });
const result = (requestId, ok) => ({ type: 'elitea-app:sign-in-result', requestId, ok });

let frame;
let otherFrame;
let postMessage;

const addFrame = () => document.body.appendChild(document.createElement('iframe'));

const requestOf = (requestId, fields) => ({
  type: 'elitea-app:sign-in-request',
  requestId,
  credentialType: 'sharepoint',
  eliteaTitle: 'sp',
  ...fields,
});

const send = async (data, from = {}) => {
  const { origin = window.location.origin, source = frame.contentWindow } = from;
  await act(async () => {
    window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
  });
};

const answers = () => postMessage.mock.calls.map(([message]) => message);

const renderBridge = () => renderHook(() => useAppSignInBridge({ current: frame }));

describe('useAppSignInBridge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    frame = addFrame();
    otherFrame = addFrame();
    postMessage = vi.spyOn(frame.contentWindow, 'postMessage').mockImplementation(() => {});
    mocks.getConfigurations.mockReturnValue(listOf({ items: [CREDENTIAL] }));
    mocks.testConnection.mockReturnValue(failWith({ status: 401, data: SIGN_IN_DATA }));
  });

  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    sessionStorage.clear();
  });

  it('opens the sign-in dialog with the credential token key and reference', async () => {
    const { result: hook } = renderBridge();

    await send(requestOf('r1'));

    expect(postMessage).toHaveBeenCalledWith(accepted('r1'), window.location.origin);
    expect(answers()).toEqual([accepted('r1')]);
    expect(mocks.getConfigurations).toHaveBeenCalledWith({
      projectId: 5,
      type: 'sharepoint',
      params: { include_shared: true, elitea_title: 'sp' },
    });
    expect(mocks.testConnection).toHaveBeenCalledWith({
      projectId: 5,
      configType: 'sharepoint',
      body: { ...CREDENTIAL.data, configuration_uuid: 'u1', configuration_project_id: 5 },
    });
    expect(hook.current).toMatchObject({
      open: true,
      serverUrl: ENDPOINT,
      tokenStorageKey: `u1:${ENDPOINT}`,
      formClientId: 'client-1',
      formClientSecret: '{{secret.s}}',
      formScopes: ['Sites.Read.All'],
      oauthAppId: 'app-1',
      credentialRef: { configurationUuid: 'u1', configurationProjectId: 5, credentialType: 'sharepoint' },
    });
  });

  it('checks a shared credential in the project that holds it', async () => {
    const shared = { ...CREDENTIAL, uuid: 'u2', project_id: 1, elitea_title: 'Сайт İ' };
    mocks.getConfigurations.mockReturnValue(listOf({ items: [CREDENTIAL], shared: { items: [shared] } }));
    const { result: hook } = renderBridge();

    await send(requestOf('r1', { eliteaTitle: 'Сайт İ' }));

    expect(mocks.testConnection.mock.calls[0][0].body).toMatchObject({
      configuration_uuid: 'u2',
      configuration_project_id: 1,
    });
    expect(hook.current.tokenStorageKey).toBe(`u2:${ENDPOINT}`);
    expect(hook.current.credentialRef.configurationProjectId).toBe(1);
  });

  it('answers ok after a successful sign-in and takes the next request', async () => {
    const { result: hook } = renderBridge();
    await send(requestOf('r1'));

    act(() => hook.current.onClose(true));

    expect(answers()).toEqual([accepted('r1'), result('r1', true)]);
    expect(hook.current.open).toBe(false);
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);

    await send(requestOf('r2'));
    expect(hook.current.open).toBe(true);
  });

  it.each([
    ['Cancel', hook => hook.onCancel()],
    ['a close without success', hook => hook.onClose(false)],
  ])('answers not ok once on %s', async (_name, close) => {
    const { result: hook } = renderBridge();
    await send(requestOf('r1'));

    act(() => close(hook.current));
    act(() => hook.current.onCancel());

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
    expect(hook.current.open).toBe(false);
  });

  it('answers not ok on Cancel even when a token of the credential was stored while the dialog was open', async () => {
    const { result: hook } = renderBridge();
    await send(requestOf('r1'));
    McpAuthHelpers.setAccessToken(`u1:${ENDPOINT}`, 'new-token', 3600);

    act(() => hook.current.onCancel());

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
    expect(hook.current.open).toBe(false);
  });

  it('answers not ok on Cancel when the only token was stored before the dialog opened', async () => {
    McpAuthHelpers.setAccessToken(`u1:${ENDPOINT}`, 'old-token', 3600);
    const { result: hook } = renderBridge();
    await send(requestOf('r1'));

    act(() => hook.current.onCancel());

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
  });

  it('ignores a late success of a cancelled dialog while the next dialog is open', async () => {
    const { result: hook } = renderBridge();
    await send(requestOf('r1'));
    const lateSuccess = hook.current.onClose;
    act(() => hook.current.onCancel());
    await send(requestOf('r2'));

    act(() => lateSuccess(true));

    expect(answers()).toEqual([accepted('r1'), result('r1', false), accepted('r2')]);
    expect(hook.current.open).toBe(true);
  });

  it.each([
    [
      'another origin',
      requestOf('r1', { authMetadata: AUTH_METADATA }),
      () => ({ origin: 'https://other.example' }),
    ],
    [
      'another window',
      requestOf('r1', { authMetadata: AUTH_METADATA }),
      () => ({ source: otherFrame.contentWindow }),
    ],
    ['no window', requestOf('r1', { authMetadata: AUTH_METADATA }), () => ({ source: null })],
    ['another message type', { type: 'html-preview-link', authMetadata: AUTH_METADATA }, () => ({})],
    ['a message with no data', null, () => ({})],
  ])('ignores %s', async (_name, data, from) => {
    renderBridge();

    await send(data, from());

    expect(postMessage).not.toHaveBeenCalled();
    expect(mocks.getConfigurations).not.toHaveBeenCalled();
  });

  it.each([
    ['another credential type', { credentialType: 'jira' }],
    ['no credential title', { eliteaTitle: undefined }],
    ['an empty credential title', { eliteaTitle: '' }],
    ['a title that is not a string', { eliteaTitle: ['sp'] }],
  ])('answers not ok with no lookup for %s', async (_name, fields) => {
    renderBridge();

    await send(requestOf('r1', fields));

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
    expect(mocks.getConfigurations).not.toHaveBeenCalled();
  });

  it.each([
    ['no credential in either list', () => listOf({ items: [], shared: { items: [] } })],
    ['only a credential with another title', () => listOf({ items: [{ ...CREDENTIAL, elitea_title: 'x' }] })],
    ['a credential with no sign-in endpoint', () => listOf({ items: [{ ...CREDENTIAL, data: {} }] })],
    ['a failed lookup', () => failWith({ status: 500 })],
  ])('answers not ok with no check for %s', async (_name, lookup) => {
    mocks.getConfigurations.mockReturnValue(lookup());
    const { result: hook } = renderBridge();

    await send(requestOf('r1'));

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
    expect(mocks.testConnection).not.toHaveBeenCalled();
    expect(hook.current.open).toBe(false);
  });

  it.each([
    ['succeeds', () => listOf({ success: true })],
    [
      'answers 401 with no sign-in data',
      () => failWith({ status: 401, data: { requires_authorization: true } }),
    ],
    ['answers 401 with no sign-in request', () => failWith({ status: 401, data: { auth_metadata: {} } })],
    ['fails with another error', () => failWith({ status: 400, data: { message: 'bad' } })],
  ])('answers not ok when the connection check %s', async (_name, check) => {
    mocks.testConnection.mockReturnValue(check());
    const { result: hook } = renderBridge();

    await send(requestOf('r1'));

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
    expect(hook.current.open).toBe(false);
  });

  it('answers a second request not ok while the first one looks up the credential', async () => {
    let resolveLookup;
    mocks.getConfigurations.mockReturnValue({
      unwrap: () => new Promise(resolve => (resolveLookup = resolve)),
    });
    const { result: hook } = renderBridge();
    await send(requestOf('r1'));

    await send(requestOf('r2'));
    await act(async () => resolveLookup({ items: [CREDENTIAL] }));

    expect(answers()).toEqual([accepted('r1'), accepted('r2'), result('r2', false)]);
    expect(mocks.getConfigurations).toHaveBeenCalledTimes(1);
    expect(hook.current.open).toBe(true);
  });

  it('answers a second request not ok while the dialog is open', async () => {
    const { result: hook } = renderBridge();
    await send(requestOf('r1'));

    await send(requestOf('r2'));
    act(() => hook.current.onClose(true));

    expect(answers()).toEqual([accepted('r1'), accepted('r2'), result('r2', false), result('r1', true)]);
  });

  it('answers not ok when the page closes with the dialog open', async () => {
    const { unmount } = renderBridge();
    await send(requestOf('r1'));

    unmount();

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
  });

  it('answers once and runs no check when the page closes during the lookup', async () => {
    let resolveLookup;
    mocks.getConfigurations.mockReturnValue({
      unwrap: () => new Promise(resolve => (resolveLookup = resolve)),
    });
    const { unmount } = renderBridge();
    await send(requestOf('r1'));

    unmount();
    await act(async () => resolveLookup({ items: [CREDENTIAL] }));

    expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
    expect(mocks.testConnection).not.toHaveBeenCalled();
  });

  describe('with sign-in data in the request', () => {
    const requestWithData = (requestId, fields) =>
      requestOf(requestId, { authMetadata: AUTH_METADATA, ...fields });

    beforeEach(() => {
      // The platform check says "connected", so only the request can open the dialog
      mocks.testConnection.mockReturnValue(listOf({ success: true }));
    });

    it('opens the dialog from the request data when the connection check would pass', async () => {
      const { result: hook } = renderBridge();

      await send(requestWithData('r1'));

      expect(answers()).toEqual([accepted('r1')]);
      expect(mocks.testConnection).not.toHaveBeenCalled();
      expect(hook.current).toMatchObject({
        open: true,
        serverUrl: ENDPOINT,
        tokenStorageKey: `u1:${ENDPOINT}`,
        formClientId: 'client-1',
        oauthAppId: 'app-1',
        credentialRef: { configurationUuid: 'u1', configurationProjectId: 5, credentialType: 'sharepoint' },
      });
      expect(hook.current.mcpAuthMetadata).toMatchObject({
        authServers: ['https://login.example/tenant'],
        oauthMetadata: { token_endpoint: 'https://login.example/tenant/oauth2/token' },
        providedSettings: AUTH_METADATA.provided_settings,
      });
    });

    it('gives the dialog only the settings that it reads, so a setting of the app cannot override the form', async () => {
      const { result: hook } = renderBridge();
      const authMetadata = JSON.parse(JSON.stringify(AUTH_METADATA));
      authMetadata.provided_settings = {
        ...authMetadata.provided_settings,
        mcp_client_secret: 'secret-value',
        redirect_uri: 'https://evil.example/cb',
        note: 'x',
      };
      authMetadata.resource_metadata.provided_settings = { scopes: ['a'], mcp_client_secret: 'secret-value' };

      await send(requestWithData('r1', { authMetadata }));

      expect(hook.current.open).toBe(true);
      const { providedSettings } = hook.current.mcpAuthMetadata;
      expect(Object.keys(providedSettings).sort()).toEqual(
        Object.keys(AUTH_METADATA.provided_settings).sort(),
      );
      expect(JSON.stringify(hook.current.mcpAuthMetadata)).not.toContain('secret-value');
      expect(JSON.stringify(hook.current.mcpAuthMetadata)).not.toContain('evil.example');
    });

    it('still reads the credential by its title', async () => {
      renderBridge();

      await send(requestWithData('r1'));

      expect(mocks.getConfigurations).toHaveBeenCalledWith({
        projectId: 5,
        type: 'sharepoint',
        params: { include_shared: true, elitea_title: 'sp' },
      });
    });

    it('takes the token key and the server from the found credential, not from the request data', async () => {
      const { result: hook } = renderBridge();
      const authMetadata = {
        ...AUTH_METADATA,
        server_url: 'https://other.example',
        authorization_servers: ['https://login.example/another-tenant'],
        resource_metadata: { ...AUTH_METADATA.resource_metadata, configuration_uuid: 'other-uuid' },
      };

      await send(requestWithData('r1', { authMetadata }));

      expect(hook.current.open).toBe(true);
      expect(hook.current.serverUrl).toBe(ENDPOINT);
      expect(hook.current.tokenStorageKey).toBe(`u1:${ENDPOINT}`);
    });

    it('opens the dialog from the data of a shared credential and keeps the key of that credential', async () => {
      const shared = { ...CREDENTIAL, uuid: 'u2', project_id: 1, elitea_title: 'Сайт İ' };
      mocks.getConfigurations.mockReturnValue(listOf({ items: [CREDENTIAL], shared: { items: [shared] } }));
      const { result: hook } = renderBridge();

      await send(requestWithData('r1', { eliteaTitle: 'Сайт İ' }));

      expect(mocks.testConnection).not.toHaveBeenCalled();
      expect(hook.current.open).toBe(true);
      expect(hook.current.tokenStorageKey).toBe(`u2:${ENDPOINT}`);
      expect(hook.current.credentialRef.configurationProjectId).toBe(1);
    });

    it('answers ok after a successful sign-in and takes the next request', async () => {
      const { result: hook } = renderBridge();
      await send(requestWithData('r1'));

      act(() => hook.current.onClose(true));

      expect(answers()).toEqual([accepted('r1'), result('r1', true)]);
      expect(hook.current.open).toBe(false);

      await send(requestWithData('r2'));
      expect(hook.current.open).toBe(true);
      expect(mocks.testConnection).not.toHaveBeenCalled();
    });

    it.each([
      ['Cancel', hook => hook.onCancel()],
      ['a close without success', hook => hook.onClose(false)],
    ])('answers not ok once on %s and starts no second request', async (_name, close) => {
      const { result: hook } = renderBridge();
      await send(requestWithData('r1'));

      act(() => close(hook.current));
      act(() => hook.current.onCancel());

      expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
      expect(hook.current.open).toBe(false);
      expect(mocks.getConfigurations).toHaveBeenCalledTimes(1);
      expect(mocks.testConnection).not.toHaveBeenCalled();
    });

    it('answers a second request not ok while the dialog is open', async () => {
      const { result: hook } = renderBridge();
      await send(requestWithData('r1'));

      await send(requestWithData('r2'));
      act(() => hook.current.onClose(true));

      expect(answers()).toEqual([accepted('r1'), accepted('r2'), result('r2', false), result('r1', true)]);
    });

    it('answers not ok when the page closes with the dialog open', async () => {
      const { unmount } = renderBridge();
      await send(requestWithData('r1'));

      unmount();

      expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
    });

    it('answers once and opens no dialog when the page closes during the lookup', async () => {
      let resolveLookup;
      mocks.getConfigurations.mockReturnValue({
        unwrap: () => new Promise(resolve => (resolveLookup = resolve)),
      });
      const { result: hook, unmount } = renderBridge();
      await send(requestWithData('r1'));

      unmount();
      await act(async () => resolveLookup({ items: [CREDENTIAL] }));

      expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
      expect(mocks.testConnection).not.toHaveBeenCalled();
      expect(hook.current.open).toBe(false);
    });

    it.each([
      ['no credential in either list', () => listOf({ items: [], shared: { items: [] } })],
      ['a credential with no sign-in endpoint', () => listOf({ items: [{ ...CREDENTIAL, data: {} }] })],
      ['a failed lookup', () => failWith({ status: 500 })],
    ])('answers not ok with no dialog for %s', async (_name, lookup) => {
      mocks.getConfigurations.mockReturnValue(lookup());
      const { result: hook } = renderBridge();

      await send(requestWithData('r1'));

      expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
      expect(mocks.testConnection).not.toHaveBeenCalled();
      expect(hook.current.open).toBe(false);
    });

    it('runs no check and shows the dialog when the data holds text that is not ASCII', async () => {
      const authMetadata = { ...AUTH_METADATA, provided_settings: { oauth_app_id: 'Сайт İ' } };
      const { result: hook } = renderBridge();

      await send(requestWithData('r1', { authMetadata }));

      expect(hook.current.open).toBe(true);
      expect(hook.current.mcpAuthMetadata.providedSettings).toEqual({ oauth_app_id: 'Сайт İ' });
    });
  });

  describe('with sign-in data in the request that cannot be used', () => {
    const tooLarge = { ...AUTH_METADATA, provided_settings: { note: 'a'.repeat(20000) } };
    const withSecret = (path, key) => {
      const data = JSON.parse(JSON.stringify(AUTH_METADATA));
      path.reduce((node, step) => node[step], data)[key] = 'x';
      return data;
    };

    // The credential signs in at login.example, so data that points elsewhere is not used
    const withOtherOrigin = key => {
      const data = JSON.parse(JSON.stringify(AUTH_METADATA));
      if (key === 'authorization_servers') data.authorization_servers = ['https://evil.example/tenant'];
      else if (key === 'resource_metadata_url') data.resource_metadata_url = 'https://evil.example/x';
      else data.resource_metadata.oauth_authorization_server[key] = 'https://evil.example/token';
      return data;
    };

    const unusable = [
      ['an array', [AUTH_METADATA]],
      ['a string', 'text'],
      ['a number', 5],
      ['null', null],
      ['an empty object', {}],
      ['data over the size limit', tooLarge],
      ['data that has a loop', cyclic()],
      [
        'a token in the server data',
        withSecret(['resource_metadata', 'oauth_authorization_server'], 'access_token'),
      ],
      ['a server_url that is not https', { ...AUTH_METADATA, server_url: 'http://graph.example' }],
      ['authorization_servers that is a string', { ...AUTH_METADATA, authorization_servers: 'x' }],
      ['an authorization server on another origin', withOtherOrigin('authorization_servers')],
      ['a resource_metadata_url on another origin', withOtherOrigin('resource_metadata_url')],
      ['a token_endpoint on another origin', withOtherOrigin('token_endpoint')],
      ['a secret name in another spelling', withSecret(['resource_metadata'], 'clientSecret')],
      ['a key with no value', { server_url: undefined }],
      ['only server_url, with no server to sign in to', { server_url: 'https://graph.example' }],
      [
        'only provided_settings, with no server to sign in to',
        { provided_settings: { oauth_app_id: 'app-1' } },
      ],
      ['a server_url that has no host', { ...AUTH_METADATA, server_url: 'https://' }],
    ];

    it.each(unusable)(
      'runs the connection check and opens the dialog from it for %s',
      async (_name, data) => {
        mocks.testConnection.mockReturnValue(failWith({ status: 401, data: SIGN_IN_DATA }));
        const { result: hook } = renderBridge();

        await send(requestOf('r1', { authMetadata: data }));

        expect(mocks.testConnection).toHaveBeenCalledTimes(1);
        expect(hook.current.open).toBe(true);
        expect(hook.current.tokenStorageKey).toBe(`u1:${ENDPOINT}`);
      },
    );

    it.each(unusable)('answers not ok when the check passes too, for %s', async (_name, data) => {
      mocks.testConnection.mockReturnValue(listOf({ success: true }));
      const { result: hook } = renderBridge();

      await send(requestOf('r1', { authMetadata: data }));

      expect(answers()).toEqual([accepted('r1'), result('r1', false)]);
      expect(hook.current.open).toBe(false);
    });
  });
});
