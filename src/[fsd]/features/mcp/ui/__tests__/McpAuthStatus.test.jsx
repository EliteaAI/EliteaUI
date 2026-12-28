// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

import McpAuthStatus from '../McpAuthStatus';

const mocks = vi.hoisted(() => ({
  handleMcpAuthRequired: vi.fn(),
  runAuthCheck: vi.fn(),
  authCheckOptions: null,
  setConnectionVerified: vi.fn(),
  claimAutomaticHeaderCheck: vi.fn(),
  getAccessToken: vi.fn(),
  isVerifying: false,
  modalState: { showModal: false },
  dialog: vi.fn(),
  values: { id: 924, type: 'mcp_Epam Delivery Central', settings: {} },
}));

vi.mock('formik', () => ({
  useFormikContext: () => ({
    values: mocks.values,
  }),
}));

vi.mock('@mui/material', () => ({
  Box: ({ children }) => children,
  Tooltip: ({ children }) => children,
  Typography: ({ children }) => children,
}));

vi.mock('@/[fsd]/features/interactive-tours', () => ({
  MCP_TOUR_TARGET_IDS: { connectionStatus: 'mcp-connection-status' },
}));

vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpHeaderAuthHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpHeaderAuth.helpers'),
  McpAuthHelpers: {
    isPrebuildMcpType: type => type?.startsWith('mcp_') && type !== 'mcp',
    setConnectionVerified: mocks.setConnectionVerified,
    claimAutomaticHeaderCheck: mocks.claimAutomaticHeaderCheck,
    getAccessToken: mocks.getAccessToken,
    logout: vi.fn(),
  },
}));

vi.mock('@/[fsd]/features/mcp/lib/hooks', async () => ({
  useAutoVerifyMcpConnection: (
    await vi.importActual('@/[fsd]/features/mcp/lib/hooks/useAutoVerifyMcpConnection.hooks')
  ).useAutoVerifyMcpConnection,
  useInternalMcpPatStatus: () => ({ patInvalid: false }),
  useMcpTokenChange: () => ({ isLoggedIn: false }),
  useMcpAuthModal: () => ({
    ...mocks.modalState,
    mcpAuthMetadata: null,
    runtimeServerUrl: '',
    handleMcpAuthRequired: mocks.handleMcpAuthRequired,
    handleCloseModal: vi.fn(),
    handleCancelModal: vi.fn(),
  }),
  useMcpAuthCheck: options => {
    mocks.authCheckOptions = options;
    return { runAuthCheck: mocks.runAuthCheck, isRunning: false, isVerifying: mocks.isVerifying };
  },
}));

vi.mock('@/[fsd]/features/mcp/ui', () => ({
  McpAuthModal: props => {
    mocks.dialog(props);
    return null;
  },
  McpLogoutModal: () => null,
}));

vi.mock('@/[fsd]/shared/ui', () => ({
  Button: {
    BaseBtn: ({ children, disabled, onClick, 'data-testid': testId }) => (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        data-testid={testId}
      >
        {children}
      </button>
    ),
  },
}));

vi.mock('@/[fsd]/shared/ui/button/BaseBtn', () => ({
  BUTTON_VARIANTS: { secondary: 'secondary' },
}));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useIsFrom: () => false,
  useSelectedProjectId: () => 30,
  useToast: () => ({ toastSuccess: vi.fn() }),
}));

vi.mock('@/routes', () => ({
  default: { CreateMCP: '/app/mcps/create/:type' },
  PathSessionMap: {},
}));

