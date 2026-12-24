// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useLoadToolsAfterLogin } from '../useLoadToolsAfterLogin.hooks';

const mocks = vi.hoisted(() => ({
  canUpdate: true,
  dispatch: vi.fn(),
  mcpSyncTools: vi.fn(),
  patchCachedToolkitTools: vi.fn((...args) => args),
  toastWarning: vi.fn(),
}));

vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpAuthHelpers: { isPrebuildMcpType: type => type?.startsWith('mcp_') ?? false },
  McpToolsHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpTools.helpers'),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToast: () => ({ toastWarning: mocks.toastWarning }) }));
vi.mock('@/api/toolkits', () => ({
  patchCachedToolkitTools: mocks.patchCachedToolkitTools,
  useMcpSyncToolsMutation: () => [mocks.mcpSyncTools],
}));
vi.mock('@/common/constants', () => ({ PERMISSIONS: { toolkits: { update: 'update' } } }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: () => mocks.canUpdate }),
}));

const LOGIN = { elitea_title: 'bot', private: false };
const TOOLKIT = {
  id: 9,
  settings: { url: 'https://mcp.example.test/mcp', selected_tools: [], mcp_login_configuration: LOGIN },
};
const LISTED = [{ label: 'ping', value: 'ping', args_schema: null, description: '' }];

const loadAfterLogin = async ({
  response,
  values = TOOLKIT,
  isFormDirty = false,
  editedWhileLoading,
} = {}) => {
  const onToolsLoaded = vi.fn();
  let answer;
  mocks.mcpSyncTools.mockReturnValue({
    unwrap: () => new Promise((resolve, reject) => (answer = { resolve, reject })),
  });
  const { result, rerender } = renderHook(props => useLoadToolsAfterLogin(props), {
    initialProps: { values, projectId: 2, isFormDirty, onToolsLoaded },
  });
  let loading;
  act(() => {
    loading = result.current();
  });
  if (editedWhileLoading) {
    rerender({ values: TOOLKIT, projectId: 2, isFormDirty: false, onToolsLoaded, ...editedWhileLoading });
  }
  await act(async () => {
    if (response instanceof Error) answer.reject(response);
    else answer?.resolve(response);
    await loading;
  });
  return onToolsLoaded;
};

const listed = isStored => ({ result: { success: true, tools: [{ name: 'ping' }], tools_stored: isStored } });

describe('useLoadToolsAfterLogin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canUpdate = true;
  });

  it('asks the server to list and store the tools of this toolkit with its login', async () => {
    const onToolsLoaded = await loadAfterLogin({ response: listed(true) });

    expect(mocks.mcpSyncTools.mock.lastCall[0]).toMatchObject({
      projectId: 2,
      url: TOOLKIT.settings.url,
      mcp_login_configuration: LOGIN,
      toolkit_id: 9,
    });
    expect(onToolsLoaded).toHaveBeenCalledWith(LISTED);
    expect(mocks.patchCachedToolkitTools).toHaveBeenCalledWith(9, LISTED);
  });

  it.each([
    ['mcp', undefined],
    ['mcp_Epam LevelUP', 'mcp_Epam LevelUP'],
  ])('names the type of a pre-configured server only: %s', async (type, expected) => {
    await loadAfterLogin({ response: listed(true), values: { ...TOOLKIT, type } });

    expect(mocks.mcpSyncTools.mock.lastCall[0].toolkit_type).toBe(expected);
  });

  it.each([
    ['unsaved edits', { response: listed(true), isFormDirty: true }],
    ['edits made while loading', { response: listed(true), editedWhileLoading: { isFormDirty: true } }],
    ['a list that was not stored', { response: listed(false) }],
  ])('does not touch the loaded toolkit, which would reset the form, for %s', async (_case, options) => {
    const onToolsLoaded = await loadAfterLogin(options);

    expect(mocks.patchCachedToolkitTools).not.toHaveBeenCalled();
    expect(onToolsLoaded).toHaveBeenCalledWith(LISTED);
  });

  it.each([
    ['another toolkit', { ...TOOLKIT, id: 10 }],
    ['another server', { ...TOOLKIT, settings: { ...TOOLKIT.settings, url: 'https://other.example.test' } }],
  ])('drops the tools when the page moved on to %s', async (_case, values) => {
    const onToolsLoaded = await loadAfterLogin({ response: listed(true), editedWhileLoading: { values } });

    expect(onToolsLoaded).not.toHaveBeenCalled();
    expect(mocks.patchCachedToolkitTools).not.toHaveBeenCalled();
  });

  it.each([
    ['refuses', { result: { success: false, error: 'boom' } }],
    ['cannot be reached', new Error('timeout')],
  ])('says the sign-in worked when the listing %s', async (_case, response) => {
    const onToolsLoaded = await loadAfterLogin({ response });

    expect(mocks.toastWarning).toHaveBeenCalledWith(
      'Signed in, but the tools could not be loaded. Try Load Tools.',
    );
    expect(onToolsLoaded).not.toHaveBeenCalled();
  });

  it('stays silent for a user who cannot edit toolkits', async () => {
    mocks.canUpdate = false;
    await loadAfterLogin();

    expect(mocks.mcpSyncTools).not.toHaveBeenCalled();
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });
});
