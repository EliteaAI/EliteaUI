// @vitest-environment jsdom
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EditToolkit from '@/pages/Toolkits/EditToolkit.jsx';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => {
  const getConfigurations = vi.fn();
  const toolkitOfType = type => ({
    id: 7,
    name: 'Demo app',
    meta: { application: true, interface: { type, app_url: '/ui_host/demo' } },
  });
  return {
    toolkitOfType,
    toolkit: toolkitOfType('iframe'),
    getConfigurations,
    useLazyConfigurations: vi.fn(() => [getConfigurations]),
    testConnection: vi.fn(),
  };
});

vi.mock('@/api/toolkits.js', async importOriginal => ({
  ...(await importOriginal()),
  useToolkitsDetailsQuery: () => ({ data: mocks.toolkit, isFetching: false, isError: false }),
}));

vi.mock('@/api/configurations', async importOriginal => ({
  ...(await importOriginal()),
  useLazyGetConfigurationsByTypeQuery: mocks.useLazyConfigurations,
  useTestConfigurationConnectionMutation: () => [mocks.testConnection],
}));

vi.mock('@/[fsd]/features/toolkits/indexes/api', async importOriginal => ({
  ...(await importOriginal()),
  useGetIndexesListQuery: () => ({}),
}));

vi.mock('@/[fsd]/features/toolkits/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useGetCurrentToolkitSchemas: () => ({ toolkitSchemas: {}, mcpSchemas: {}, isSettled: true }),
}));

vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectId: () => 5,
  useEliteATheme: () => ({ resolvedMode: 'dark' }),
  useToast: () => ({ toastError: vi.fn(), toastInfo: vi.fn(), toastSuccess: vi.fn() }),
}));

vi.mock('@/hooks/useNavBlocker', () => ({ default: () => ({ setBlockNav: vi.fn() }) }));

// The header, tabs and dialogs need the app store and theme; the page and its sign-in bridge stay real
vi.mock('@/[fsd]/features/apps/ui/AppDetailHeader', () => ({ default: () => null }));
vi.mock('@/components/StyledTabs.jsx', () => ({ default: () => <div data-testid="toolkit-tabs" /> }));
vi.mock('@/components/ConfirmRedirectModal', () => ({
  default: () => <div data-testid="redirect-modal" />,
}));
vi.mock('@/[fsd]/features/mcp/ui/modal/McpAuthModal', () => ({
  default: props => (props.open ? <div role="dialog">{props.tokenStorageKey}</div> : null),
}));

const answerOf = value => ({ unwrap: () => Promise.resolve(value) });

const APP_PAGE = { url: '/apps/all/7', path: '/apps/:tab/:appId', element: <EditToolkit /> };

const renderToolkitPage = (page = APP_PAGE) =>
  render(
    <MemoryRouter initialEntries={[page.url]}>
      <Routes>
        <Route
          path={page.path}
          element={page.element}
        />
      </Routes>
    </MemoryRouter>,
  );

const messageListenersOf = addEventListener =>
  addEventListener.mock.calls.filter(([type]) => type === 'message');

const requestSignInFromTheAppFrame = async () => {
  renderToolkitPage();
  // The page remounts the frame once after the first render, so read it after that
  const appWindow = screen.getByTitle('Demo app Custom UI').contentWindow;
  const postMessage = vi.spyOn(appWindow, 'postMessage').mockImplementation(() => {});

  await act(async () => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          type: 'elitea-app:sign-in-request',
          requestId: 'r1',
          credentialType: 'sharepoint',
          eliteaTitle: 'sp',
        },
        origin: window.location.origin,
        source: appWindow,
      }),
    );
  });
  return postMessage;
};

describe('the app frame of the toolkit page', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.restoreAllMocks();
    mocks.toolkit = mocks.toolkitOfType('iframe');
  });

  const plainToolkit = { id: 7, name: 'Demo toolkit', type: 'github', meta: {} };

  it.each([
    ['an app with no UI of its own', APP_PAGE, { ...plainToolkit, meta: { application: true } }],
    [
      'a toolkit page',
      { url: '/toolkits/all/7', path: '/toolkits/:tab/:toolkitId', element: <EditToolkit /> },
      plainToolkit,
    ],
    [
      'an MCP page',
      { url: '/mcps/all/7', path: '/mcps/:tab/:mcpId', element: <EditToolkit isMCP /> },
      plainToolkit,
    ],
  ])('listens to no messages and starts no sign-in on %s', (_name, page, toolkit) => {
    mocks.toolkit = toolkit;
    const addEventListener = vi.spyOn(window, 'addEventListener');

    renderToolkitPage(page);

    expect(screen.getByTestId('toolkit-tabs')).toBeInTheDocument();
    expect(messageListenersOf(addEventListener)).toEqual([]);
    expect(mocks.useLazyConfigurations).not.toHaveBeenCalled();
  });

  it('the app frame of the toolkit page allows downloads and keeps its other flags', () => {
    renderToolkitPage();

    const flags = screen.getByTitle('Demo app Custom UI').getAttribute('sandbox').split(' ');
    expect([...flags].sort()).toEqual(
      [
        'allow-downloads',
        'allow-forms',
        'allow-popups',
        'allow-same-origin',
        'allow-scripts',
        'allow-storage-access-by-user-activation',
      ].sort(),
    );
  });

  it('runs no sign-in bridge on a page with no app frame', () => {
    mocks.toolkit = mocks.toolkitOfType('redirect');

    renderToolkitPage();

    expect(screen.getByTestId('redirect-modal')).toBeInTheDocument();
    expect(mocks.useLazyConfigurations).not.toHaveBeenCalled();
  });

  it('answers a sign-in request that comes from its frame', async () => {
    mocks.getConfigurations.mockReturnValue(answerOf({ items: [] }));
    const addEventListener = vi.spyOn(window, 'addEventListener');

    const postMessage = await requestSignInFromTheAppFrame();

    expect(messageListenersOf(addEventListener)).not.toEqual([]);
    expect(postMessage).toHaveBeenCalledWith(
      { type: 'elitea-app:sign-in-accepted', requestId: 'r1' },
      window.location.origin,
    );
  });

  it('opens the sign-in dialog over the frame for a credential that needs a sign-in', async () => {
    const credential = {
      uuid: 'u1',
      project_id: 5,
      elitea_title: 'sp',
      data: { oauth_discovery_endpoint: 'https://login.example/tenant' },
    };
    mocks.getConfigurations.mockReturnValue(answerOf({ items: [credential] }));
    mocks.testConnection.mockReturnValue({
      unwrap: () =>
        Promise.reject({
          status: 401,
          data: { requires_authorization: true, auth_metadata: { server_url: 'https://site.example' } },
        }),
    });

    await requestSignInFromTheAppFrame();

    expect(screen.queryByRole('dialog')).toHaveTextContent('u1:https://login.example/tenant');
  });
});
