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

  it('returns the neutral success text for the dialog', async () => {
    const { result: hook } = renderBridge();

    await send(requestOf('r1'));

    expect(hook.current.successText).toBe('✓ Authorization successful! You are signed in.');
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
    ['another origin', requestOf('r1'), () => ({ origin: 'https://other.example' })],
    ['another window', requestOf('r1'), () => ({ source: otherFrame.contentWindow })],
    ['no window', requestOf('r1'), () => ({ source: null })],
    ['another message type', { type: 'html-preview-link' }, () => ({})],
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
});
