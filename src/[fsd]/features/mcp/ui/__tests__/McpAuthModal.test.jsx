// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { McpAuthFlowConstants } from '@/[fsd]/features/mcp/lib/constants';
import asMetadata6689 from '@/[fsd]/features/mcp/lib/helpers/__fixtures__/asMetadata6689.json';
import { getSavedCredentials } from '@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers';
import { startMcpAuthFlow } from '@/[fsd]/features/mcp/lib/helpers/mcpAuthFlow.helpers';
import McpAuthModal from '@/[fsd]/features/mcp/ui/modal/McpAuthModal';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
    clear: () => store.clear(),
  };
});

vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuthFlow.helpers', () => ({
  startMcpAuthFlow: vi.fn(),
}));

vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers', () => ({
  isPrebuildMcpType: () => false,
  getSavedCredentials: vi.fn(() => null),
  setSavedCredentials: vi.fn(),
  removeSavedCredentials: vi.fn(),
}));

vi.mock('@/[fsd]/shared/ui', () => ({
  Input: {
    // Like the real field: multiline renders a textarea, inputProps reach the native element
    StyledInputEnhancer: props => {
      const Field = props.multiline ? 'textarea' : 'input';
      return (
        <Field
          placeholder={props.placeholder}
          aria-label={typeof props.label === 'string' ? props.label : undefined}
          value={props.value}
          type={props.multiline ? undefined : props.type || 'text'}
          required={props.required}
          disabled={props.disabled}
          onChange={props.onChange}
          {...props.inputProps}
        />
      );
    },
  },
  Checkbox: {
    BaseCheckbox: props => (
      <input
        type="checkbox"
        checked={props.checked}
        onChange={props.onChange}
      />
    ),
  },
}));

const findServerMetadata = name => asMetadata6689.servers.find(server => server.name === name).metadata;

const theme = createTheme({
  palette: {
    background: { default: { tertiary: '#f5f5f5' } },
    border: { lines: '#e0e0e0' },
    boxShadow: { default: 'none' },
    text: { secondary: '#666666' },
    status: { rejected: '#c00000', published: '#008000' },
    icon: { primary: '#000000' },
  },
});

