// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { McpAuthHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { startMcpAuthFlow } from '@/[fsd]/features/mcp/lib/helpers/mcpAuthFlow.helpers';
import McpLogInButton from '@/[fsd]/features/mcp/ui/McpLogInButton';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const SERVER_URL = 'https://mcp.example.com';
const toastSuccess = vi.hoisted(() => vi.fn());

vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuthFlow.helpers', () => ({ startMcpAuthFlow: vi.fn() }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastSuccess }),
}));
vi.mock('@/[fsd]/features/mcp/lib/hooks/useLinkedMcpLogin.hooks', () => ({ useLinkedMcpLogin: () => ({}) }));
// The real check asks over a socket; the server answers that a sign-in is needed
vi.mock('@/[fsd]/features/mcp/lib/hooks/useMcpAuthCheck.hooks', () => ({
  useMcpAuthCheck: ({ onMcpAuthRequired }) => ({
    runAuthCheck: () =>
      onMcpAuthRequired({
        response_metadata: {
          server_url: 'https://mcp.example.com',
          resource_metadata: {
            authorization_servers: ['https://mcp.example.com'],
            oauth_authorization_server: {
              authorization_endpoint: 'https://mcp.example.com/authorize',
              token_endpoint: 'https://mcp.example.com/token',
              registration_endpoint: 'https://mcp.example.com/register',
            },
          },
        },
      }),
  }),
}));
// The barrel also loads unrelated screens; the dialog itself stays real
vi.mock('@/[fsd]/features/mcp/ui', async () => ({
  McpAuthModal: (await import('@/[fsd]/features/mcp/ui/modal/McpAuthModal')).default,
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Button: {
    BaseBtn: props => (
      <button
        type="button"
        onClick={props.onClick}
      >
        {props.children}
      </button>
    ),
  },
  Input: { StyledInputEnhancer: () => null },
  Checkbox: { BaseCheckbox: () => null },
}));

const theme = createTheme({
  palette: {
    background: { default: { tertiary: '#f5f5f5' } },
    border: { lines: '#e0e0e0' },
    boxShadow: { default: 'none' },
    status: { rejected: '#c00000', published: '#008000' },
    icon: { primary: '#000000' },
  },
});

describe('McpLogInButton', () => {
  // Node 26 ships its own localStorage, which is undefined without --localstorage-file and hides jsdom's;
  // the logout marker is written there
  beforeEach(() => {
    const items = new Map();
    vi.stubGlobal('localStorage', {
      getItem: key => (items.has(key) ? items.get(key) : null),
      setItem: (key, value) => items.set(key, String(value)),
      removeItem: key => items.delete(key),
      clear: () => items.clear(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reports the sign-in that hid the button, and opens no dialog after Log out', async () => {
    vi.spyOn(window, 'open').mockReturnValue({
      closed: false,
      close: vi.fn(),
      location: { href: 'about:blank' },
    });
    // The real flow stores the token last, and that hides the button together with its dialog
    startMcpAuthFlow.mockImplementation(async () => McpAuthHelpers.setAccessToken(SERVER_URL, 'token', 3600));
    render(
      <ThemeProvider theme={theme}>
        <McpLogInButton values={{ type: 'mcp', settings: { url: SERVER_URL } }} />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Authorize' })));

    expect(screen.queryByRole('button', { name: 'Log in' })).not.toBeInTheDocument();
    expect(toastSuccess.mock.calls).toEqual([['Successful authentication!']]);

    await act(async () => McpAuthHelpers.logout(SERVER_URL));

    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
