// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render, screen } from '@testing-library/react';

import McpConnectionStatus from '../McpConnectionStatus';

const mocks = vi.hoisted(() => ({
  values: { id: 9, settings: { url: 'https://mcp.example.test/mcp' } },
  loadTools: vi.fn(),
  useLoadToolsAfterLogin: vi.fn(),
  useMcpSavedLogin: vi.fn(),
}));

vi.mock('formik', () => ({ useFormikContext: () => ({ values: mocks.values }) }));
vi.mock('@/[fsd]/features/mcp/lib/hooks', () => ({
  useLoadToolsAfterLogin: options => {
    mocks.useLoadToolsAfterLogin(options);
    return mocks.loadTools;
  },
  useMcpSavedLogin: options => {
    mocks.useMcpSavedLogin(options);
    return { hasLoginRef: false };
  },
}));
vi.mock('@/[fsd]/features/mcp/ui/McpAuthStatus', () => ({ default: () => <p>browser sign-in</p> }));
vi.mock('@mui/material', async () => ({
  ...(await vi.importActual('@mui/material')),
  Box: ({ children }) => <div>{children}</div>,
}));
vi.mock('@/[fsd]/features/mcp/ui/modal', () => ({ McpAuthModal: () => null, McpLogoutModal: () => null }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useFormDirtyExcluding: () => true,
  useSelectedProjectId: () => 7,
}));

describe('McpToolkitLoginStatus', () => {
  afterEach(cleanup);

  it('loads the tools of the toolkit in the form after its login is saved', () => {
    const onLoginChange = vi.fn();
    const onToolsLoaded = vi.fn();
    render(
      <McpConnectionStatus
        settings={{ mcp_login_configuration: { elitea_title: 'bot' } }}
        onLoginChange={onLoginChange}
        onToolsLoaded={onToolsLoaded}
      />,
    );

    expect(mocks.useLoadToolsAfterLogin).toHaveBeenCalledWith({
      values: mocks.values,
      projectId: 7,
      isFormDirty: true,
      onToolsLoaded,
    });
    expect(mocks.useMcpSavedLogin).toHaveBeenCalledWith({
      values: mocks.values,
      projectId: 7,
      onLoginChange,
      onLoginSaved: mocks.loadTools,
    });
  });

  it('takes the URL of a pre-configured server from its schema', () => {
    render(
      <McpConnectionStatus
        settings={{ mcp_login_configuration: { elitea_title: 'bot' } }}
        schema={{ metadata: { mcp_server_url: 'https://catalogue.example.test/mcp' } }}
      />,
    );

    const { values } = mocks.useMcpSavedLogin.mock.lastCall[0];
    expect(values).toEqual({ id: 9, settings: { url: 'https://catalogue.example.test/mcp' } });
    expect(mocks.useLoadToolsAfterLogin.mock.lastCall[0].values).toBe(values);
  });

  it.each([
    ['a saved login is the only choice', { mcp_server_url: 'https://c.example.test/mcp' }, null, false],
    ['the server gives no refresh token', { refresh_supported: false }, { elitea_title: 'bot' }, true],
    ['a Remote MCP toolkit has no login', undefined, null, true],
  ])('shows the browser sign-in or not when %s', (_case, metadata, login, isBrowser) => {
    render(
      <McpConnectionStatus
        settings={{ mcp_login_configuration: login }}
        schema={{ metadata }}
      />,
    );

    expect(Boolean(screen.queryByText('browser sign-in'))).toBe(isBrowser);
    expect(Boolean(screen.queryByText(/No MCP login selected/))).toBe(!isBrowser);
  });
});
