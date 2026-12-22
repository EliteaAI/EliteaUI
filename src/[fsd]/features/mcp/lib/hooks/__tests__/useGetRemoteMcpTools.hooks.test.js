// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useGetRemoteMcpTools } from '../useGetRemoteMcpTools.hooks';

const { mcpSyncTools, toasts, linked } = vi.hoisted(() => ({
  linked: { credential: undefined, credProjectId: 2 },
  mcpSyncTools: vi.fn(),
  toasts: { toastError: vi.fn(), toastSuccess: vi.fn(), toastWarning: vi.fn(), toastInfo: vi.fn() },
}));

vi.mock('@/[fsd]/features/mcp/lib/hooks/useLinkedMcpLogin.hooks', () => ({
  useLinkedMcpLogin: () => linked,
}));

vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers', () => ({ canonicalizeServerUrl: url => url }));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpSavedLoginHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpSavedLogin.helpers'),
  McpAuthHelpers: {
    getAllTokens: () => ({}),
    isPrebuildMcpType: () => false,
    setConnectionVerified: vi.fn(),
  },
}));

vi.mock('@/[fsd]/features/mcp/lib/hooks/useMcpAuthModal.hooks', () => ({
  useMcpAuthModal: () => ({
    handleMcpAuthRequired: vi.fn(),
    getModalProps: () => ({ formClientId: 'toolkit-client' }),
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

describe('useGetRemoteMcpTools OAuth client of the sign-in dialog', () => {
  const modalPropsFor = credential => {
    linked.credential = credential;
    const { result } = renderHook(() => useGetRemoteMcpTools({ values: VALUES }));
    return result.current.getModalProps();
  };

  it('is the toolkit one when no saved login is linked', () => {
    expect(modalPropsFor(undefined)).toEqual({ formClientId: 'toolkit-client' });
  });

  it('is the linked login one, and the backend finds its stored secret by the login', () => {
    const data = { client_id: 'configured', client_secret: '{{secret.x}}', scopes: 'read' };
    expect(modalPropsFor({ uuid: 'u1', project_id: 9, data })).toEqual({
      formClientId: 'configured',
      formScopes: 'read',
      hasStoredClientSecret: true,
      credentialRef: { configurationUuid: 'u1', configurationProjectId: 9, credentialType: 'mcp_login' },
    });
  });

  it.each([
    ['has no secret', { client_id: 'public' }, 'public'],
    ['was registered by the server', { client_id: 'dcr', client_secret: 's', used_dcr: true }, ''],
  ])('sends no login reference when its client %s', (_case, data, formClientId) => {
    expect(modalPropsFor({ uuid: 'u1', data })).toMatchObject({
      formClientId,
      hasStoredClientSecret: false,
      credentialRef: undefined,
    });
  });
});
