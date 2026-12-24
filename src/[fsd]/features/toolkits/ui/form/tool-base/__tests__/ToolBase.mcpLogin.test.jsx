// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '@mui/material';
import { createTheme } from '@mui/material/styles';

import getDesignTokens from '@/MainTheme';
import { cleanup, render, screen } from '@testing-library/react';

import ToolBase from '../ToolBase';

vi.mock('@/[fsd]/features/mcp', async () => ({
  McpConnectionStatus: (await vi.importActual('@/[fsd]/features/mcp/ui/McpConnectionStatus')).default,
  McpAuthHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers'),
  McpToolsHelpers: {},
}));
vi.mock('@/[fsd]/features/mcp/ui/McpAuthStatus', () => ({ default: () => <div data-testid="tab-login" /> }));
vi.mock('@/[fsd]/features/mcp/ui/McpToolkitLoginStatus', () => ({
  default: () => <div data-testid="saved-login" />,
}));
vi.mock('@/[fsd]/features/credentials', () => ({
  StoredLoginHelpers: { getStoredLoginConfig: () => undefined, isLoginExpired: () => false },
  StoredLoginStatus: () => null,
}));
vi.mock('@/[fsd]/features/openapi/ui', () => ({ OpenApiOAuthStatus: () => null }));
vi.mock('@/[fsd]/features/sharepoint', () => ({ SharepointOAuthStatus: () => null }));
vi.mock('@/[fsd]/features/toolkits/ui', () => ({ ToolkitForm: {} }));
vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  CONFIGURATION_SECTION_KEY: 'configuration',
  useCollapsedSection: () => ({}),
  useExpandOnAttention: () => {},
  useSectionExpansion: () => ({}),
  useToolkitConfigurationProperties: () => ({ sections: {}, sectionProps: [] }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useIsMcpVisible: () => false,
  useSystemSenderName: () => 'Elitea',
}));
vi.mock('@/hooks/toolkit/useToolkitView.js', () => ({
  useToolkitView: () => ({ shouldUseAccordionView: false, shouldHideConfigurationHeader: false }),
}));

const theme = createTheme(getDesignTokens('dark'));

describe('ToolBase shows the login bar that matches the toolkit', () => {
  afterEach(cleanup);

  it.each([
    ['a login linked by title', { elitea_title: 'bot' }, 'saved-login', 'tab-login'],
    ['a login linked only by uuid', { configuration_uuid: 'u1' }, 'saved-login', 'tab-login'],
    ['no linked login', undefined, 'tab-login', 'saved-login'],
  ])('for %s', (_case, mcp_login_configuration, shown, hidden) => {
    render(
      <ThemeProvider theme={theme}>
        <ToolBase
          schema={{ title: 'mcp', properties: {} }}
          editToolDetail={{ type: 'mcp', settings: { mcp_login_configuration } }}
          hideNameDescriptionInput
          hideNameInput
          showTools={false}
        />
      </ThemeProvider>,
    );

    expect(screen.queryByTestId(shown)).not.toBeNull();
    expect(screen.queryByTestId(hidden)).toBeNull();
  });

  it('for the MCP login credential itself, which the credential page handles', () => {
    render(
      <ThemeProvider theme={theme}>
        <ToolBase
          schema={{ title: 'MCP login', properties: {} }}
          editToolDetail={{ type: 'mcp_login', settings: {} }}
          hideNameDescriptionInput
          hideNameInput
          showTools={false}
        />
      </ThemeProvider>,
    );

    expect(screen.queryByTestId('tab-login')).toBeNull();
    expect(screen.queryByTestId('saved-login')).toBeNull();
  });
});
