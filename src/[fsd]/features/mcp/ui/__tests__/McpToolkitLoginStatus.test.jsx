// @vitest-environment jsdom
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { act, cleanup, render, screen } from '@testing-library/react';

import McpConnectionStatus from '../McpConnectionStatus';

const mocks = vi.hoisted(() => ({
  values: { id: 9, settings: { url: 'https://mcp.example.test/mcp' } },
  loadTools: vi.fn(),
  useLoadToolsAfterLogin: vi.fn(),
  useMcpSavedLogin: vi.fn(),
  useMcpConnect: vi.fn(),
  savedLogin: { hasLoginRef: false },
}));

vi.mock('react-redux', () => ({ useSelector: select => select({ user: { personal_project_id: 3 } }) }));
vi.mock('@/[fsd]/features/mcp/ui/McpConnectButton', () => ({
  default: ({ isPrivateOnly }) => <p>{isPrivateOnly ? 'connect mine' : 'connect'}</p>,
}));
vi.mock('@/[fsd]/shared/ui/app-link', () => ({ default: ({ to }) => <a href={to}>Open toolkit</a> }));
vi.mock('formik', () => ({ useFormikContext: () => ({ values: mocks.values }) }));
vi.mock('@/[fsd]/features/mcp/lib/hooks', () => ({
  useLoadToolsAfterLogin: options => {
    mocks.useLoadToolsAfterLogin(options);
    return mocks.loadTools;
  },
  useMcpConnect: options => {
    mocks.useMcpConnect(options);
    return { connect: vi.fn(), isConnecting: false };
  },
  useMcpSavedLogin: options => {
    mocks.useMcpSavedLogin(options);
    return mocks.savedLogin;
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
  afterEach(() => {
    cleanup();
    mocks.savedLogin = { hasLoginRef: false };
  });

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

  describe('#8126 without a selected login on a pre-configured server', () => {
    const schema = {
      metadata: { mcp_server_url: 'https://c.example.test/mcp', mcp_server_name: 'Epam LevelUP' },
    };

    it('offers Connect on the toolkit page and fills the picked login into the form', () => {
      const onSelectLogin = vi.fn();
      render(
        <McpConnectionStatus
          settings={{}}
          schema={schema}
          onSelectLogin={onSelectLogin}
        />,
      );

      expect(screen.getByText('connect')).toBeTruthy();
      const { serverName, onLoginReady } = mocks.useMcpConnect.mock.lastCall[0];
      expect(serverName).toBe('Epam LevelUP');
      act(() => onLoginReady({ elitea_title: 'bot' }));
      expect(onSelectLogin).toHaveBeenCalledWith({ elitea_title: 'bot' });
    });

    // A team login deleted on the credentials page once left no way back but picking by hand
    it.each([
      ['team', false],
      ['private', true],
    ])('offers Connect when the linked %s login was deleted', (_kind, isPrivate) => {
      mocks.savedLogin = { hasLoginRef: true, isLoading: false, credential: undefined };
      render(
        <McpConnectionStatus
          settings={{ mcp_login_configuration: { elitea_title: 'gone', private: isPrivate } }}
          schema={schema}
          onSelectLogin={vi.fn()}
        />,
      );

      expect(screen.getByText(/linked MCP login was not found\. Click Connect/)).toBeTruthy();
      // The user's own deleted login, team or private, is replaced with a fresh choice
      expect(screen.getByText('connect')).toBeTruthy();
    });

    it("connects only the user's own login for a colleague's private reference", () => {
      mocks.savedLogin = { hasLoginRef: true, isLoading: false, credential: undefined };
      const settings = mocks.values.settings;
      mocks.values.settings = {
        ...settings,
        mcp_login_configuration: { elitea_title: 'theirs', private: true, configuration_project_id: 99 },
      };
      onTestFinished(() => (mocks.values.settings = settings));
      render(
        <McpConnectionStatus
          settings={mocks.values.settings}
          schema={schema}
          onSelectLogin={vi.fn()}
        />,
      );

      expect(screen.getByText('connect mine')).toBeTruthy();
    });

    it('sends the user to the toolkit page where nothing can be selected', () => {
      render(
        <McpConnectionStatus
          settings={{}}
          schema={schema}
          toolkitPagePath="/toolkits/all/9"
        />,
      );

      expect(screen.queryByText('connect')).toBeNull();
      expect(screen.getByText('Open toolkit').getAttribute('href')).toBe('/toolkits/all/9');
    });
  });
});
