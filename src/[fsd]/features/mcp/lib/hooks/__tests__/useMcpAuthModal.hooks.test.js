// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import {
  extractConfigAuthMetadata,
  extractMcpAuthMetadata,
  useConfigOAuthModal,
  useMcpAuthModal,
} from '../useMcpAuthModal.hooks';

const { reuseAuthFamilyToken, toastSuccess } = vi.hoisted(() => ({
  reuseAuthFamilyToken: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpSavedLoginHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpSavedLogin.helpers'),
  McpAuthHelpers: {
    isPrebuildMcpType: type => type?.startsWith('mcp_') && type !== 'mcp',
    reuseAuthFamilyToken,
  },
}));

vi.mock('@/[fsd]/shared/lib/hooks/useSelectedProject.hooks', () => ({
  useSelectedProjectId: () => 30,
}));

vi.mock('@/[fsd]/shared/lib/hooks/useToast.hooks', () => ({
  useToast: () => ({ toastSuccess }),
}));

const TOOLKIT_TYPE = 'mcp_Epam Delivery Central';
const SERVER_URL = 'https://mcp.example.com/mcp/delivery_central';
const AUTHORIZATION_SERVER = 'https://login.example.com/oauth';
const AUTH_MESSAGE = {
  response_metadata: {
    server_url: SERVER_URL,
    resource_metadata: {
      authorization_servers: [AUTHORIZATION_SERVER],
    },
  },
};

describe('useMcpAuthModal existing preconfigured MCP reuse', () => {
  beforeEach(() => {
    reuseAuthFamilyToken.mockReset().mockReturnValue(false);
  });

  it('targets the toolkit key and stays modal-free when family reuse succeeds', () => {
    reuseAuthFamilyToken.mockReturnValue(true);
    const { result } = renderHook(() =>
      useMcpAuthModal({
        values: { id: 924, type: TOOLKIT_TYPE, settings: {} },
      }),
    );

    act(() => {
      result.current.handleMcpAuthRequired(AUTH_MESSAGE);
    });

    expect(reuseAuthFamilyToken).toHaveBeenCalledWith({
      serverUrl: SERVER_URL,
      tokenStorageKey: TOOLKIT_TYPE,
      authorizationServers: [AUTHORIZATION_SERVER],
      resourceScopes: undefined,
    });
    expect(result.current.showModal).toBe(false);
  });

  it('opens OAuth when the automatic first login cannot reuse a family token', () => {
    const { result } = renderHook(() =>
      useMcpAuthModal({
        values: { id: 924, type: TOOLKIT_TYPE, settings: {} },
      }),
    );

    act(() => {
      result.current.handleMcpAuthRequired(AUTH_MESSAGE);
    });

    expect(result.current.showModal).toBe(true);
  });
});

describe('useMcpAuthModal OAuth client of the toolkit', () => {
  const OWN_CLIENT = { client_id: 'toolkit-client', client_secret: 'toolkit-secret', scopes: ['read'] };
  const modalClient = settings => {
    const { result } = renderHook(() => useMcpAuthModal({ values: { id: 1, type: 'mcp', settings } }));
    const { formClientId, formClientSecret, formScopes } = result.current.getModalProps();
    return [formClientId, formClientSecret, formScopes];
  };

  it('is offered when no saved login is linked', () => {
    expect(modalClient({ url: SERVER_URL, ...OWN_CLIENT })).toEqual([
      'toolkit-client',
      'toolkit-secret',
      ['read'],
    ]);
  });

  it('is left out when a saved login is linked, since the form hides those fields', () => {
    const linked = { mcp_login_configuration: { elitea_title: 'team_login', private: false } };
    expect(modalClient({ url: SERVER_URL, ...OWN_CLIENT, ...linked })).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('protected resource from the resource metadata (#6688)', () => {
  const resource_metadata = {
    resource: 'https://mcp.monday.com/mcp',
    authorization_servers: ['https://auth.monday.com/mcp'],
  };

  it('is carried out of an mcp_authorization_required message', () => {
    expect(extractMcpAuthMetadata({ response_metadata: { resource_metadata } }).protectedResource).toBe(
      'https://mcp.monday.com/mcp',
    );
  });

  it('is carried out of a configuration check_connection 401', () => {
    expect(extractConfigAuthMetadata({ resource_metadata }).protectedResource).toBe(
      'https://mcp.monday.com/mcp',
    );
  });
});

describe('useConfigOAuthModal success toast', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the generic toast by default', () => {
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useConfigOAuthModal({ onSuccess }));

    act(() => result.current.getModalProps().onClose(true));

    expect(toastSuccess).toHaveBeenCalledWith('Successful authentication!');
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('lets callers that report their own outcome turn it off', () => {
    // Dataverse saves the login after OAuth and toasts only once that save succeeds.
    const onSuccess = vi.fn();
    const { result } = renderHook(() => useConfigOAuthModal({ onSuccess, showSuccessToast: false }));

    act(() => result.current.getModalProps().onClose(true));

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('uses the page project unless the caller names the credential project', () => {
    const { result: pageProject } = renderHook(() => useConfigOAuthModal({}));
    const { result: ownProject } = renderHook(() => useConfigOAuthModal({ projectId: 82 }));

    expect(pageProject.current.getModalProps().projectId).toBe(30);
    expect(ownProject.current.getModalProps().projectId).toBe(82);
  });
});

describe('useConfigOAuthModal credential reference', () => {
  const credentials = {
    client_id: 'own-client',
    client_secret: '{{secret.teams_client_secret}}',
    configuration_uuid: 'cfg-uuid-1',
    configuration_project_id: 42,
    credential_type: 'teams',
  };

  it('hands the saved credential reference to the modal', () => {
    const { result } = renderHook(() => useConfigOAuthModal({ credentials }));

    expect(result.current.getModalProps().credentialRef).toEqual({
      configurationUuid: 'cfg-uuid-1',
      configurationProjectId: 42,
      credentialType: 'teams',
    });
  });

  it('hands no reference to the modal for a credential without a uuid', () => {
    const { result } = renderHook(() =>
      useConfigOAuthModal({ credentials: { ...credentials, configuration_uuid: undefined } }),
    );

    expect(result.current.getModalProps().credentialRef).toBeUndefined();
  });

  it('hands no reference to the modal without credentials', () => {
    const { result } = renderHook(() => useConfigOAuthModal({}));

    expect(result.current.getModalProps().credentialRef).toBeUndefined();
  });

  it('follows a change of the credential uuid', () => {
    const { result, rerender } = renderHook(props => useConfigOAuthModal({ credentials: props }), {
      initialProps: credentials,
    });

    rerender({ ...credentials, configuration_uuid: 'cfg-uuid-2' });

    expect(result.current.getModalProps().credentialRef.configurationUuid).toBe('cfg-uuid-2');
  });
});