describe('McpAuthStatus existing toolkit login', () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    mocks.handleMcpAuthRequired.mockReset();
    mocks.runAuthCheck.mockReset();
    mocks.authCheckOptions = null;
    mocks.setConnectionVerified.mockReset();
    mocks.claimAutomaticHeaderCheck.mockReset().mockReturnValue(true);
    mocks.getAccessToken.mockReset().mockReturnValue(null);
    mocks.isVerifying = false;
    mocks.values = { id: 924, type: 'mcp_Epam Delivery Central', settings: {} };
  });

  it('starts the normal auth flow once for an existing preconfigured MCP', async () => {
    render(<McpAuthStatus />);

    await waitFor(() => expect(mocks.runAuthCheck).toHaveBeenCalledExactlyOnceWith());

    const message = { type: 'mcp_authorization_required' };
    act(() => mocks.authCheckOptions.onMcpAuthRequired(message));

    expect(mocks.handleMcpAuthRequired).toHaveBeenCalledWith(message);
  });

  it('verifies a saved remote MCP with configured headers and marks only a successful check', async () => {
    mocks.values = {
      id: 925,
      type: 'mcp',
      settings: { url: 'https://example.com/mcp', headers: { 'X-Api-Key': 'secret-reference' } },
    };

    render(<McpAuthStatus />);

    await waitFor(() => expect(mocks.runAuthCheck).toHaveBeenCalledExactlyOnceWith({ silent: true }));
    expect(mocks.authCheckOptions.values).toBe(mocks.values);
    expect(mocks.setConnectionVerified).not.toHaveBeenCalled();
    act(() => mocks.authCheckOptions.onSuccess());
    expect(mocks.setConnectionVerified).toHaveBeenCalledWith('https://example.com/mcp');
  });

  it('opens the dialog with the client of the linked login', () => {
    const oauthClientProps = {
      hasLinkedLogin: true,
      formClientId: 'configured',
      hasStoredClientSecret: true,
    };
    mocks.values = { id: 926, type: 'mcp', settings: { url: 'https://example.com/mcp', client_id: 'old' } };
    mocks.modalState = { showModal: true, oauthClientProps };

    render(<McpAuthStatus />);
    mocks.modalState = { showModal: false };

    expect(mocks.dialog).toHaveBeenLastCalledWith(expect.objectContaining(oauthClientProps));
  });

  it('does not automatically test a remote MCP without configured headers', () => {
    mocks.values = { id: 926, type: 'mcp', settings: { url: 'https://example.com/mcp' } };

    render(<McpAuthStatus />);

    expect(mocks.runAuthCheck).not.toHaveBeenCalled();
  });

  it('does not bypass an injected login flow for a header MCP', () => {
    mocks.values = {
      id: 925,
      type: 'mcp',
      settings: { url: 'https://example.com/mcp', headers: { 'X-Api-Key': 'secret-reference' } },
    };

    render(<McpAuthStatus authConfig={{ onLogin: vi.fn() }} />);

    expect(mocks.runAuthCheck).not.toHaveBeenCalled();
    expect(mocks.claimAutomaticHeaderCheck).not.toHaveBeenCalled();
  });

  it('keeps the Login button visible and enabled during background verification', () => {
    mocks.values = {
      id: 925,
      type: 'mcp',
      settings: { url: 'https://example.com/mcp', headers: { 'X-Api-Key': 'secret-reference' } },
    };
    mocks.isVerifying = true;

    render(<McpAuthStatus />);

    const button = screen.getByTestId('toolkit-connection-login-button');
    expect(button.textContent).toBe('Login');
    expect(button.disabled).toBe(false);
  });

  it('locks Login when the toolkit is read-only', () => {
    mocks.values = {
      id: 925,
      type: 'mcp',
      settings: { url: 'https://example.com/mcp', headers: { 'X-Api-Key': 'secret-reference' } },
    };

    render(<McpAuthStatus disabled />);

    expect(screen.getByTestId('toolkit-connection-login-button').disabled).toBe(true);
  });
});

// #7988: a remote MCP with a configured Authorization header has no OAuth login to show
describe('McpAuthStatus with an Authorization header', () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    mocks.runAuthCheck.mockReset();
    mocks.claimAutomaticHeaderCheck.mockReset().mockReturnValue(true);
    mocks.getAccessToken.mockReset().mockReturnValue(null);
  });

  const remote = headers => ({ id: 930, type: 'mcp', settings: { url: 'https://example.com/mcp', headers } });

  it.each([
    { Authorization: 'Bearer {{secret.x}}' },
    { authorization: 'Bearer {{secret.x}}', 'X-Tenant': 't' },
  ])('shows a header note without status, login or probe for %o', headers => {
    mocks.values = { ...remote(headers), settings: { ...remote(headers).settings, client_id: 'app' } };

    render(<McpAuthStatus />);

    expect(screen.getByText('Authorization header configured')).toBeTruthy();
    expect(screen.queryByText('Not Connected')).toBeNull();
    expect(screen.queryByTestId('toolkit-connection-login-button')).toBeNull();
    expect(document.body.textContent).not.toContain('secret.x');
    expect(mocks.runAuthCheck).not.toHaveBeenCalled();
  });

  it.each([
    { 'X-Tenant': 't' },
    { Authorization: '' },
    { Authorization: 'Bearer ' },
    { Authorization: '{token}' },
  ])('keeps the OAuth status and Login for %o', headers => {
    mocks.values = remote(headers);

    render(<McpAuthStatus />);

    expect(screen.getByText('Not Connected')).toBeTruthy();
    expect(screen.getByTestId('toolkit-connection-login-button').textContent).toBe('Login');
  });

  it('keeps the saved-login rule for a prebuilt MCP with the header', () => {
    mocks.values = {
      id: 931,
      type: 'mcp_github',
      settings: { headers: { Authorization: 'Bearer {{secret.x}}' } },
    };

    render(<McpAuthStatus />);

    expect(screen.getByText('Not Connected')).toBeTruthy();
  });
});
