// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import StoredLoginLink from '../StoredLoginLink';

// #7494: the chat participants panel "Log in." link saves the login on the credential
const mocks = vi.hoisted(() => ({ login: vi.fn(), state: {}, options: null }));

vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useStoredOAuthLogin: options => {
    mocks.options = options;
    return { login: mocks.login, modalProps: {}, isBusy: false, canManageLogin: true, ...mocks.state };
  },
}));
vi.mock('@/[fsd]/features/mcp', () => ({ McpAuthModal: () => null }));

const renderLink = () =>
  render(
    <ThemeProvider theme={createTheme()}>
      <StoredLoginLink
        toolkitType="dataverse"
        credentialRef={{ elitea_title: 'crm', private: false }}
        projectId={5}
      />
    </ThemeProvider>,
  );

describe('StoredLoginLink', () => {
  afterEach(() => {
    cleanup();
    mocks.state = {};
    vi.clearAllMocks();
  });

  it('signs in on the credential of the toolkit type', () => {
    renderLink();

    fireEvent.click(screen.getByTestId('stored-login-link'));

    expect(mocks.options).toMatchObject({ configurationType: 'dataverse', projectId: 5 });
    expect(mocks.login).toHaveBeenCalledTimes(1);
  });

  it('does not sign in for a member who may not manage a team credential login', () => {
    mocks.state = { canManageLogin: false };
    renderLink();

    fireEvent.click(screen.getByTestId('stored-login-link'));

    expect(mocks.login).not.toHaveBeenCalled();
  });
});
