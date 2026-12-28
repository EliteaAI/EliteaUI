// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useMcpConnect } from '../useMcpConnect.hooks';

const SERVER_URL = 'https://mcp.example.test/mcp';
const PERSONAL = 3;
const TEAM = 25;

const mocks = vi.hoisted(() => ({
  items: [],
  getLogins: vi.fn(),
  createLogin: vi.fn(),
  check: {},
  runAuthCheck: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('react-redux', () => ({ useSelector: select => select({ user: { personal_project_id: 3 } }) }));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpSavedLoginHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpSavedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers', () => ({ canonicalizeServerUrl: url => url }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useToast: () => ({ toastSuccess: mocks.toastSuccess, toastError: mocks.toastError }),
}));
vi.mock('@/api/configurations', () => ({
  useLazyGetConfigurationsListQuery: () => [mocks.getLogins],
  useCreateConfigurationMutation: () => [mocks.createLogin],
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: error => error?.message }));
vi.mock('../useMcpAuthCheck.hooks', () => ({
  useMcpAuthCheck: options => {
    mocks.check = options;
    return { runAuthCheck: mocks.runAuthCheck, isRunning: false };
  },
}));

const login = (elitea_title, extra = {}) => ({
  type: 'mcp_login',
  elitea_title,
  uuid: `u-${elitea_title}`,
  project_id: PERSONAL,
  data: { url: SERVER_URL },
  ...extra,
});

const connect = async ({ isPrivate = true, needsSignIn = true, linked } = {}) => {
  const onLoginReady = vi.fn();
  const values = { id: 9, settings: { url: SERVER_URL, mcp_login_configuration: linked } };
  const { result } = renderHook(() =>
    useMcpConnect({ values, serverName: 'Epam LevelUP', projectId: TEAM, onLoginReady }),
  );
  act(() => result.current.connect({ isPrivate }));
  await act(async () => (needsSignIn ? mocks.check.onMcpAuthRequired() : mocks.check.onSuccess()));
  return onLoginReady;
};

describe('useMcpConnect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.items = [];
    mocks.getLogins.mockImplementation(() => ({ unwrap: async () => ({ items: mocks.items }) }));
    mocks.createLogin.mockImplementation(({ body }) => ({
      unwrap: async () => ({ ...body, uuid: 'u-new' }),
    }));
  });

  it('creates nothing for a server that needs no sign-in', async () => {
    const onLoginReady = await connect({ needsSignIn: false });

    expect(mocks.createLogin).not.toHaveBeenCalled();
    expect(onLoginReady).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith(expect.stringMatching(/without a sign-in/));
  });

  it('reuses a login of this server, a signed-in one first', async () => {
    mocks.items = [
      login('other', { data: { url: 'https://other.example.test/mcp', saved_login: true } }),
      login('empty'),
      login('signed', { data: { url: SERVER_URL, saved_login: true } }),
    ];

    const onLoginReady = await connect();

    expect(mocks.createLogin).not.toHaveBeenCalled();
    expect(onLoginReady).toHaveBeenCalledWith({
      private: true,
      elitea_title: 'signed',
      configuration_uuid: 'u-signed',
      configuration_project_id: PERSONAL,
    });
  });

  it.each([
    ['the personal project for "Only me"', true, PERSONAL],
    ['the team project for "Everyone"', false, TEAM],
  ])('looks for and creates the login in %s', async (_case, isPrivate, projectId) => {
    const onLoginReady = await connect({ isPrivate });

    expect(mocks.getLogins.mock.lastCall[0].projectId).toBe(projectId);
    expect(mocks.createLogin).toHaveBeenCalledWith({
      projectId,
      body: {
        label: 'Epam LevelUP login',
        elitea_title: 'epam_levelup_login',
        type: 'mcp_login',
        data: { url: SERVER_URL },
        shared: false,
      },
    });
    expect(onLoginReady.mock.lastCall[0]).toMatchObject({
      private: isPrivate,
      configuration_project_id: projectId,
    });
  });

  it('takes another name when a login of another server has it', async () => {
    mocks.items = [login('epam_levelup_login', { data: { url: 'https://moved.example.test/mcp' } })];

    await connect();

    expect(mocks.createLogin.mock.lastCall[0].body.elitea_title).toBe('epam_levelup_login_2');
  });

  it("keeps the name of a colleague's private login, which is matched by name", async () => {
    mocks.items = [login('mine')];

    await connect({ linked: { private: true, elitea_title: 'shared_name', configuration_project_id: 99 } });

    expect(mocks.createLogin.mock.lastCall[0].body.elitea_title).toBe('shared_name');
  });

  it("replaces the user's own deleted login with one that exists", async () => {
    mocks.items = [login('mine')];

    const onLoginReady = await connect({
      linked: {
        private: true,
        elitea_title: 'gone',
        configuration_uuid: 'u-gone',
        configuration_project_id: PERSONAL,
      },
    });

    expect(mocks.createLogin).not.toHaveBeenCalled();
    expect(onLoginReady.mock.lastCall[0].configuration_uuid).toBe('u-mine');
  });

  it('shows why the login could not be prepared and selects nothing', async () => {
    mocks.createLogin.mockReturnValue({ unwrap: () => Promise.reject(new Error('no rights')) });

    const onLoginReady = await connect();

    expect(mocks.toastError).toHaveBeenCalledWith('no rights');
    expect(onLoginReady).not.toHaveBeenCalled();
  });
});
