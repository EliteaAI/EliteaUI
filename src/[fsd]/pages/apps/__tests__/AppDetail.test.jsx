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
  AppSignInBridge: props => {
    mocks.bridge(props);
    return <div data-testid="app-sign-in-bridge" />;
  },
  useAppDetail: () => mocks.appDetail,
}));

vi.mock('@/common/utils.jsx', () => ({ buildErrorMessage: () => 'failed' }));

vi.mock('@/pages/Toolkits/EditToolkit', () => ({ default: () => <div data-testid="edit-toolkit" /> }));

const CUSTOM_UI = { appId: '7', appName: 'Demo', hasCustomUI: true, iframeUrl: 'about:blank', iframeKey: 1 };

describe('AppDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => cleanup());

  it('renders the bridge next to the iframe of an app with its own UI and passes the iframe', () => {
    mocks.appDetail = CUSTOM_UI;

    render(<AppDetail />);

    const iframe = screen.getByTitle('Demo Custom UI');
    expect(screen.getByTestId('app-sign-in-bridge').parentElement).toBe(iframe.parentElement);
    const [{ iframeRef }] = mocks.bridge.mock.lastCall;
    expect(iframeRef.current).toBe(iframe);
  });

  it('the custom UI frame of an app allows downloads and keeps its other flags', () => {
    mocks.appDetail = CUSTOM_UI;

    render(<AppDetail />);

    const flags = screen.getByTitle('Demo Custom UI').getAttribute('sandbox').split(' ');
    expect([...flags].sort()).toEqual(
      ['allow-downloads', 'allow-forms', 'allow-popups', 'allow-same-origin', 'allow-scripts'].sort(),
    );
  });

  it.each([
    ['is loading', { isFetching: true }],
    ['failed to load', { isError: true }],
    ['has no UI of its own', { hasCustomUI: false }],
  ])('renders no bridge while the app %s', (_name, appDetail) => {
    mocks.appDetail = appDetail;

    render(<AppDetail />);

    expect(screen.queryByTestId('app-sign-in-bridge')).not.toBeInTheDocument();
  });
});
