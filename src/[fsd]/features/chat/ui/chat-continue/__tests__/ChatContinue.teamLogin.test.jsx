// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import ChatContinue from '../ChatContinue';

// A team credential is one shared account kept up by project admins, so the Authorize button of a sign-in
// card must stay off for anyone else. The owner of a personal credential keeps it.
const mocks = vi.hoisted(() => ({
  teamLogin: { isBlocked: false, hint: '' },
  teamLoginArgs: null,
  modalProps: null,
}));

vi.mock('@/[fsd]/features/chat/lib/helpers/mcpAuthorization.helpers', () => ({
  buildToolkitAuthorizationMessage: () => 'Authorization is required',
  getToolkitAuthorizationContext: () => ({
    toolkitName: 'Outlook',
    authorizationServers: [],
    scopes: [],
  }),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useChatStoredLogin: () => ({ isEnabled: false, saveLogin: vi.fn() }),
  useTeamLoginAccess: args => {
    mocks.teamLoginArgs = args;
    return mocks.teamLogin;
  },
}));
vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthHelpers: { reuseAuthFamilyToken: () => false },
  McpAuthModal: props => {
    mocks.modalProps = props;
    return <div data-testid="mcp-auth-modal" />;
  },
  extractMcpAuthMetadata: () => ({ authServers: ['https://login.microsoftonline.com/t'] }),
  useMcpTokenChange: () => ({ isLoggedIn: false }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 5,
  useToast: () => ({ toastSuccess: vi.fn() }),
}));
vi.mock('../ToolkitActionPanel', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('@/assets/checked-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/assets/icons/arrow-forward.svg?react', () => ({ default: () => null }));

const theme = createTheme({ palette: { components: { chatContinue: { background: '#000' } } } });
const authRequiredAction = {
  id: 'a1',
  toolMeta: {
    server_url: 'https://graph.microsoft.com',
    toolkit_type: 'outlook',
    resource_metadata: { configuration_uuid: 'uuid-1', configuration_project_id: 596 },
  },
  toolOutputs: { server_url: 'https://graph.microsoft.com' },
};
const renderCard = () =>
  render(
    <ThemeProvider theme={theme}>
      <ChatContinue
        authRequiredAction={authRequiredAction}
        onContinue={vi.fn()}
        onAuthSuccess={vi.fn()}
      />
    </ThemeProvider>,
  );
const authorizeButton = () => screen.getByTestId('toolkit-authorization-authorize-button');

describe('ChatContinue team credential sign-in', () => {
  afterEach(() => {
    cleanup();
    mocks.teamLogin = { isBlocked: false, hint: '' };
    mocks.modalProps = null;
  });

  it('asks about the credential the card names', () => {
    renderCard();

    expect(mocks.teamLoginArgs).toEqual({
      toolkitType: 'outlook',
      credentialUuid: 'uuid-1',
      credentialProjectId: 596,
    });
  });

  it('opens the sign-in window when the user may sign in', () => {
    renderCard();

    fireEvent.click(authorizeButton());

    expect(authorizeButton()).toBeEnabled();
    expect(screen.getByTestId('mcp-auth-modal')).toBeInTheDocument();
  });

  it('keeps Authorize off for a team credential the user may not sign in on', () => {
    mocks.teamLogin = { isBlocked: true, hint: 'Only project admins can log in or out on a team credential' };
    renderCard();

    fireEvent.click(authorizeButton());

    expect(authorizeButton()).toBeDisabled();
    expect(screen.queryByTestId('mcp-auth-modal')).not.toBeInTheDocument();
  });
});
