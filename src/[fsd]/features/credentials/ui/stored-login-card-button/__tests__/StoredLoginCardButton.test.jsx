// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import StoredLoginCardButton from '../StoredLoginCardButton';

// #7494: Outlook / MS Teams / Dataverse show the login state on the toolkit card, as SharePoint does
const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  state: {},
  browserToken: false,
}));

vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useStoredOAuthLogin: () => ({ login: mocks.login, modalProps: {}, ...mocks.state }),
}));
vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthModal: () => null,
  useMcpTokenChange: () => ({ isLoggedIn: mocks.browserToken }),
}));
vi.mock('@/assets/offline-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/assets/online-icon.svg?react', () => ({ default: () => null }));

const theme = createTheme({ palette: { icon: { default: '#000', attention: '#f00' } } });
const DELEGATED = { data: { oauth_discovery_endpoint: 'https://login.microsoftonline.com/t' }, uuid: 'u1' };

const renderButton = (toolkitType = 'outlook') =>
  render(
    <ThemeProvider theme={theme}>
      <StoredLoginCardButton
        toolkitType={toolkitType}
        credentialRef={{ elitea_title: 'cred' }}
        projectId={5}
        toolName="Mail"
      />
    </ThemeProvider>,
  );

describe('StoredLoginCardButton', () => {
  afterEach(() => {
    cleanup();
    mocks.state = {};
    mocks.browserToken = false;
    vi.clearAllMocks();
  });

  it('offers Log in when the credential has no login, and logs in on click', () => {
    mocks.state = { credential: DELEGATED, isConnected: false, canManageLogin: true, isBusy: false };
    renderButton();

    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(mocks.login).toHaveBeenCalledTimes(1);
  });

  it('shows the connected state without a Log in button after a saved login', () => {
    mocks.state = { credential: DELEGATED, isConnected: true, canManageLogin: true, isBusy: false };
    renderButton();

    expect(screen.queryByRole('button', { name: 'Log in' })).not.toBeInTheDocument();
    expect(screen.getByTestId('stored-login-card-status')).toBeInTheDocument();
  });

  it('counts a browser token of the credential as connected', () => {
    mocks.state = { credential: DELEGATED, isConnected: false, canManageLogin: true, isBusy: false };
    mocks.browserToken = true;
    renderButton();

    expect(screen.queryByRole('button', { name: 'Log in' })).not.toBeInTheDocument();
  });

  it('keeps Log in off for a member on a team credential', () => {
    mocks.state = { credential: DELEGATED, isConnected: false, canManageLogin: false, isBusy: false };
    renderButton();

    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
  });

  it('renders nothing for an app-only credential and for a toolkit type without a stored login', () => {
    mocks.state = { credential: { data: {} }, isConnected: false, canManageLogin: true };
    expect(renderButton().container).toBeEmptyDOMElement();
    cleanup();

    mocks.state = { credential: DELEGATED, isConnected: false, canManageLogin: true };
    expect(renderButton('jira').container).toBeEmptyDOMElement();
  });
});
