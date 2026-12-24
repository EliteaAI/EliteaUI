// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useMcpSavedLogin } from '../useMcpSavedLogin.hooks';

const store = vi.hoisted(() => ({ credentialData: {}, query: vi.fn() }));

vi.mock('react-redux', () => ({ useSelector: select => select({ user: { personal_project_id: 2 } }) }));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useCanManageTeamLogin: () => ({ canManageTeamLogin: true }),
}));
vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers', () => ({ canonicalizeServerUrl: url => url }));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpAuthHelpers: { isPrebuildMcpType: () => false },
  McpSavedLoginHelpers: {
    ...(await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpSavedLogin.helpers')),
    isLoginForServer: () => true,
    hasSavedMcpLogin: () => false,
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useToast: () => ({ toastSuccess: vi.fn(), toastError: vi.fn() }),
}));
vi.mock('@/api/configurations', () => ({
  useGetConfigurationsByTypeQuery: (...args) => {
    store.query(...args);
    return {
      data: {
        items: [
          { uuid: 'u0', elitea_title: 'other', data: {} },
          { uuid: 'u1', elitea_title: 'bot', data: store.credentialData },
        ],
      },
      refetch: vi.fn(),
    };
  },
}));
vi.mock('@/api/mcpOAuth', () => ({ useLogoutMcpSavedLoginMutation: () => [vi.fn(), {}] }));
vi.mock('../useMcpAuthCheck.hooks', () => ({ useMcpAuthCheck: () => ({ runAuthCheck: vi.fn() }) }));
vi.mock('../useMcpAuthModal.hooks', () => ({ extractMcpAuthMetadata: vi.fn() }));

const TOOLKIT = {
  id: 1,
  type: 'mcp',
  settings: {
    url: 'https://mcp.example.com',
    client_id: 'toolkit-client',
    client_secret: 'toolkit-secret',
    scopes: ['toolkit-scope'],
    mcp_login_configuration: { elitea_title: 'bot' },
  },
};

const clientPropsFor = credentialData => {
  store.credentialData = credentialData;
  const { result } = renderHook(() => useMcpSavedLogin({ values: TOOLKIT, projectId: 3 }));
  const { formClientId, formScopes, hasStoredClientSecret } = result.current.modalProps;
  return { formClientId: formClientId || undefined, formScopes, hasStoredClientSecret };
};

describe('useMcpSavedLogin takes the OAuth client only from the linked credential', () => {
  beforeEach(() => vi.clearAllMocks());

  it('passes no client and no scopes when the credential has none', () => {
    expect(clientPropsFor({})).toEqual({
      formClientId: undefined,
      formScopes: undefined,
      hasStoredClientSecret: false,
    });
  });

  it('does not reuse a client the server registered for an earlier login', () => {
    expect(clientPropsFor({ client_id: 'dcr', client_secret: 'dcr-secret', used_dcr: true })).toEqual({
      formClientId: undefined,
      formScopes: undefined,
      hasStoredClientSecret: false,
    });
  });

  it('passes the client, scopes and stored-secret flag of a configured credential', () => {
    expect(
      clientPropsFor({ client_id: 'configured', client_secret: '{{secret.x}}', scopes: ['read'] }),
    ).toEqual({ formClientId: 'configured', formScopes: ['read'], hasStoredClientSecret: true });
  });
});

describe('useMcpSavedLogin reports a saved sign-in', () => {
  it('to the page and to the tool loader', () => {
    const onLoginChange = vi.fn();
    const onLoginSaved = vi.fn();
    const { result } = renderHook(() =>
      useMcpSavedLogin({ values: TOOLKIT, projectId: 3, onLoginChange, onLoginSaved }),
    );

    result.current.modalProps.onSaved();

    expect(onLoginChange).toHaveBeenCalledOnce();
    expect(onLoginSaved).toHaveBeenCalledOnce();
  });
});

describe('useMcpSavedLogin looks the credential up where it lives', () => {
  it.each([
    ['the personal project for a private login', true, 2],
    ['the toolkit project for a team login', false, 3],
  ])('in %s', (_case, isPrivate, projectId) => {
    store.query.mockClear();
    const settings = {
      ...TOOLKIT.settings,
      mcp_login_configuration: { elitea_title: 'bot', private: isPrivate },
    };
    renderHook(() => useMcpSavedLogin({ values: { ...TOOLKIT, settings }, projectId: 3 }));

    expect(store.query).toHaveBeenLastCalledWith(
      { projectId, type: 'mcp_login', params: { elitea_title: 'bot' } },
      { skip: false },
    );
  });

  it.each([
    ['a uuid-only reference', { configuration_uuid: 'u1' }, 'u1'],
    ['an unknown uuid', { configuration_uuid: 'gone' }, undefined],
  ])('by uuid for %s', (_case, mcp_login_configuration, expectedUuid) => {
    const settings = { ...TOOLKIT.settings, mcp_login_configuration };
    const { result } = renderHook(() => useMcpSavedLogin({ values: { ...TOOLKIT, settings }, projectId: 3 }));

    expect(store.query.mock.lastCall[1]).toEqual({ skip: false });
    expect(result.current.hasLoginRef).toBe(true);
    expect(result.current.credential?.uuid).toBe(expectedUuid);
  });

  it('and does not look anything up without a reference', () => {
    const settings = { ...TOOLKIT.settings, mcp_login_configuration: undefined };
    const { result } = renderHook(() => useMcpSavedLogin({ values: { ...TOOLKIT, settings }, projectId: 3 }));

    expect(store.query.mock.lastCall[1]).toEqual({ skip: true });
    expect(result.current.hasLoginRef).toBe(false);
    expect(result.current.credential).toBeUndefined();
  });
});
