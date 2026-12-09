// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/react';

import SharepointDelegatedLoginButton from '../SharepointDelegatedLoginButton';

const mocks = vi.hoisted(() => ({ oauthOptions: null, teamLogin: { isBlocked: false, hint: '' } }));

vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({ useTeamLoginAccess: () => mocks.teamLogin }));
vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthModal: () => null,
  useMcpTokenChange: () => ({ isLoggedIn: false }),
  useConfigOAuthModal: options => {
    mocks.oauthOptions = options;
    return { handleConfigAuthRequired: vi.fn(), getModalProps: () => ({}) };
  },
}));
vi.mock('@/[fsd]/features/sharepoint/lib/hooks/useSharepointCheckConnection.hooks', () => ({
  useSharepointCheckConnection: () => ({ runCheck: vi.fn(), isRunning: false }),
}));
vi.mock('@/assets/offline-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/assets/online-icon.svg?react', () => ({ default: () => null }));

const theme = createTheme({ palette: { icon: { default: '#000', attention: '#f00' } } });

describe('SharepointDelegatedLoginButton', () => {
  afterEach(() => {
    cleanup();
    mocks.teamLogin = { isBlocked: false, hint: '' };
  });

  it('hands the credential reference to the sign-in modal', () => {
    render(
      <ThemeProvider theme={theme}>
        <SharepointDelegatedLoginButton
          projectId={5}
          toolkitId={9}
          spConfig={{
            oauth_discovery_endpoint: 'https://login.example.test/t',
            configuration_uuid: 'uuid-1',
            configuration_project_id: 1,
          }}
        />
      </ThemeProvider>,
    );

    expect(mocks.oauthOptions.credentials).toEqual(
      expect.objectContaining({
        credential_type: 'sharepoint',
        configuration_uuid: 'uuid-1',
        configuration_project_id: 1,
      }),
    );
  });

  it('keeps Log in off for a team credential the user may not sign in on', () => {
    mocks.teamLogin = { isBlocked: true, hint: 'Only project admins can log in or out on a team credential' };
    const { getByText, getByRole } = render(
      <ThemeProvider theme={theme}>
        <SharepointDelegatedLoginButton
          projectId={5}
          toolkitId={9}
          spConfig={{
            oauth_discovery_endpoint: 'https://login.example.test/t',
            configuration_uuid: 'uuid-1',
            configuration_project_id: 596,
          }}
        />
      </ThemeProvider>,
    );

    expect(getByRole('button', { name: 'Log in' })).toBeDisabled();
    expect(getByText('Log in')).toBeInTheDocument();
  });
});