const renderModal = (
  oauthAuthorizationServer,
  providedSettings,
  formClientId,
  authServers = ['https://mcp.example.com'],
  protectedResource,
  handlers,
  extraProps = {},
) => {
  const modal = open => (
    <ThemeProvider theme={theme}>
      <McpAuthModal
        open={open}
        serverUrl="https://mcp.example.com"
        tokenStorageKey="cred-1:https://mcp.example.com"
        mcpAuthMetadata={{
          authServers,
          oauthAuthorizationServer,
          providedSettings,
          resourceScopes: undefined,
          protectedResource,
        }}
        formClientId={formClientId}
        projectId={2}
        toolkitId={1}
        {...extraProps}
        onClose={vi.fn()}
        onCancel={vi.fn()}
        {...handlers}
      />
    </ThemeProvider>
  );
  const view = render(modal(true));
  return { setOpen: open => view.rerender(modal(open)) };
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe('McpAuthModal field visibility (#6689)', () => {
  it('shows the Client Secret input for Asana v2, which requires a pre-registered confidential client', () => {
    renderModal(findServerMetadata('Asana v2'));

    expect(screen.getByPlaceholderText('Enter OAuth client secret')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter OAuth client ID from the provider')).toBeInTheDocument();
  });

  it('hides the Client Secret and Client ID inputs for Miro, which supports automatic client registration', () => {
    renderModal(findServerMetadata('Miro'));

    expect(screen.queryByPlaceholderText('Enter OAuth client secret')).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Enter OAuth client ID from the provider')).not.toBeInTheDocument();
  });
});

describe('McpAuthModal client secret requirement (#6689)', () => {
  const typeInto = (placeholder, value) =>
    fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
  const typeClientId = value => typeInto('Enter OAuth client ID from the provider', value);
  const typeClientSecret = value => typeInto('Enter OAuth client secret', value);
  const authorizeButton = () => screen.getByRole('button', { name: 'Authorize' });

  it('lets a PKCE server authorize with only a Client ID, keeping the secret field optional', () => {
    renderModal(findServerMetadata('Asana v2'));

    expect(screen.getByPlaceholderText('Enter OAuth client secret')).not.toBeRequired();
    expect(authorizeButton()).toBeDisabled();

    typeClientId('asana-client-id');

    expect(authorizeButton()).toBeEnabled();
    expect(screen.getByText(/Client Secret if the application has one/)).toBeInTheDocument();
  });

  it('lets a PKCE server authorize with both a Client ID and a Client Secret', () => {
    renderModal(findServerMetadata('Box'));

    typeClientId('box-client-id');
    typeClientSecret('box-client-secret');

    expect(authorizeButton()).toBeEnabled();
  });

  it('keeps the secret mandatory for a server without PKCE, as before', () => {
    renderModal(findServerMetadata('Entra v2 tenant'));

    expect(screen.getByPlaceholderText('Enter OAuth client secret')).toBeRequired();

    typeClientId('entra-client-id');

    expect(authorizeButton()).toBeDisabled();
    expect(screen.getByText(/Please provide your client credentials/)).toBeInTheDocument();

    typeClientSecret('entra-client-secret');

    expect(authorizeButton()).toBeEnabled();
  });

  it.each([
    [
      'SharePoint-style Entra',
      'Entra v2 tenant',
      { mcp_client_id: 'backend-client-id', has_mcp_client_secret: true },
    ],
    ['pre-built GitHub', 'GitHub', { mcp_client_id: 'backend-client-id', mcp_client_secret: '****' }],
  ])(
    'asks for no credentials when the backend supplies them (%s)',
    (_label, serverName, providedSettings) => {
      renderModal(findServerMetadata(serverName), providedSettings);

      expect(
        screen.queryByPlaceholderText('Enter OAuth client ID from the provider'),
      ).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText('Enter OAuth client secret')).not.toBeInTheDocument();
      expect(screen.queryByText(/pre-registered OAuth application/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Please provide/)).not.toBeInTheDocument();
      expect(authorizeButton()).toBeEnabled();
    },
  );
});

describe('McpAuthModal sign-in of a saved Custom-app credential (#7917)', () => {
  afterEach(() => cleanup());
  const authorizeButton = () => screen.getByRole('button', { name: 'Authorize' });

  // The server signals no secret for a Custom app; the saved credential holds it, so nothing is asked
  it('asks for no Client Secret when the saved credential stores one', () => {
    renderModal(
      findServerMetadata('Entra v2 tenant'),
      { mcp_client_id: 'cred-client-id' },
      undefined,
      undefined,
      undefined,
      undefined,
      { hasStoredClientSecret: true, oauthAppCredentialType: 'sharepoint' },
    );

    expect(screen.queryByPlaceholderText('Enter OAuth client secret')).not.toBeInTheDocument();
    expect(screen.queryByText(/Please provide/)).not.toBeInTheDocument();
    expect(authorizeButton()).toBeEnabled();
  });

  it('still asks for the secret when the credential stores none', () => {
    renderModal(
      findServerMetadata('Entra v2 tenant'),
      { mcp_client_id: 'cred-client-id' },
      undefined,
      undefined,
      undefined,
      undefined,
      { oauthAppCredentialType: 'sharepoint' },
    );

    expect(screen.getByPlaceholderText('Enter OAuth client secret')).toBeInTheDocument();
    expect(authorizeButton()).toBeDisabled();
  });
});

describe('McpAuthModal shows every scope of an admin app sign-in (#7449)', () => {
  afterEach(() => cleanup());

  it('shows every locked scope in a wrapping read-only field instead of a truncated disabled one', () => {
    const scopes = [
      'offline_access',
      'User.ReadBasic.All',
      'Chat.Read',
      'Team.ReadBasic.All',
      'Channel.ReadBasic.All',
      'ChatMessage.Send',
      'Chat.Create',
      'ChannelMessage.Send',
    ];
    renderModal(findServerMetadata('Entra v2 tenant'), {
      mcp_client_id: 'admin-client-id',
      oauth_app_id: 'app-uuid',
      credential_type: 'teams',
      scopes,
    });

    const scopeField = screen.getByDisplayValue(scopes.join(' '));
    expect(scopeField.tagName).toBe('TEXTAREA');
    expect(scopeField).toHaveAttribute('readonly');
    expect(scopeField).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Authorize' })).toBeEnabled();
  });

  it('keeps an editable scope input for a Custom app sign-in', () => {
    renderModal(findServerMetadata('Entra v2 tenant'), {
      mcp_client_id: 'own-client-id',
      scopes: ['Mail.Read'],
    });

    const scopeField = screen.getByDisplayValue('Mail.Read');
    expect(scopeField).toBeEnabled();
    expect(scopeField).not.toHaveAttribute('readonly');
  });
});

describe('McpAuthModal for a Default app (admin OAuth app) sign-in (#7474)', () => {
  afterEach(() => cleanup());

  it('asks for no secret and shows no MCP wording when the prompt carries the app reference', () => {
    renderModal(findServerMetadata('Entra v2 tenant'), {
      mcp_client_id: 'admin-client-id',
      oauth_app_id: 'app-uuid',
      credential_type: 'outlook',
    });

    expect(screen.queryByPlaceholderText('Enter OAuth client secret')).not.toBeInTheDocument();
    expect(screen.queryByText(/MCP server/)).not.toBeInTheDocument();
    expect(screen.getByText(/Sign-in settings are managed by your administrator/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authorize' })).toBeEnabled();
    // No title passed (e.g. the toolkit test panel): the fallback isn't "MCP Authorization" either
    expect(screen.getByText('Toolkit Authorization')).toBeInTheDocument();
    expect(screen.queryByText(/MCP/)).not.toBeInTheDocument();
  });

  it('confirms a Default app sign-in without MCP wording', async () => {
    vi.spyOn(window, 'open').mockReturnValue({
      closed: false,
      close: vi.fn(),
      location: { href: 'about:blank' },
    });
    startMcpAuthFlow.mockResolvedValue({});
    renderModal(findServerMetadata('Entra v2 tenant'), {
      mcp_client_id: 'admin-client-id',
      oauth_app_id: 'app-uuid',
      credential_type: 'outlook',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Authorize' }));

    expect((await screen.findByText(/Authorization successful/)).textContent).toBe(
      '✓ Authorization successful! You are signed in.',
    );
    expect(screen.queryByText(/MCP/)).not.toBeInTheDocument();
  });
});

describe('McpAuthModal success text', () => {
  it.each([
    [
      'toolkit',
      'Entra v2 tenant',
      { mcp_client_id: 'admin-client-id', oauth_app_id: 'app-uuid', credential_type: 'sharepoint' },
      'Toolkit Authorization',
    ],
    ['MCP', 'Miro', undefined, 'MCP Authorization'],
  ])(
    'titles the dialog by its kind and shows the same success text (%s)',
    async (_kind, serverName, providedSettings, dialogTitle) => {
      vi.spyOn(window, 'open').mockReturnValue({
        closed: false,
        close: vi.fn(),
        location: { href: 'about:blank' },
      });
      startMcpAuthFlow.mockResolvedValue({});
      renderModal(findServerMetadata(serverName), providedSettings);

      expect(screen.getByText(dialogTitle)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Authorize' }));

      expect((await screen.findByText(/Authorization successful/)).textContent).toBe(
        '✓ Authorization successful! You are signed in.',
      );
      expect(screen.queryByText(/send your message again/)).not.toBeInTheDocument();
    },
  );
});

describe('McpAuthModal for a Microsoft credential with its own Entra app (#7496)', () => {
  const DATAVERSE_SCOPES = ['https://org.crm4.dynamics.com/user_impersonation', 'offline_access'];

  // Mirrors the Dataverse check_connection 401: the Entra authority is the server, the scopes are fixed
  const renderCredentialModal = credentialType =>
    render(
      <ThemeProvider theme={theme}>
        <McpAuthModal
          open
          serverUrl="https://login.microsoftonline.com/tenant"
          tokenStorageKey="cred-1:https://login.microsoftonline.com/tenant"
          mcpAuthMetadata={{
            authServers: ['https://login.microsoftonline.com/tenant'],
            oauthAuthorizationServer: findServerMetadata('Entra v2 tenant'),
            providedSettings: { mcp_client_id: 'own-client-id', scopes: DATAVERSE_SCOPES },
            resourceScopes: DATAVERSE_SCOPES,
          }}
          formClientId="own-client-id"
          formClientSecret="own-secret"
          oauthAppCredentialType={credentialType}
          title="Configuration OAuth"
          projectId={2}
          onClose={vi.fn()}
          onCancel={vi.fn()}
        />
      </ThemeProvider>,
    );

  it('names Dataverse instead of an MCP server and shows its scopes read-only', () => {
    renderCredentialModal('dataverse');

    expect(
      screen.getByText('Sign in with your Microsoft account to connect Dataverse (OneCRM).'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/MCP/)).not.toBeInTheDocument();
    expect(screen.queryByText('Scope (optional)')).not.toBeInTheDocument();
    // Fixed scopes are read-only and selectable, not disabled (#7449)
    const scopeInput = screen.getByDisplayValue(DATAVERSE_SCOPES.join(' '));
    expect(scopeInput).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Authorize' })).toBeEnabled();
  });

  it('confirms a Dataverse sign-in without MCP wording', async () => {
    vi.spyOn(window, 'open').mockReturnValue({
      closed: false,
      close: vi.fn(),
      location: { href: 'about:blank' },
    });
    startMcpAuthFlow.mockResolvedValue({});
    renderCredentialModal('dataverse');

    fireEvent.click(screen.getByRole('button', { name: 'Authorize' }));

    expect((await screen.findByText(/Authorization successful/)).textContent).toBe(
      '✓ Authorization successful! You are signed in.',
    );
    expect(screen.queryByText(/MCP/)).not.toBeInTheDocument();
    expect(startMcpAuthFlow).toHaveBeenCalledWith(
      expect.objectContaining({ scope: DATAVERSE_SCOPES.join(' '), credentialType: 'dataverse' }),
    );
  });

  it('drops the MCP wording for an Outlook credential but keeps its scopes editable', () => {
    renderCredentialModal('outlook');

    expect(screen.getByText(/Sign in with your Microsoft account to connect Outlook/)).toBeInTheDocument();
    expect(screen.queryByText(/MCP/)).not.toBeInTheDocument();
    expect(screen.getByDisplayValue(DATAVERSE_SCOPES.join(' '))).toBeEnabled();
  });
});

describe('McpAuthModal description names only the credential fields it shows (#6689)', () => {
  const descriptionText = () => screen.getByText(/This MCP server requires OAuth authorization/).textContent;
  const secretInput = () => screen.getByPlaceholderText('Enter OAuth client secret');

  it.each([
    ['from the backend', { mcp_client_id: 'backend-client-id' }, undefined],
    ['from saved toolkit credentials', undefined, 'saved-client-id'],
  ])(
    'asks only for an optional secret on a PKCE server whose Client ID is known %s',
    (_route, providedSettings, formClientId) => {
      renderModal(findServerMetadata('GitHub'), providedSettings, formClientId);

      expect(
        screen.queryByPlaceholderText('Enter OAuth client ID from the provider'),
      ).not.toBeInTheDocument();
      expect(secretInput()).not.toBeRequired();
      expect(descriptionText()).toContain('Provide its Client Secret if the application has one.');
      expect(descriptionText()).not.toContain('Client ID');
      expect(screen.getByRole('button', { name: 'Authorize' })).toBeEnabled();
    },
  );

  it('asks only for the mandatory secret on a server without PKCE whose Client ID is known', () => {
    renderModal(findServerMetadata('Entra v2 tenant'), { mcp_client_id: 'backend-client-id' });

    expect(secretInput()).toBeRequired();
    expect(descriptionText()).toContain('Please provide its Client Secret.');
    expect(descriptionText()).not.toContain('Client ID');
    expect(screen.getByRole('button', { name: 'Authorize' })).toBeDisabled();
  });

  it('asks only for the Client ID when the backend supplies the secret', () => {
    renderModal(findServerMetadata('Asana v2'), { has_mcp_client_secret: true });

    expect(screen.queryByPlaceholderText('Enter OAuth client secret')).not.toBeInTheDocument();
    expect(descriptionText()).toContain('Please provide its Client ID.');
    expect(descriptionText()).not.toContain('Client Secret');
  });

  it('keeps the flow message on a server that accepts clients without a secret', () => {
    renderModal({ ...findServerMetadata('Asana v2'), token_endpoint_auth_methods_supported: ['none'] });

    expect(screen.getByPlaceholderText('Enter OAuth client ID from the provider')).toBeInTheDocument();
    expect(descriptionText()).toContain('Using PKCE flow for enhanced security.');
    expect(descriptionText()).not.toContain('pre-registered');
  });
});

describe('McpAuthModal without usable authorization server metadata (#6689)', () => {
  const { AUTH_SERVER_METADATA_UNAVAILABLE } = McpAuthFlowConstants.MCP_OAUTH_ERRORS;

  const expectDiscoveryErrorInsteadOfCredentialForm = () => {
    expect(screen.getByTestId('mcp-auth-metadata-unavailable')).toHaveTextContent(
      AUTH_SERVER_METADATA_UNAVAILABLE,
    );
    expect(screen.queryByPlaceholderText('Enter OAuth client ID from the provider')).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Enter OAuth client secret')).not.toBeInTheDocument();
    expect(screen.queryByText(/pre-registered OAuth application/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authorize' })).toBeDisabled();
  };

  it('shows the discovery error when the backend sent no metadata document', () => {
    renderModal(undefined);

    expectDiscoveryErrorInsteadOfCredentialForm();
  });

  it('shows the discovery error when the metadata document lacks a token endpoint', () => {
    renderModal({ ...findServerMetadata('Box'), token_endpoint: undefined });

    expectDiscoveryErrorInsteadOfCredentialForm();
  });

  it('shows the discovery error when the backend names no authorization server', () => {
    renderModal(findServerMetadata('Box'), undefined, undefined, []);

    expectDiscoveryErrorInsteadOfCredentialForm();
  });

  it('shows no discovery error while the dialog fades out after the metadata is cleared', () => {
    render(
      <ThemeProvider theme={theme}>
        <McpAuthModal
          open
          serverUrl=""
          tokenStorageKey=""
          mcpAuthMetadata={null}
          projectId={2}
          toolkitId={1}
          onClose={vi.fn()}
          onCancel={vi.fn()}
        />
      </ThemeProvider>,
    );

    expect(screen.queryByTestId('mcp-auth-metadata-unavailable')).not.toBeInTheDocument();
  });

  it('keeps the credential form and no discovery error when metadata has both endpoints', () => {
    renderModal(findServerMetadata('Box'));

    expect(screen.queryByTestId('mcp-auth-metadata-unavailable')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter OAuth client secret')).toBeInTheDocument();
  });
});

describe('McpAuthModal popup after a failed authorization (#6688)', () => {
  const REGISTRATION_REJECTED =
    'Dynamic client registration failed: redirect_uris are not allowed: please contact monday to add the redirect URIs to the allowlist';

  const popupAt = location => ({ closed: false, close: vi.fn(), location });
  const providerPage = () =>
    Object.defineProperty({}, 'href', {
      get: () => {
        throw new DOMException('Blocked a frame with origin', 'SecurityError');
      },
    });

  const authorizeAndFail = async popup => {
    vi.spyOn(window, 'open').mockReturnValue(popup);
    startMcpAuthFlow.mockRejectedValue(new Error(REGISTRATION_REJECTED));
    renderModal(findServerMetadata('Miro'));

    fireEvent.click(screen.getByRole('button', { name: 'Authorize' }));

    await waitFor(() => expect(screen.getByText(REGISTRATION_REJECTED)).toBeInTheDocument());
  };

  afterEach(() => vi.restoreAllMocks());

  it('closes a popup the flow never navigated, so no blank window is left behind', async () => {
    const popup = popupAt({ href: 'about:blank' });

    await authorizeAndFail(popup);

    expect(popup.close).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the provider page', providerPage()],
    ['the callback page', { href: 'https://elitea.test/app/mcp-auth-callback?error=access_denied' }],
  ])('leaves a popup showing %s open for the user to read', async (_label, location) => {
    const popup = popupAt(location);

    await authorizeAndFail(popup);

    expect(popup.close).not.toHaveBeenCalled();
  });
});

describe('McpAuthModal after a popup that cannot finish the sign-in', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['blocked', null, /Popup blocked\. Please allow popups/],
    ['closed by the user', { closed: true, close: vi.fn() }, /Authorization window was closed/],
  ])('stays open with its own message when the popup is %s', async (_label, popup, message) => {
    const handlers = { onClose: vi.fn(), onCancel: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(popup);
    startMcpAuthFlow.mockRejectedValue(new Error('Authorization window was closed'));
    renderModal(findServerMetadata('Miro'), undefined, undefined, undefined, undefined, handlers);

    fireEvent.click(screen.getByRole('button', { name: 'Authorize' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(handlers.onClose).not.toHaveBeenCalled();
    expect(handlers.onCancel).not.toHaveBeenCalled();
  });
});

describe('McpAuthModal after the user closes the sign-in window', () => {
  const HINT = /We have not received your sign-in/;
  let isClosed;
  let attempts;
  const popup = {
    get closed() {
      return isClosed();
    },
    close: vi.fn(),
    location: { href: 'about:blank' },
  };

  beforeEach(() => {
    vi.useFakeTimers();
    isClosed = vi.fn(() => false);
    attempts = [];
    vi.spyOn(window, 'open').mockReturnValue(popup);
    startMcpAuthFlow.mockImplementation(
      () => new Promise((resolve, reject) => attempts.push({ resolve, reject })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const openModal = handlers =>
    renderModal(findServerMetadata('Miro'), undefined, undefined, undefined, undefined, handlers);
  const authorizeButton = () => screen.queryByRole('button', { name: 'Authorize' });
  const click = button => act(async () => fireEvent.click(button));
  const advance = ms => act(() => vi.advanceTimersByTimeAsync(ms));
  const closeThePopup = () => {
    isClosed.mockReturnValue(true);
    return advance(1000);
  };

  const authorizeAndClose = async handlers => {
    const view = openModal(handlers);
    await click(authorizeButton());
    await closeThePopup();
    return view;
  };

  it('shows only a hint and keeps waiting, with Cancel enabled and no error', async () => {
    await authorizeAndClose();

    expect(screen.getByText(HINT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(screen.queryByText(/The sign-in window was closed/)).not.toBeInTheDocument();
  });

  // access.epam.com closes a window whose opener is not on its list
  it('cuts the link from the sign-in window back to this page before leaving for the server', async () => {
    popup.opener = window;
    openModal();
    await click(authorizeButton());

    expect(startMcpAuthFlow).toHaveBeenCalled();
    expect(popup.opener).toBeNull();
  });

  it('starts a new sign-in from Try again', async () => {
    await authorizeAndClose();
    isClosed.mockReturnValue(false);
    await click(screen.getByRole('button', { name: 'Try again' }));

    expect(attempts).toHaveLength(2);
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authorizing…' })).toBeDisabled();
  });

  // A sign-in page can read closed while it is open, so its code may still arrive after the hint
  it('drops the hint once the code arrives, so nobody retries during the exchange', async () => {
    await authorizeAndClose();
    await act(async () => startMcpAuthFlow.mock.lastCall[0].onAuthCode());

    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authorizing…' })).toBeDisabled();
  });

  it('drops the hint and succeeds on a late success of the same flow', async () => {
    const onClose = vi.fn();
    await authorizeAndClose({ onClose });
    expect(screen.getByText(HINT)).toBeInTheDocument();

    await act(async () => attempts[0].resolve({}));

    expect(screen.getByText(/Authorization successful/)).toBeInTheDocument();
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    await advance(1500);
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it('drops the hint and enables Authorize on a late error of the same flow', async () => {
    await authorizeAndClose();
    expect(screen.getByText(HINT)).toBeInTheDocument();

    await act(async () => attempts[0].reject(new Error('denied')));

    expect(screen.getByText('denied')).toBeInTheDocument();
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    expect(authorizeButton()).toBeEnabled();
  });

  it('drops the hint when the dialog opens again', async () => {
    const { setOpen } = await authorizeAndClose();
    expect(screen.getByText(HINT)).toBeInTheDocument();

    setOpen(false);
    setOpen(true);

    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  });

  it.each([
    ['reject', new Error('first attempt failed'), 0],
    ['resolve', {}, 1],
  ])('keeps the second attempt running after a late %s of the first', async (outcome, value, saved) => {
    const onSaved = vi.fn();
    const { setOpen } = await authorizeAndClose({ onSaved, saveLogin: { configurationUuid: 'u1' } });
    await click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    setOpen(false);
    setOpen(true);
    isClosed.mockReturnValue(false);
    await click(authorizeButton());

    await act(async () => attempts[0][outcome](value));

    expect(screen.queryByText(/first attempt failed|Authorization successful/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authorizing…' })).toBeDisabled();
    // A login that the first attempt saved is still reported to the page
    expect(onSaved).toHaveBeenCalledTimes(saved);
    await closeThePopup();
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it('shows no hint when the popup closes after it returned the code', async () => {
    openModal();
    await click(authorizeButton());
    await act(async () => startMcpAuthFlow.mock.lastCall[0].onAuthCode?.());

    await closeThePopup();

    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authorizing…' })).toBeDisabled();
  });

  it('ignores a success that arrives after Cancel', async () => {
    const onClose = vi.fn();
    openModal({ onClose });
    await click(authorizeButton());
    await click(screen.getByRole('button', { name: 'Cancel' }));

    await act(async () => attempts[0].resolve({}));
    await advance(1500);

    expect(screen.queryByText(/Authorization successful/)).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  const reachSuccessText = async () => {
    const handlers = { onClose: vi.fn(), onCancel: vi.fn() };
    openModal(handlers);
    await click(authorizeButton());
    await act(async () => attempts[0].resolve({}));
    expect(screen.getByText(/Authorization successful/)).toBeInTheDocument();
    return handlers;
  };

  it.each([
    ['the X icon', () => fireEvent.click(screen.getByRole('button', { name: 'close' }))],
    ['Escape', () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })],
  ])('reports the success once, at once, and no cancel on a close by %s', async (_exit, close) => {
    const { onClose, onCancel } = await reachSuccessText();

    close();

    expect(onClose.mock.calls).toEqual([[true]]);
    await advance(1500);
    // A parent can remove the dialog in answer to the report
    cleanup();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('an unmount during the success text reports the success at once', async () => {
    const { onClose, onCancel } = await reachSuccessText();

    cleanup();

    expect(onClose.mock.calls).toEqual([[true]]);
    await advance(1500);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('an unmount during a running sign-in reports the late success once, at once', async () => {
    const handlers = { onClose: vi.fn() };
    const { setOpen } = openModal(handlers);
    await click(authorizeButton());
    // The parent can pass a new callback while the flow waits
    const latestOnClose = vi.fn();
    handlers.onClose = latestOnClose;
    setOpen(true);

    cleanup();
    await act(async () => attempts[0].resolve({}));

    expect(latestOnClose.mock.calls).toEqual([[true]]);
    await advance(1500);
    expect(latestOnClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a late success after Cancel and an unmount', true, () => attempts[0].resolve({})],
    ['a late error after an unmount', false, () => attempts[0].reject(new Error('denied'))],
  ])('%s calls nothing', async (_case, cancelFirst, settle) => {
    const onClose = vi.fn();
    openModal({ onClose });
    await click(authorizeButton());
    if (cancelFirst) await click(screen.getByRole('button', { name: 'Cancel' }));

    cleanup();
    await act(async () => settle());
    await advance(1500);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('an unmount while the popup is still blank closes it', async () => {
    openModal();
    await click(authorizeButton());

    cleanup();

    expect(popup.close).toHaveBeenCalledTimes(1);
  });

  it('an unmount after the popup navigated leaves it open', async () => {
    const navigated = { closed: false, close: vi.fn(), location: { href: 'https://login.example.com' } };
    window.open.mockReturnValue(navigated);
    openModal();
    await click(authorizeButton());

    cleanup();

    expect(navigated.close).not.toHaveBeenCalled();
  });

  it('keeps the success text under StrictMode, which unmounts and mounts once more', async () => {
    configure({ reactStrictMode: true });
    try {
      const { onClose } = await reachSuccessText();

      expect(onClose).not.toHaveBeenCalled();
    } finally {
      configure({ reactStrictMode: false });
    }
  });

  it('treats a close after the success was reported as a cancel', async () => {
    const { onClose, onCancel } = await reachSuccessText();
    await advance(1500);

    fireEvent.click(screen.getByRole('button', { name: 'close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['success', () => act(async () => attempts[0].resolve({}))],
    ['error', () => act(async () => attempts[0].reject(new Error('denied')))],
    ['Cancel', () => click(screen.getByRole('button', { name: 'Cancel' }))],
    ['unmount', async () => cleanup()],
  ])('stops watching the popup on %s', async (_exit, leave) => {
    openModal();
    await click(authorizeButton());
    await advance(1000);
    expect(isClosed).toHaveBeenCalled();

    await leave();
    isClosed.mockClear();
    await advance(3000);

    expect(isClosed).not.toHaveBeenCalled();
  });
});

describe('McpAuthModal passes the credential reference to the OAuth flow', () => {
  afterEach(() => vi.restoreAllMocks());

  it('hands credentialRef to startMcpAuthFlow', async () => {
    vi.spyOn(window, 'open').mockReturnValue({
      closed: false,
      close: vi.fn(),
      location: { href: 'about:blank' },
    });
    startMcpAuthFlow.mockResolvedValue({});
    const credentialRef = { configurationUuid: 'u1', configurationProjectId: 5, credentialType: 'teams' };
    render(
      <ThemeProvider theme={theme}>
        <McpAuthModal
          open
          serverUrl="https://mcp.example.com"
          tokenStorageKey="u1:https://mcp.example.com"
          mcpAuthMetadata={{
            authServers: ['https://mcp.example.com'],
            oauthAuthorizationServer: findServerMetadata('Miro'),
            providedSettings: undefined,
            resourceScopes: undefined,
            protectedResource: undefined,
          }}
          projectId={2}
          credentialRef={credentialRef}
          onClose={vi.fn()}
          onCancel={vi.fn()}
        />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Authorize' }));

    await waitFor(() => expect(startMcpAuthFlow).toHaveBeenCalledTimes(1));
    expect(startMcpAuthFlow).toHaveBeenCalledWith(expect.objectContaining({ credentialRef }));
  });
});

describe('McpAuthModal passes the protected resource to the OAuth flow (#6688)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('hands the resource metadata resource to startMcpAuthFlow', async () => {
    vi.spyOn(window, 'open').mockReturnValue({
      closed: false,
      close: vi.fn(),
      location: { href: 'about:blank' },
    });
    startMcpAuthFlow.mockResolvedValue({});
    renderModal(findServerMetadata('Miro'), undefined, undefined, undefined, 'https://mcp.example.com/mcp');

    fireEvent.click(screen.getByRole('button', { name: 'Authorize' }));

    await waitFor(() => expect(startMcpAuthFlow).toHaveBeenCalledTimes(1));
    expect(startMcpAuthFlow.mock.calls[0][0].resourceMetadata.resource).toBe('https://mcp.example.com/mcp');
  });
});

describe('McpAuthModal takes the OAuth client of a saved login from its credential', () => {
  const saveLogin = { configurationUuid: 'u1' };
  const SECRET_ONLY_SERVER = {
    authorization_endpoint: 'https://as.example/authorize',
    token_endpoint: 'https://as.example/token',
    token_endpoint_auth_methods_supported: ['client_secret_post'],
  };
  const authorizeButton = () => screen.getByRole('button', { name: 'Authorize' });

  beforeEach(() => {
    startMcpAuthFlow.mockReset().mockResolvedValue({});
    vi.spyOn(window, 'open').mockReturnValue({
      closed: false,
      close: vi.fn(),
      location: { href: 'about:blank' },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    getSavedCredentials.mockReset().mockReturnValue(null);
  });

  it.each([
    ['ignores the client remembered in the tab for a saved login', { saveLogin }, ''],
    ['keeps using the remembered client for a browser-only login', {}, 'remembered'],
  ])('%s', async (_name, extraProps, expectedClientId) => {
    getSavedCredentials.mockReturnValue({ client_id: 'remembered', client_secret: 'remembered-secret' });
    renderModal(
      findServerMetadata('Miro'),
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      extraProps,
    );

    fireEvent.click(authorizeButton());

    await waitFor(() => expect(startMcpAuthFlow).toHaveBeenCalledTimes(1));
    expect(startMcpAuthFlow.mock.calls[0][0].clientId).toBe(expectedClientId);
  });

  it.each([
    ['enables Authorize when the credential stores the required secret', true, false],
    ['asks for the required secret when the credential stores none', false, true],
  ])('%s', (_name, hasStoredClientSecret, isDisabled) => {
    renderModal(SECRET_ONLY_SERVER, {}, 'configured', undefined, undefined, undefined, {
      saveLogin,
      hasStoredClientSecret,
    });

    expect(authorizeButton().disabled).toBe(isDisabled);
  });

  it.each([
    ['leaves out a remembered secret of another client', 'configured', ''],
    ['uses the remembered secret of the same client', 'remembered', 'remembered-secret'],
  ])('%s', async (_name, formClientId, expectedSecret) => {
    getSavedCredentials.mockReturnValue({ client_id: 'remembered', client_secret: 'remembered-secret' });
    renderModal(findServerMetadata('Miro'), {}, formClientId);

    fireEvent.click(authorizeButton());

    await waitFor(() => expect(startMcpAuthFlow).toHaveBeenCalledTimes(1));
    const { clientId, clientSecret } = startMcpAuthFlow.mock.calls[0][0];
    expect([clientId, clientSecret]).toEqual([formClientId, expectedSecret]);
  });

  it.each([
    ['leaves out a remembered client when the linked login has none', undefined, ['', '']],
    [
      'keeps a remembered secret of the linked login own client',
      'remembered',
      ['remembered', 'remembered-secret'],
    ],
  ])('%s', async (_name, formClientId, expected) => {
    getSavedCredentials.mockReturnValue({ client_id: 'remembered', client_secret: 'remembered-secret' });
    renderModal(findServerMetadata('Miro'), {}, formClientId, undefined, undefined, undefined, {
      hasLinkedLogin: true,
    });

    fireEvent.click(authorizeButton());

    await waitFor(() => expect(startMcpAuthFlow).toHaveBeenCalledTimes(1));
    const { clientId, clientSecret } = startMcpAuthFlow.mock.calls[0][0];
    expect([clientId, clientSecret]).toEqual(expected);
  });

  describe('when the credential loads or changes while the dialog is open', () => {
    const openWithLateClient = extraProps => {
      const late = { formClientId: undefined };
      const { setOpen } = renderModal(
        findServerMetadata('Miro'),
        {},
        undefined,
        undefined,
        undefined,
        undefined,
        {
          ...extraProps,
          get formClientId() {
            return late.formClientId;
          },
        },
      );
      return clientId => {
        late.formClientId = clientId;
        setOpen(true);
      };
    };

    it('drops a remembered secret of another client', async () => {
      getSavedCredentials.mockReturnValue({ client_id: 'remembered', client_secret: 'remembered-secret' });
      const loadClient = openWithLateClient({});

      loadClient('configured');
      fireEvent.click(authorizeButton());

      await waitFor(() => expect(startMcpAuthFlow).toHaveBeenCalledTimes(1));
      const { clientId, clientSecret } = startMcpAuthFlow.mock.calls[0][0];
      expect([clientId, clientSecret]).toEqual(['configured', '']);
    });

    it('keeps showing the success of the login that saved the client', async () => {
      const loadClient = openWithLateClient({ saveLogin });
      fireEvent.click(authorizeButton());
      await screen.findByText(/success/i);

      loadClient('typed');

      expect(screen.getByText(/success/i)).toBeInTheDocument();
    });
  });

  it('keeps a typed client when the parent renders again with a new saveLogin object', () => {
    const { setOpen } = renderModal(
      { ...SECRET_ONLY_SERVER, token_endpoint_auth_methods_supported: ['none'] },
      {},
      undefined,
      undefined,
      undefined,
      undefined,
      {
        get saveLogin() {
          return { ...saveLogin };
        },
      },
    );
    const clientIdInput = () => screen.getByLabelText(/client id/i);
    fireEvent.change(clientIdInput(), { target: { value: 'typed' } });

    setOpen(true);

    expect(clientIdInput().value).toBe('typed');
  });
});
