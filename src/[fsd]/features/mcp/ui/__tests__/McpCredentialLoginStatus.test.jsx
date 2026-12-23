// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '@mui/material';
import { createTheme } from '@mui/material/styles';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import McpCredentialLoginStatus from '../McpCredentialLoginStatus';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  loadTools: vi.fn(),
  useMcpSavedLogin: vi.fn(),
  state: {},
}));

vi.mock('react-redux', () => ({ useSelector: select => select({ user: { personal_project_id: 2 } }) }));
vi.mock('formik', () => ({ useFormikContext: () => ({ values: { settings: { url: 'https://unsaved' } } }) }));
vi.mock('@/[fsd]/features/mcp/lib/hooks', () => ({
  useLoadToolsAfterLogin: () => mocks.loadTools,
  useMcpSavedLogin: options => {
    mocks.useMcpSavedLogin(options);
    return {
      hasLoginRef: true,
      credential: { uuid: 'u1' },
      matchesServer: true,
      isConnected: false,
      canManageLogin: true,
      login: mocks.login,
      logout: vi.fn(),
      modalProps: {},
      ...mocks.state,
    };
  },
}));
vi.mock('@/[fsd]/features/mcp/ui/modal', () => ({ McpAuthModal: () => null, McpLogoutModal: () => null }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useFormDirtyExcluding: () => false,
  useSelectedProjectId: () => 7,
}));

const theme = createTheme(getDesignTokens('dark'));
const CREDENTIAL = {
  uuid: 'u1',
  project_id: 7,
  elitea_title: 'bot',
  data: { url: 'https://mcp.example.test/mcp' },
  settings: { url: 'https://unsaved' },
};

const renderStatus = props =>
  render(
    <ThemeProvider theme={theme}>
      <McpCredentialLoginStatus
        credential={CREDENTIAL}
        {...props}
      />
    </ThemeProvider>,
  );

describe('McpCredentialLoginStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state = {};
  });
  afterEach(cleanup);

  it.each([
    ['team', 7, false],
    ['private', 2, true],
  ])('signs in to the saved %s credential, not to the edited form', (_case, project_id, isPrivate) => {
    renderStatus({ credential: { ...CREDENTIAL, project_id } });

    const { values, onLoginSaved } = mocks.useMcpSavedLogin.mock.lastCall[0];
    expect(values.settings).toEqual({
      url: 'https://mcp.example.test/mcp',
      mcp_login_configuration: { elitea_title: 'bot', configuration_uuid: 'u1', private: isPrivate },
    });
    expect(onLoginSaved).toBeUndefined();
    expect(screen.getByTestId('mcp-saved-login-button')).toBeEnabled();
  });

  it('shows a saved login as connected', () => {
    mocks.state = { isConnected: true, account: 'me' };
    renderStatus();

    expect(screen.getByTestId('mcp-saved-login-status')).toHaveTextContent('Connected as me');
  });

  it.each([
    ['with unsaved changes', { hasUnsavedChanges: true }, {}],
    ['for a viewer', {}, { canManageLogin: false }],
  ])('does not offer the sign-in %s', (_case, props, state) => {
    mocks.state = state;
    renderStatus(props);

    expect(screen.getByTestId('mcp-saved-login-button')).toBeDisabled();
  });

  it.each([
    ['starts the sign-in once the credential is loaded', {}, 1, 1],
    ['waits for the credential', { credential: undefined }, 0, 0],
    ['does not sign in again when already connected', { isConnected: true }, 0, 1],
  ])('after Save & Connect %s', (_case, state, logins, started) => {
    mocks.state = state;
    const onLoginStarted = vi.fn();
    renderStatus({ startLogin: true, onLoginStarted });

    expect(mocks.login).toHaveBeenCalledTimes(logins);
    expect(onLoginStarted).toHaveBeenCalledTimes(started);
  });
});
