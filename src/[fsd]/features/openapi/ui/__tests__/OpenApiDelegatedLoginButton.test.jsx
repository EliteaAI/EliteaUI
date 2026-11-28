// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/react';

import OpenApiDelegatedLoginButton from '../OpenApiDelegatedLoginButton';

const mocks = vi.hoisted(() => ({ oauthOptions: null }));

vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthModal: () => null,
  useMcpTokenChange: () => ({ isLoggedIn: false }),
  useConfigOAuthModal: options => {
    mocks.oauthOptions = options;
    return { handleConfigAuthRequired: vi.fn(), getModalProps: () => ({}) };
  },
}));
vi.mock('@/[fsd]/features/openapi/lib/hooks', () => ({
  useOpenApiCheckConnection: () => ({ runCheck: vi.fn(), isRunning: false }),
}));
vi.mock('@/[fsd]/shared/ui/button/BaseBtn', () => ({ default: () => null }));
vi.mock('@/assets/offline-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/assets/online-icon.svg?react', () => ({ default: () => null }));

const theme = createTheme({ palette: { icon: { default: '#000', attention: '#f00' } } });

describe('OpenApiDelegatedLoginButton', () => {
  afterEach(() => cleanup());

  it('hands the credential reference to the sign-in modal', () => {
    render(
      <ThemeProvider theme={theme}>
        <OpenApiDelegatedLoginButton
          projectId={5}
          toolkitId={9}
          openApiConfig={{
            oauth_discovery_endpoint: 'https://login.example.test/t',
            configuration_uuid: 'uuid-1',
            configuration_project_id: 1,
          }}
        />
      </ThemeProvider>,
    );

    expect(mocks.oauthOptions.credentials).toEqual(
      expect.objectContaining({
        credential_type: 'openapi',
        configuration_uuid: 'uuid-1',
        configuration_project_id: 1,
      }),
    );
  });
});
