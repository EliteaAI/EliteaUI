// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import AppDetail from '../AppDetail';

const mocks = vi.hoisted(() => ({
  appDetail: {},
  bridge: vi.fn(),
}));

vi.mock('@/[fsd]/features/apps', () => ({
  AppDetailHeader: () => null,
  useAppDetail: () => mocks.appDetail,
  useAppSignInBridge: mocks.bridge,
}));

vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthModal: props => (
    <div
      data-testid="app-sign-in-dialog"
      data-open={String(props.open)}
    />
  ),
}));

vi.mock('@/common/utils.jsx', () => ({ buildErrorMessage: () => 'failed' }));

vi.mock('@/pages/Toolkits/EditToolkit', () => ({ default: () => <div data-testid="edit-toolkit" /> }));

const CUSTOM_UI = { appId: '7', appName: 'Demo', hasCustomUI: true, iframeUrl: 'about:blank', iframeKey: 1 };

describe('AppDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bridge.mockReturnValue({ open: true });
  });

  afterEach(() => cleanup());

  it('renders the sign-in dialog of an app with its own UI and passes the iframe to the bridge', () => {
    mocks.appDetail = CUSTOM_UI;

    render(<AppDetail />);

    expect(screen.getByTestId('app-sign-in-dialog')).toHaveAttribute('data-open', 'true');
    const [iframeRef] = mocks.bridge.mock.lastCall;
    expect(iframeRef.current).toBe(screen.getByTitle('Demo Custom UI'));
  });

  it.each([
    ['is loading', { isFetching: true }],
    ['failed to load', { isError: true }],
    ['has no UI of its own', { hasCustomUI: false }],
  ])('renders no sign-in dialog while the app %s', (_name, appDetail) => {
    mocks.appDetail = appDetail;

    render(<AppDetail />);

    expect(mocks.bridge).toHaveBeenCalled();
    expect(screen.queryByTestId('app-sign-in-dialog')).not.toBeInTheDocument();
  });
});
