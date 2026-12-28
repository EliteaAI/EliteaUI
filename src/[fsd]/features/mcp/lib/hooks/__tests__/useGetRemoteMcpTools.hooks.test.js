// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useGetRemoteMcpTools } from '../useGetRemoteMcpTools.hooks';

const { mcpSyncTools, toasts, linked, setConnectionVerified } = vi.hoisted(() => ({
  setConnectionVerified: vi.fn(),
  linked: { modalProps: {}, login: undefined, askToSignIn: vi.fn() },
  mcpSyncTools: vi.fn(),
  toasts: { toastError: vi.fn(), toastSuccess: vi.fn(), toastWarning: vi.fn(), toastInfo: vi.fn() },
}));

vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpSavedLoginHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpSavedLogin.helpers'),
  McpAuthHelpers: {
    getAllTokens: () => ({}),
    isPrebuildMcpType: () => false,
    setConnectionVerified,
  },
}));

vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers', () => ({ canonicalizeServerUrl: url => url }));
vi.mock('@/[fsd]/features/mcp/lib/hooks/useMcpAuthModal.hooks', () => ({
  useMcpAuthModal: () => ({
    handleMcpAuthRequired: linked.askToSignIn,
    getModalProps: () => linked.modalProps,
    linkedLogin: linked.login,
    linkedLoginProjectId: 2,
  }),
}));

vi.mock('@/api/toolkits', () => ({
  useMcpSyncToolsMutation: () => [mcpSyncTools],
}));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => toasts,
}));

const VALUES = { type: 'mcp', settings: { url: 'https://mcp.example.test/mcp' } };

const respondWith = result => {
  mcpSyncTools.mockReturnValue({ unwrap: () => Promise.resolve(result) });
};

describe('useGetRemoteMcpTools Load Tools result handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the success toast and passes the tools on', async () => {
    respondWith({ success: true, tools: [{ name: 'echo' }] });
    const onToolsFetched = vi.fn();
    const { result } = renderHook(() => useGetRemoteMcpTools({ values: VALUES, onToolsFetched }));

    await act(async () => {
      await result.current.fetchTools();
    });

    expect(onToolsFetched).toHaveBeenCalledWith([{ name: 'echo' }], undefined);
    expect(toasts.toastSuccess).toHaveBeenCalledWith('Successfully fetched 1 tools');
    expect(toasts.toastWarning).not.toHaveBeenCalled();
  });

  it('folds a partial refresh into a single warning toast, since only one toast can show', async () => {
    const warning = 'Tools were fetched, but cached tool lists could not be retired.';
    respondWith({ success: true, tools: [{ name: 'echo' }], warning });
    const onToolsFetched = vi.fn();
    const { result } = renderHook(() => useGetRemoteMcpTools({ values: VALUES, onToolsFetched }));

    await act(async () => {
      await result.current.fetchTools();
    });

    expect(onToolsFetched).toHaveBeenCalledWith([{ name: 'echo' }], undefined);
    expect(toasts.toastWarning).toHaveBeenCalledWith(`Fetched 1 tools. ${warning}`);
    expect(toasts.toastSuccess).not.toHaveBeenCalled();
  });

  it('keeps a failure as an error toast', async () => {
    respondWith({ success: false, error: 'Failed to sync MCP tools: boom' });
    const { result } = renderHook(() => useGetRemoteMcpTools({ values: VALUES, onToolsFetched: vi.fn() }));

    await act(async () => {
      await result.current.fetchTools();
    });

    expect(toasts.toastError).toHaveBeenCalledWith('Failed to sync MCP tools: boom');
    expect(toasts.toastWarning).not.toHaveBeenCalled();
  });
});

describe('useGetRemoteMcpTools loads tools with the saved login', () => {
  const login = { elitea_title: 'bot', private: false };

  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['a linked login is sent and does not mark this browser as signed in', login, login, 0],
    ['no linked login keeps the browser sign-in', undefined, undefined, 1],
  ])('%s', async (_case, mcp_login_configuration, sent, markers) => {
    respondWith({ success: true, tools: [{ name: 'echo' }] });
    const values = { ...VALUES, settings: { ...VALUES.settings, mcp_login_configuration } };
    const { result } = renderHook(() => useGetRemoteMcpTools({ values }));

    await act(async () => {
      await result.current.fetchTools();
    });

    expect(mcpSyncTools.mock.lastCall[0].mcp_login_configuration).toEqual(sent);
    expect(setConnectionVerified).toHaveBeenCalledTimes(markers);
  });
});

describe('useGetRemoteMcpTools names the linked login to the backend', () => {
  const modalPropsFor = (login, modalProps) => {
    Object.assign(linked, { login, modalProps });
    const { result } = renderHook(() => useGetRemoteMcpTools({ values: VALUES }));
    return result.current.getModalProps();
  };

  it.each([
    ['in its own project', { uuid: 'u1', project_id: 9 }, 9],
    ['in the project it was looked up in', { uuid: 'u1' }, 2],
  ])('when it stores the secret, %s', (_case, login, configurationProjectId) => {
    expect(modalPropsFor(login, { hasStoredClientSecret: true })).toEqual({
      hasStoredClientSecret: true,
      credentialRef: { configurationUuid: 'u1', configurationProjectId, credentialType: 'mcp_login' },
    });
  });

  it.each([
    ['no login is linked', undefined, { formClientId: 'toolkit-client' }],
    ['the login stores no secret', { uuid: 'u1' }, { hasStoredClientSecret: false }],
  ])('not when %s', (_case, login, modalProps) => {
    expect(modalPropsFor(login, modalProps)).toEqual(modalProps);
  });
});

describe('#8086 a server that needs a sign-in', () => {
  const fetchWith = async (hookProps, fetchOptions, response) => {
    respondWith(response ?? { success: false, requires_authorization: true, response_metadata: {} });
    const { result } = renderHook(() => useGetRemoteMcpTools({ values: VALUES, ...hookProps }));
    await act(async () => {
      await result.current.fetchTools(fetchOptions);
    });
  };

  beforeEach(() => vi.clearAllMocks());

  it('opens the sign-in window for a click on Load Tools', async () => {
    await fetchWith({});

    expect(linked.askToSignIn).toHaveBeenCalledOnce();
  });

  it.each([undefined, { success: false, error: 'server down' }])(
    'stays quiet when the page loads the tools by itself',
    async response => {
      await fetchWith({}, { silent: true }, response);

      expect(linked.askToSignIn).not.toHaveBeenCalled();
      expect(toasts.toastError).not.toHaveBeenCalled();
      expect(toasts.toastWarning).not.toHaveBeenCalled();
    },
  );

  it.each([
    [undefined, /Click Connect or pick an MCP login/],
    [{ elitea_title: 'bot' }, /Click Login or Re-login/],
  ])('says what to do instead of a browser sign-in when only saved logins work', async (login, hint) => {
    const values = { ...VALUES, settings: { ...VALUES.settings, mcp_login_configuration: login } };
    await fetchWith({ values, usesSavedLoginOnly: true });

    expect(linked.askToSignIn).not.toHaveBeenCalled();
    expect(toasts.toastWarning).toHaveBeenCalledWith(expect.stringMatching(hint));
  });
});
