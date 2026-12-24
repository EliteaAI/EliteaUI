// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render } from '@testing-library/react';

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
vi.mock('@/[fsd]/features/mcp/ui/McpAuthStatus', () => ({ default: () => null }));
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
});
